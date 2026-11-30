import asyncio
import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.config import settings
from app.database import AsyncSessionLocal, get_db
from app.matching import score_nodes
from app.models import AuditEvent, ComputeNode, Job, JobLog, Transaction, User, utcnow
from app.schemas import JobCreate, JobLogOut, JobOut, MatchCandidateOut, MatchPreviewRequest, NodePublicOut

router = APIRouter(prefix="/api/jobs", tags=["Jobs & Orchestration"])


def _enrich_job(job: Job, node: ComputeNode | None) -> JobOut:
    out = JobOut.model_validate(job)
    if node:
        out.node_name = node.name
        out.node_gpu = node.gpu_model
    return out


async def _settle_job_billing(db: AsyncSession, job: Job, node: ComputeNode | None):
    """Calculates usage-based cost, charges consumer, credits provider (85%), and logs transactions."""
    if not node:
        return
    hours = max(job.duration_seconds, 1.0) / 3600.0
    # Minimum billable unit of $0.001 for short test jobs
    raw_cost = round(max(0.001, hours * node.price_per_hour), 4)
    cloud_cost = round(max(0.004, hours * node.cloud_ref_price_per_hour), 4)
    platform_fee = round(raw_cost * settings.PLATFORM_FEE_RATE, 4)
    provider_payout = round(raw_cost - platform_fee, 4)

    job.total_cost = raw_cost
    job.cloud_estimated_cost = cloud_cost
    job.platform_fee_amount = platform_fee
    job.provider_payout_amount = provider_payout

    consumer_res = await db.execute(select(User).where(User.id == job.consumer_id))
    consumer = consumer_res.scalar_one_or_none()
    if consumer:
        consumer.wallet_balance = round(max(0.0, consumer.wallet_balance - raw_cost), 4)
        consumer.total_spent = round(consumer.total_spent + raw_cost, 4)
        db.add(
            Transaction(
                user_id=consumer.id,
                job_id=job.id,
                tx_type="job_charge",
                amount=-raw_cost,
                description=f"Workload '{job.title}' on {node.name} ({job.duration_seconds:.1f}s)",
            )
        )

    provider_res = await db.execute(select(User).where(User.id == node.owner_id))
    provider = provider_res.scalar_one_or_none()
    if provider:
        provider.wallet_balance = round(provider.wallet_balance + provider_payout, 4)
        provider.total_earned = round(provider.total_earned + provider_payout, 4)
        db.add(
            Transaction(
                user_id=provider.id,
                job_id=job.id,
                tx_type="provider_earning",
                amount=provider_payout,
                description=f"Auto-payout for job '{job.title}' on {node.name} (85% share)",
            )
        )

    node.total_jobs_completed += 1
    node.total_uptime_hours = round(node.total_uptime_hours + hours, 3)

    db.add(
        AuditEvent(
            actor_id=node.owner_id,
            event_type="job_settled",
            target_type="job",
            target_id=job.id,
            details=f"Settled ${raw_cost:.4f} (Provider payout: ${provider_payout:.4f}, Cloud ref: ${cloud_cost:.4f})",
        )
    )


