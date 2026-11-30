import random
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import hash_password
from app.models import AuditEvent, ComputeNode, NodeTelemetry, Transaction, User, utcnow


async def seed_database(db: AsyncSession):
    user_count = (await db.execute(select(func.count(User.id)))).scalar() or 0
    if user_count > 0:
        return

    consumer = User(
        email="consumer@nexuscompute.ai",
        name="Alex Mercer (AI Lab)",
        password_hash=hash_password("nexus123"),
        role="both",
        wallet_balance=250.0,
        verification_status="verified",
    )
    provider = User(
        email="provider@nexuscompute.ai",
        name="Elena Vance (GPU Host)",
        password_hash=hash_password("nexus123"),
        role="both",
        wallet_balance=45.0,
        total_earned=142.80,
        verification_status="verified",
    )
    admin = User(
        email="admin@nexuscompute.ai",
        name="Nexus Core Ops",
        password_hash=hash_password("nexus123"),
        role="admin",
        wallet_balance=1000.0,
        verification_status="verified",
    )
    db.add_all([consumer, provider, admin])
    await db.flush()

    db.add(
        Transaction(
            user_id=consumer.id,
            tx_type="deposit",
            amount=250.0,
            description="Initial AI Lab compute credits",
        )
    )

    demo_nodes = [
        ComputeNode(
            owner_id=provider.id,
            name="Titan-4090-East",
            hostname="titan-ws-01",
            os_info="Ubuntu 24.04 LTS",
            region="us-east",
            gpu_model="NVIDIA GeForce RTX 4090",
            gpu_count=1,
            vram_gb=24.0,
            cpu_model="AMD Ryzen 9 7950X",
            cpu_cores=16,
            ram_gb=64.0,
            storage_gb=2000.0,
            price_per_hour=0.42,
            cloud_ref_price_per_hour=1.95,
            status="online",
            verification_tier="verified",
            docker_enabled=True,
            reliability_score=99.6,
            total_jobs_completed=148,
            total_uptime_hours=612.5,
            is_demo=True,
            current_cpu_util=14.2,
            current_ram_util=28.5,
            current_gpu_util=8.0,
            current_vram_used_gb=1.8,
            current_temp_c=44.0,
            last_heartbeat=utcnow(),
        ),
        ComputeNode(
            owner_id=provider.id,
            name="Vortex-A100-Frankfurt",
            hostname="vortex-eu-04",
            os_info="Ubuntu 22.04 LTS",
            region="eu-central",
            gpu_model="NVIDIA A100-SXM4-80GB",
            gpu_count=1,
            vram_gb=80.0,
            cpu_model="AMD EPYC 7763",
            cpu_cores=32,
            ram_gb=256.0,
            storage_gb=4000.0,
            price_per_hour=1.18,
            cloud_ref_price_per_hour=4.10,
            status="online",
            verification_tier="enterprise",
            docker_enabled=True,
            reliability_score=99.9,
            total_jobs_completed=412,
            total_uptime_hours=1840.0,
            is_demo=True,
            current_cpu_util=11.0,
            current_ram_util=19.2,
            current_gpu_util=4.0,
            current_vram_used_gb=2.4,
            current_temp_c=39.0,
            last_heartbeat=utcnow(),
        ),
        ComputeNode(
            owner_id=provider.id,
            name="Aether-H100-Oregon",
            hostname="aether-usw-09",
            os_info="Ubuntu 24.04 LTS",
            region="us-west",
            gpu_model="NVIDIA H100 PCIe",
            gpu_count=1,
            vram_gb=80.0,
            cpu_model="Intel Xeon Platinum 8480+",
            cpu_cores=48,
            ram_gb=512.0,
            storage_gb=8000.0,
            price_per_hour=1.89,
            cloud_ref_price_per_hour=6.80,
            status="online",
            verification_tier="enterprise",
            docker_enabled=True,
            reliability_score=99.8,
            total_jobs_completed=279,
            total_uptime_hours=1120.4,
            is_demo=True,
            current_cpu_util=21.5,
            current_ram_util=31.0,
            current_gpu_util=12.0,
            current_vram_used_gb=4.2,
            current_temp_c=46.0,
            last_heartbeat=utcnow(),
        ),
        ComputeNode(
            owner_id=provider.id,
            name="Nova-3090-Mumbai",
            hostname="nova-aps-02",
            os_info="Windows 11 Pro / WSL2",
            region="ap-south",
            gpu_model="NVIDIA GeForce RTX 3090",
            gpu_count=1,
            vram_gb=24.0,
            cpu_model="Intel Core i9-13900K",
            cpu_cores=24,
            ram_gb=64.0,
            storage_gb=1500.0,
            price_per_hour=0.29,
            cloud_ref_price_per_hour=1.45,
            status="online",
            verification_tier="verified",
            docker_enabled=True,
            reliability_score=98.4,
            total_jobs_completed=94,
            total_uptime_hours=340.2,
            is_demo=True,
            current_cpu_util=18.0,
            current_ram_util=35.4,
            current_gpu_util=5.0,
            current_vram_used_gb=1.1,
            current_temp_c=49.0,
            last_heartbeat=utcnow(),
        ),
        ComputeNode(
            owner_id=provider.id,
            name="Pulse-4080-Dual-SG",
            hostname="pulse-sg-07",
            os_info="Ubuntu 22.04 LTS",
            region="ap-southeast",
            gpu_model="NVIDIA GeForce RTX 4080",
            gpu_count=2,
            vram_gb=32.0,
            cpu_model="AMD Ryzen Threadripper 5965WX",
            cpu_cores=24,
            ram_gb=128.0,
            storage_gb=3000.0,
            price_per_hour=0.58,
            cloud_ref_price_per_hour=2.40,
            status="online",
            verification_tier="verified",
            docker_enabled=True,
            reliability_score=99.1,
            total_jobs_completed=163,
            total_uptime_hours=705.0,
            is_demo=True,
            current_cpu_util=9.5,
            current_ram_util=22.0,
            current_gpu_util=3.0,
            current_vram_used_gb=0.9,
            current_temp_c=41.0,
            last_heartbeat=utcnow(),
        ),
        ComputeNode(
            owner_id=provider.id,
            name="Atlas-RAM-Cluster-NY",
            hostname="atlas-mem-01",
            os_info="Debian 12",
            region="us-east",
            gpu_model="CPU-Only (High Memory)",
            gpu_count=0,
            vram_gb=0.0,
            cpu_model="AMD EPYC 9654",
            cpu_cores=64,
            ram_gb=512.0,
            storage_gb=4000.0,
            price_per_hour=0.35,
            cloud_ref_price_per_hour=1.60,
            status="online",
            verification_tier="verified",
            docker_enabled=True,
            reliability_score=99.5,
            total_jobs_completed=205,
            total_uptime_hours=890.0,
            is_demo=True,
            current_cpu_util=16.0,
            current_ram_util=24.0,
            current_gpu_util=0.0,
            current_vram_used_gb=0.0,
            current_temp_c=38.0,
            last_heartbeat=utcnow(),
        ),
    ]

    db.add_all(demo_nodes)
    await db.flush()

    for node in demo_nodes:
        for i in range(12):
            db.add(
                NodeTelemetry(
                    node_id=node.id,
                    cpu_util=round(max(2.0, node.current_cpu_util + random.uniform(-4, 6)), 1),
                    ram_util=round(max(5.0, node.current_ram_util + random.uniform(-3, 5)), 1),
                    gpu_util=round(max(0.0, node.current_gpu_util + random.uniform(-2, 8)), 1) if node.gpu_count > 0 else 0.0,
                    vram_used_gb=node.current_vram_used_gb,
                    temp_c=round(node.current_temp_c + random.uniform(-2, 3), 1),
                )
            )

    db.add(
        AuditEvent(
            actor_id=admin.id,
            event_type="network_initialized",
            target_type="system",
            target_id="nexus-mainnet",
            details="Initialized NEXUS COMPUTE decentralized marketplace with 6 verified baseline nodes",
        )
    )
    await db.commit()
