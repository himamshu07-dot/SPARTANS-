import os
os.environ.setdefault("DISABLE_SQLALCHEMY_CEXT_RUNTIME", "1")

import asyncio
import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.config import settings
from app.database import AsyncSessionLocal, engine, init_db
from app.models import ComputeNode, utcnow
from app.routers import agent, auth, billing, jobs, nodes
from app.seed import seed_database


async def _heartbeat_monitor_loop():
    """Marks non-demo worker nodes offline if heartbeat expires."""
    while True:
        await asyncio.sleep(15)
        try:
            async with AsyncSessionLocal() as db:
                cutoff = utcnow() - datetime.timedelta(seconds=settings.NODE_OFFLINE_TIMEOUT_SECONDS)
                res = await db.execute(
                    select(ComputeNode).where(
                        ComputeNode.is_demo == False,  # noqa: E712
                        ComputeNode.status != "offline",
                    )
                )
                changed = False
                for node in res.scalars().all():
                    hb = node.last_heartbeat
                    if hb is not None and hb.tzinfo is None:
                        hb = hb.replace(tzinfo=datetime.timezone.utc)
                    if hb is None or hb < cutoff:
                        node.status = "offline"
                        changed = True
                if changed:
                    await db.commit()
        except Exception:
            pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    if settings.SEED_DEMO_DATA:
        async with AsyncSessionLocal() as db:
            await seed_database(db)
    monitor_task = asyncio.create_task(_heartbeat_monitor_loop())
    try:
        yield
    finally:
        monitor_task.cancel()
        await engine.dispose()


app = FastAPI(
    title="NEXUS COMPUTE API",
    description="Decentralized GPU & RAM Resource-Sharing Marketplace and Orchestration Engine",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(nodes.router)
app.include_router(jobs.router)
app.include_router(billing.router)
app.include_router(agent.router)


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "service": "NEXUS COMPUTE",
        "database": "postgresql" if "postgresql" in settings.DATABASE_URL else "sqlite",
    }
