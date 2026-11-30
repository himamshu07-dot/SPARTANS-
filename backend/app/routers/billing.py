from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import AuditEvent, ComputeNode, Job, Transaction, User
from app.schemas import AuditEventOut, TopUpRequest, TransactionOut, UserOut

router = APIRouter(prefix="/api/billing", tags=["Billing, Savings & Trust"])


@router.get("/summary")
async def billing_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    jobs_res = await db.execute(select(Job).where(Job.consumer_id == current_user.id, Job.status == "completed"))
    completed_jobs = list(jobs_res.scalars().all())
    cloud_equiv = sum(j.cloud_estimated_cost for j in completed_jobs)
    nexus_spent = sum(j.total_cost for j in completed_jobs)
    savings = max(0.0, cloud_equiv - nexus_spent)

    return {
        "wallet_balance": round(current_user.wallet_balance, 4),
        "total_spent": round(current_user.total_spent, 4),
        "total_earned": round(current_user.total_earned, 4),
        "cloud_equivalent_cost": round(cloud_equiv, 4),
        "total_cloud_savings": round(savings, 4),
        "completed_jobs_count": len(completed_jobs),
    }


@router.post("/topup", response_model=UserOut)
async def topup_wallet(
    payload: TopUpRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    current_user.wallet_balance = round(current_user.wallet_balance + payload.amount, 4)
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="deposit",
            amount=payload.amount,
            description=f"Wallet credit top-up (${payload.amount:.2f})",
        )
    )
    await db.commit()
    await db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.get("/transactions", response_model=list[TransactionOut])
async def list_transactions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(Transaction)
        .where(Transaction.user_id == current_user.id)
        .order_by(desc(Transaction.created_at))
        .limit(50)
    )
    return list(res.scalars().all())


@router.get("/network-stats")
async def network_stats(db: AsyncSession = Depends(get_db)):
    nodes = list((await db.execute(select(ComputeNode))).scalars().all())
    online_nodes = [n for n in nodes if n.status in ("online", "busy")]
    total_vram = sum(n.vram_gb * max(1, n.gpu_count) for n in online_nodes)
    total_ram = sum(n.ram_gb for n in online_nodes)
    total_cores = sum(n.cpu_cores for n in online_nodes)
    avg_savings = 0.0
    if online_nodes:
        avg_savings = sum(
            max(0.0, (1.0 - n.price_per_hour / max(n.cloud_ref_price_per_hour, 0.01)) * 100.0)
            for n in online_nodes
        ) / len(online_nodes)

    jobs_count = (await db.execute(select(func.count(Job.id)))).scalar() or 0
    return {
        "total_nodes": len(nodes),
        "online_nodes": len(online_nodes),
        "total_vram_gb": round(total_vram, 1),
        "total_ram_gb": round(total_ram, 1),
        "total_cpu_cores": total_cores,
        "avg_cloud_savings_pct": round(avg_savings, 1),
        "total_jobs_executed": jobs_count,
    }


@router.get("/audit-events", response_model=list[AuditEventOut])
async def list_audit_events(db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(AuditEvent).order_by(desc(AuditEvent.created_at)).limit(40))
    return list(res.scalars().all())
