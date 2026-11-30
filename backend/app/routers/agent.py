from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_node_by_token
from app.database import get_db
from app.models import ComputeNode, Job, JobLog, NodeTelemetry, utcnow
from app.routers.jobs import _settle_job_billing
from app.schemas import AgentCompleteIn, AgentHeartbeatIn, AgentLogIn, JobOut, NodePublicOut

router = APIRouter(prefix="/api/agent", tags=["Worker Agent"])


@router.post("/heartbeat", response_model=NodePublicOut)
async def agent_heartbeat(
    payload: AgentHeartbeatIn,
    node: ComputeNode = Depends(get_node_by_token),
    db: AsyncSession = Depends(get_db),
):
    if payload.hostname:
        node.hostname = payload.hostname
    if payload.os_info:
        node.os_info = payload.os_info
    if payload.gpu_model:
        node.gpu_model = payload.gpu_model
    if payload.gpu_count is not None:
        node.gpu_count = payload.gpu_count
    if payload.vram_gb is not None:
        node.vram_gb = payload.vram_gb
    if payload.cpu_model:
        node.cpu_model = payload.cpu_model
    if payload.cpu_cores is not None:
        node.cpu_cores = payload.cpu_cores
    if payload.ram_gb is not None:
        node.ram_gb = payload.ram_gb
    if payload.storage_gb is not None:
        node.storage_gb = payload.storage_gb

    node.docker_enabled = payload.docker_enabled
    node.current_cpu_util = payload.cpu_util
    node.current_ram_util = payload.ram_util
    node.current_gpu_util = payload.gpu_util
    node.current_vram_used_gb = payload.vram_used_gb
    node.current_temp_c = payload.temp_c
    node.last_heartbeat = utcnow()
    if node.status != "busy" or payload.status == "online":
        node.status = payload.status

    db.add(
        NodeTelemetry(
            node_id=node.id,
            cpu_util=payload.cpu_util,
            ram_util=payload.ram_util,
            gpu_util=payload.gpu_util,
            vram_used_gb=payload.vram_used_gb,
            temp_c=payload.temp_c,
        )
    )
    await db.commit()
    await db.refresh(node)
    return node


@router.get("/poll-job", response_model=JobOut | None)
async def agent_poll_job(
    node: ComputeNode = Depends(get_node_by_token),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(Job)
        .where(Job.node_id == node.id, Job.status == "matched")
        .order_by(Job.created_at.asc())
        .limit(1)
    )
    job = res.scalar_one_or_none()
    if not job:
        return None

    job.status = "running"
    job.started_at = utcnow()
    node.status = "busy"
    db.add(JobLog(job_id=job.id, stream="system", message=f"[WORKER] Node '{node.name}' ({node.hostname}) picked up job."))
    await db.commit()
    await db.refresh(job)

    out = JobOut.model_validate(job)
    out.node_name = node.name
    out.node_gpu = node.gpu_model
    return out


@router.post("/jobs/{job_id}/logs")
async def agent_push_log(
    job_id: str,
    payload: AgentLogIn,
    node: ComputeNode = Depends(get_node_by_token),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Job).where(Job.id == job_id, Job.node_id == node.id))
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not assigned to this node")

    db.add(JobLog(job_id=job.id, stream=payload.stream, message=payload.message))
    await db.commit()
    return {"ok": True}


@router.post("/jobs/{job_id}/complete", response_model=JobOut)
async def agent_complete_job(
    job_id: str,
    payload: AgentCompleteIn,
    node: ComputeNode = Depends(get_node_by_token),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Job).where(Job.id == job_id, Job.node_id == node.id))
    job = res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not assigned to this node")

    job.status = payload.status
    job.exit_code = payload.exit_code
    job.duration_seconds = payload.duration_seconds
    job.isolation_mode = payload.isolation_mode
    job.error_message = payload.error_message
    job.completed_at = utcnow()
    node.status = "online"

    db.add(
        JobLog(
            job_id=job.id,
            stream="system",
            message=f"[WORKER] Execution {payload.status} (exit={payload.exit_code}, duration={payload.duration_seconds:.2f}s, isolation={payload.isolation_mode}).",
        )
    )

    if payload.status == "completed":
        await _settle_job_billing(db, job, node)

    await db.commit()
    await db.refresh(job)

    out = JobOut.model_validate(job)
    out.node_name = node.name
    out.node_gpu = node.gpu_model
    return out
