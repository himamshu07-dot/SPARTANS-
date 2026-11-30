import asyncio
import os
import sys
import pytest
from httpx import ASGITransport, AsyncClient

# Ensure backend package is importable
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test_nexus.db"
os.environ["SEED_DEMO_DATA"] = "true"
os.environ.setdefault("DISABLE_SQLALCHEMY_CEXT_RUNTIME", "1")

from app.main import app, lifespan  # noqa: E402


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.mark.anyio
async def test_full_end_to_end_provider_consumer_flow():
    if os.path.exists("test_nexus.db"):
        os.remove("test_nexus.db")

    async with lifespan(app):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Health & Marketplace Seed
            h = await client.get("/api/health")
            assert h.status_code == 200
            assert h.json()["status"] == "ok"

            nodes_res = await client.get("/api/nodes")
            assert nodes_res.status_code == 200
            assert len(nodes_res.json()) >= 6

            # 2. Register Provider & Consumer
            prov_reg = await client.post(
                "/api/auth/register",
                json={
                    "name": "GPU Host Alpha",
                    "email": "host_alpha@test.ai",
                    "password": "password123",
                    "role": "provider",
                },
            )
            assert prov_reg.status_code == 201
            prov_token = prov_reg.json()["access_token"]

            cons_reg = await client.post(
                "/api/auth/register",
                json={
                    "name": "AI Startup Beta",
                    "email": "startup_beta@test.ai",
                    "password": "password123",
                    "role": "consumer",
                },
            )
            assert cons_reg.status_code == 201
            cons_token = cons_reg.json()["access_token"]

            # 3. Provider registers a GPU machine
            node_res = await client.post(
                "/api/nodes",
                headers={"Authorization": f"Bearer {prov_token}"},
                json={
                    "name": "Alpha-RTX-4090-Live",
                    "region": "us-east",
                    "gpu_model": "NVIDIA GeForce RTX 4090",
                    "gpu_count": 1,
                    "vram_gb": 24.0,
                    "cpu_cores": 16,
                    "ram_gb": 64.0,
                    "storage_gb": 1000.0,
                    "price_per_hour": 0.35,
                    "cloud_ref_price_per_hour": 1.95,
                },
            )
            assert node_res.status_code == 201
            node_data = node_res.json()
            node_token = node_data["node_token"]
            assert node_token.startswith("nxs_")

            # 4. Worker Agent sends heartbeat -> node becomes online
            hb = await client.post(
                "/api/agent/heartbeat",
                headers={"X-Node-Token": node_token},
                json={
                    "hostname": "alpha-gpu-rig",
                    "os_info": "Linux 6.8",
                    "gpu_model": "NVIDIA GeForce RTX 4090",
                    "gpu_count": 1,
                    "vram_gb": 24.0,
                    "cpu_cores": 16,
                    "ram_gb": 64.0,
                    "docker_enabled": True,
                    "cpu_util": 5.0,
                    "ram_util": 12.0,
                    "gpu_util": 2.0,
                    "vram_used_gb": 0.5,
                    "temp_c": 38.0,
                    "status": "online",
                },
            )
            assert hb.status_code == 200
            assert hb.json()["status"] == "online"

            # 5. Consumer previews intelligent matching & submits job
            preview = await client.post(
                "/api/jobs/match-preview",
                json={"min_vram_gb": 16.0, "min_ram_gb": 16.0, "max_price_per_hour": 1.0, "gpu_required": True},
            )
            assert preview.status_code == 200
            assert len(preview.json()) >= 1
            assert preview.json()[0]["node"]["id"] == node_data["id"]

            job_res = await client.post(
                "/api/jobs",
                headers={"Authorization": f"Bearer {cons_token}"},
                json={
                    "title": "PyTorch Inference Test",
                    "workload_type": "ai_inference",
                    "docker_image": "pytorch/pytorch:2.4.0-cuda12.1-cudnn9-runtime",
                    "command": "python -c 'print(42)'",
                    "min_vram_gb": 16.0,
                    "min_ram_gb": 16.0,
                    "min_cpu_cores": 4,
                    "max_price_per_hour": 1.0,
                    "gpu_required": True,
                },
            )
            assert job_res.status_code == 201
            job = job_res.json()
            assert job["node_id"] == node_data["id"]
            assert job["status"] == "matched"

            # 6. Worker Agent polls job, streams logs, and completes it
            poll = await client.get("/api/agent/poll-job", headers={"X-Node-Token": node_token})
            assert poll.status_code == 200
            assert poll.json()["id"] == job["id"]

            log_res = await client.post(
                f"/api/agent/jobs/{job['id']}/logs",
                headers={"X-Node-Token": node_token},
                json={"stream": "stdout", "message": "42"},
            )
            assert log_res.status_code == 200

            comp = await client.post(
                f"/api/agent/jobs/{job['id']}/complete",
                headers={"X-Node-Token": node_token},
                json={
                    "status": "completed",
                    "exit_code": 0,
                    "duration_seconds": 12.0,
                    "isolation_mode": "docker",
                },
            )
            assert comp.status_code == 200
            comp_data = comp.json()
            assert comp_data["status"] == "completed"
            assert comp_data["total_cost"] > 0
            assert comp_data["provider_payout_amount"] > 0

            # 7. Verify Provider earnings & Consumer savings
            prov_me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {prov_token}"})
            assert prov_me.json()["total_earned"] == comp_data["provider_payout_amount"]

            cons_sum = await client.get("/api/billing/summary", headers={"Authorization": f"Bearer {cons_token}"})
            assert cons_sum.json()["total_cloud_savings"] > 0

    if os.path.exists("test_nexus.db"):
        os.remove("test_nexus.db")
