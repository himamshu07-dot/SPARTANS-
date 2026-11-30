# NEXUS COMPUTE

**Decentralized GPU & RAM Resource-Sharing Marketplace and Orchestration Platform**

NEXUS COMPUTE connects individuals and organizations with idle GPUs, CPU cores, and RAM to AI companies, developers, and researchers seeking affordable compute — at up to **70–80% lower cost** than traditional hyperscale cloud providers.

## Architecture

- **Backend (`backend/`)**: FastAPI + SQLAlchemy 2.0 (PostgreSQL ready via `asyncpg`, with automatic SQLite fallback for local development). Includes JWT auth, RBAC, Intelligent Resource-Matching Engine, job orchestration, usage-based billing (85% provider share / 15% platform fee), and security audit logging.
- **Worker Agent (`worker_agent/`)**: Lightweight Python daemon that auto-detects NVIDIA GPUs (`nvidia-smi`), CPU, RAM, and disk; streams live telemetry; and executes jobs inside isolated **Docker containers** (`--memory`, `--cpus`, `--gpus all`, `--network none`) with automatic subprocess sandbox fallback when Docker is unavailable.
- **Frontend (`frontend/`)**: React + TypeScript + Tailwind CSS futuristic command center featuring a live global marketplace, node spec comparison, Consumer Orchestration Studio, Provider Hardware Hub, live terminal log streaming, and Trust & Security Center.

## Quick Start (Local MVP)

### 1. Start the FastAPI Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
*(Uses local SQLite by default. To use PostgreSQL, set `DATABASE_URL=postgresql+asyncpg://nexus:nexus_password@localhost:5432/nexus_compute` or run `docker compose up`.)*

### 2. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Connect a Real Provider Machine (Two-Machine / NVIDIA GPU Demo)
1. Sign in (or use the **GPU Provider** demo account: `provider@nexuscompute.ai` / `nexus123`).
2. Go to **Provider Hub** -> **Register Compute Machine** -> copy the generated launch command.
3. On your NVIDIA GPU machine (or a second laptop on the same LAN):
   ```bash
   pip install -r worker_agent/requirements.txt
   python worker_agent/agent.py --server http://<BACKEND_IP>:8000 --token <YOUR_NODE_TOKEN>
   ```
4. On the Consumer machine, open **Consumer Studio** -> **New Workload** (or select the live node in the Marketplace) and dispatch a job. Watch real-time execution logs, automatic billing, and instant 85% provider payout!

## Full Stack with PostgreSQL (Docker Compose)
```bash
docker compose up --build
```