async def _simulate_demo_job(job_id: str):
    """Simulates isolated Docker execution for pre-seeded demo marketplace nodes."""
    await asyncio.sleep(0.8)
    async with AsyncSessionLocal() as db:
        job_res = await db.execute(select(Job).where(Job.id == job_id))
        job = job_res.scalar_one_or_none()
        if not job or job.status == "cancelled":
            return
        node_res = await db.execute(select(ComputeNode).where(ComputeNode.id == job.node_id))
        node = node_res.scalar_one_or_none()
        if not node:
            return

        job.status = "running"
        job.started_at = utcnow()
        job.isolation_mode = "docker"
        node.status = "busy"
        db.add(JobLog(job_id=job.id, stream="system", message=f"[ORCHESTRATOR] Matched to {node.name} ({node.gpu_model}, {node.vram_gb}GB VRAM) | Score: {job.match_score}"))
        db.add(JobLog(job_id=job.id, stream="system", message=f"[DOCKER] Starting isolated container {job.docker_image} (--gpus all --memory {int(job.min_ram_gb)}g --cpus {job.min_cpu_cores})"))
        await db.commit()

    steps = [
        ("stdout", f"[CONTAINER] Initializing runtime environment ({job.workload_type})..."),
        ("stdout", f"[COMMAND] $ {job.command}"),
        ("stdout", "[COMPUTE] Allocating GPU/VRAM tensors and verifying CUDA device..."),
        ("stdout", "[COMPUTE] Processing workload batch 100% | Throughput optimal"),
        ("system", "[DOCKER] Container exited with code 0. Cleaning up ephemeral volume."),
    ]
    for stream, msg in steps:
        await asyncio.sleep(0.85)
        async with AsyncSessionLocal() as db:
            job_res = await db.execute(select(Job).where(Job.id == job_id))
            job = job_res.scalar_one_or_none()
            if not job or job.status == "cancelled":
                return
            db.add(JobLog(job_id=job.id, stream=stream, message=msg))
            await db.commit()

    async with AsyncSessionLocal() as db:
        job_res = await db.execute(select(Job).where(Job.id == job_id))
        job = job_res.scalar_one_or_none()
        if not job or job.status == "cancelled":
            return
        node_res = await db.execute(select(ComputeNode).where(ComputeNode.id == job.node_id))
        node = node_res.scalar_one_or_none()

        job.completed_at = utcnow()
        job.duration_seconds = max(3.5, (job.completed_at - job.started_at).total_seconds()) if job.started_at else 4.0
        job.status = "completed"
        job.exit_code = 0
        if node:
            node.status = "online"
        await _settle_job_billing(db, job, node)
        await db.commit()


@router.post("/match-preview", response_model=list[MatchCandidateOut])
async def preview_resource_matching(
    payload: MatchPreviewRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ComputeNode))
    nodes = list(result.scalars().all())
    ranked = score_nodes(
        nodes=nodes,
        min_vram_gb=payload.min_vram_gb,
        min_ram_gb=payload.min_ram_gb,
        min_cpu_cores=payload.min_cpu_cores,
        max_price_per_hour=payload.max_price_per_hour,
        gpu_required=payload.gpu_required,
        preferred_region=payload.preferred_region,
    )
    return [
        MatchCandidateOut(
            node=NodePublicOut.model_validate(m.node),
            total_score=m.total_score,
            cost_score=m.cost_score,
            performance_score=m.performance_score,
            reliability_score=m.reliability_score,
            availability_score=m.availability_score,
            estimated_savings_pct=m.estimated_savings_pct,
            reason=m.reason,
        )
        for m in ranked[:5]
    ]


