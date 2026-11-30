import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import AuditEvent, ComputeNode, NodeTelemetry, User
from app.schemas import NodeCreate, NodeOwnerOut, NodePublicOut, TelemetryPointOut

router = APIRouter(prefix="/api/nodes", tags=["Compute Nodes"])


@router.get("", response_model=list[NodePublicOut])
async def list_marketplace_nodes(
    status_filter: str | None = Query(None, alias="status"),
    region: str | None = None,
    min_vram: float | None = None,
    min_ram: float | None = None,
    max_price: float | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ComputeNode).order_by(ComputeNode.is_demo.asc(), ComputeNode.status.asc(), ComputeNode.price_per_hour.asc())
    result = await db.execute(stmt)
    nodes = list(result.scalars().all())

    filtered = []
    for n in nodes:
        if status_filter and n.status != status_filter:
            continue
        if region and n.region != region:
            continue
        if min_vram is not None and n.vram_gb < min_vram:
            continue
        if min_ram is not None and n.ram_gb < min_ram:
            continue
        if max_price is not None and n.price_per_hour > max_price:
            continue
        if search:
            q = search.lower()
            if q not in n.name.lower() and q not in n.gpu_model.lower() and q not in n.cpu_model.lower() and q not in n.region.lower():
                continue
        filtered.append(n)
    return filtered


@router.get("/mine", response_model=list[NodeOwnerOut])
async def list_my_nodes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ComputeNode).where(ComputeNode.owner_id == current_user.id).order_by(ComputeNode.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("", response_model=NodeOwnerOut, status_code=status.HTTP_201_CREATED)
async def register_node(
    payload: NodeCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in ("provider", "both", "admin"):
        raise HTTPException(status_code=403, detail="Only provider accounts can register compute nodes")

    node = ComputeNode(
        owner_id=current_user.id,
        name=payload.name,
        region=payload.region,
        gpu_model=payload.gpu_model,
        gpu_count=payload.gpu_count,
        vram_gb=payload.vram_gb,
        cpu_model=payload.cpu_model,
        cpu_cores=payload.cpu_cores,
        ram_gb=payload.ram_gb,
        storage_gb=payload.storage_gb,
        price_per_hour=payload.price_per_hour,
        cloud_ref_price_per_hour=payload.cloud_ref_price_per_hour,
        status="offline",
        verification_tier="verified" if current_user.verification_status == "verified" else "unverified",
        is_demo=False,
    )
    db.add(node)
    await db.flush()

    db.add(
        AuditEvent(
            actor_id=current_user.id,
            event_type="node_registered",
            target_type="node",
            target_id=node.id,
            details=f"Registered node '{node.name}' ({node.gpu_model}, {node.vram_gb}GB VRAM) at ${node.price_per_hour}/hr",
        )
    )
    await db.commit()
    await db.refresh(node)
    return node


@router.get("/{node_id}", response_model=NodePublicOut)
async def get_node(node_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ComputeNode).where(ComputeNode.id == node_id))
    node = result.scalar_one_or_none()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    return node


@router.get("/{node_id}/telemetry", response_model=list[TelemetryPointOut])
async def get_node_telemetry(node_id: str, limit: int = 30, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(NodeTelemetry)
        .where(NodeTelemetry.node_id == node_id)
        .order_by(desc(NodeTelemetry.timestamp))
        .limit(limit)
    )
    points = list(result.scalars().all())
    points.reverse()
    return points


@router.post("/{node_id}/verify", response_model=NodePublicOut)
async def verify_node(
    node_id: str,
    tier: str = Query("verified", pattern="^(unverified|verified|enterprise)$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ComputeNode).where(ComputeNode.id == node_id))
    node = result.scalar_one_or_none()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    if current_user.role != "admin" and node.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to update verification tier")

    node.verification_tier = tier
    db.add(
        AuditEvent(
            actor_id=current_user.id,
            event_type="node_verification_updated",
            target_type="node",
            target_id=node.id,
            details=f"Node '{node.name}' verification tier set to {tier}",
        )
    )
    await db.commit()
    await db.refresh(node)
    return node


@router.delete("/{node_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_node(
    node_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ComputeNode).where(ComputeNode.id == node_id))
    node = result.scalar_one_or_none()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    if node.owner_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to delete this node")
    await db.delete(node)
    await db.commit()