@router.post("", response_model=JobOut, status_code=status.HTTP_201_CREATED)
async def submit_job(
    payload: JobCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.wallet_balance <= 0:
        raise HTTPException(status_code=402, detail="Insufficient wallet balance. Please top up credits.")

    selected_node: ComputeNode | None = None
    match_score = 0.0

    if payload.target_node_id:
        res = await db.execute(select(ComputeNode).where(ComputeNode.id == payload.target_node_id))
        selected_node = res.scalar_one_or_none()
        if not selected_node:
            raise HTTPException(status_code=404, detail="Target node not found")
        if selected_node.status == "offline":
            raise HTTPException(status_code=409, detail="Target node is currently offline")
        match_score = 95.0
    else:
        res = await db.execute(select(ComputeNode))
        all_nodes = list(res.scalars().all())
        ranked = score_nodes(
            nodes=all_nodes,
            min_vram_gb=payload.min_vram_gb,
            min_ram_gb=payload.min_ram_gb,
            min_cpu_cores=payload.min_cpu_cores,
            max_price_per_hour=payload.max_price_per_hour,
            gpu_required=payload.gpu_required,
            preferred_region=payload.preferred_region,
        )
        if not ranked:
            raise HTTPException(
                status_code=409,
                detail="No online compute nodes match your hardware and budget requirements right now.",
            )
        selected_node = ranked[0].node
        match_score = ranked[0].total_score

    job = Job(
        consumer_id=current_user.id,
        node_id=selected_node.id,
        title=payload.title,
        workload_type=payload.workload_type,
        docker_image=payload.docker_image,
        command=payload.command,
        min_vram_gb=payload.min_vram_gb,
        min_ram_gb=payload.min_ram_gb,
        min_cpu_cores=payload.min_cpu_cores,
        max_price_per_hour=payload.max_price_per_hour,
        gpu_required=payload.gpu_required,
        timeout_seconds=payload.timeout_seconds,
        status="matched",
        match_score=match_score,
    )
    db.add(job)
    await db.flush()

    db.add(
        JobLog(
            job_id=job.id,
            stream="system",
            message=f"[QUEUE] Job '{job.title}' matched to '{selected_node.name}' (Score: {match_score}/100). Awaiting worker pickup...",
        )
    )
    db.add(
        AuditEvent(
            actor_id=current_user.id,
            event_type="job_submitted",
            target_type="job",
            target_id=job.id,
            details=f"Submitted '{job.title}' ({job.workload_type}) -> matched to {selected_node.name}",
        )
    )
    await db.commit()
    await db.refresh(job)

    if selected_node.is_demo:
        asyncio.create_task(_simulate_demo_job(job.id))

    return _enrich_job(job, selected_node)


@router.get("", response_model=list[JobOut])
async def list_jobs(
    scope: str = "mine",  # mine | all | provider
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Job).order_by(desc(Job.created_at)).limit(100)
    if scope == "mine":
        stmt = select(Job).where(Job.consumer_id == current_user.id).order_by(desc(Job.created_at)).limit(100)
    elif scope == "provider":
        node_res = await db.execute(select(ComputeNode.id).where(ComputeNode.owner_id == current_user.id))
        node_ids = [row[0] for row in node_res.all()]
        if not node_ids:
            return []
        stmt = select(Job).where(Job.node_id.in_(node_ids)).order_by(desc(Job.created_at)).limit(100)

    jobs = list((await db.execute(stmt)).scalars().all())
    node_ids = {j.node_id for j in jobs if j.node_id}
    nodes_map: dict[str, ComputeNode] = {}
    if node_ids:
        n_res = await db.execute(select(ComputeNode).where(ComputeNode.id.in_(node_ids)))
        nodes_map = {n.id: n for n in n_res.scalars().all()}

    return [_enrich_job(j, nodes_map.get(j.node_id)) for j in jobs]


@router.get("/{job_id}", response_model=JobOut)
async def get_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Job).where(Job.id == job_id))
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    node = None
    if job.node_id:
        n_res = await db.execute(select(ComputeNode).where(ComputeNode.id == job.node_id))
        node = n_res.scalar_one_or_none()
    return _enrich_job(job, node)


@router.get("/{job_id}/logs", response_model=list[JobLogOut])
async def get_job_logs(
    job_id: str,
    after_id: int = 0,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(JobLog)
        .where(JobLog.job_id == job_id, JobLog.id > after_id)
        .order_by(JobLog.id.asc())
    )
    return list(res.scalars().all())


@router.post("/{job_id}/cancel", response_model=JobOut)
async def cancel_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Job).where(Job.id == job_id))
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.consumer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to cancel this job")
    if job.status in ("completed", "failed", "cancelled"):
        raise HTTPException(status_code=400, detail=f"Job already {job.status}")

    job.status = "cancelled"
    job.completed_at = utcnow()
    db.add(JobLog(job_id=job.id, stream="system", message="[ORCHESTRATOR] Job cancelled by consumer."))
    if job.node_id:
        n_res = await db.execute(select(ComputeNode).where(ComputeNode.id == job.node_id))
        node = n_res.scalar_one_or_none()
        if node and node.status == "busy":
            node.status = "online"
    await db.commit()
    await db.refresh(job)
    return _enrich_job(job, None)
