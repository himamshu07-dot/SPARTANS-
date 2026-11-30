#!/usr/bin/env bash
# ==============================================================================
# GPUShare Outbound Worker Agent Startup Script (Runs on Laptop B)
# Usage:
#   ./run_agent.sh [COORDINATOR_URL] [NUM_WORKERS]
# Example:
#   ./run_agent.sh http://192.168.1.10:8080 2
# ==============================================================================
set -e

cd "$(dirname "$0")"

COORDINATOR_URL="${1:-http://127.0.0.1:8080}"
NUM_WORKERS="${2:-2}"

if [ ! -d ".venv" ]; then
  echo "[GPUShare Agent] Creating Python virtual environment (.venv)..."
  python3 -m venv .venv
  .venv/bin/pip install --upgrade pip
  .venv/bin/pip install -r requirements.txt
fi

# If Docker is installed on Laptop B, optionally build the zero-mount sandbox image
if command -v docker >/dev/null 2>&1; then
  if ! docker image inspect gpushare-worker-sandbox:latest >/dev/null 2>&1; then
    echo "[GPUShare Agent] Docker found! Building zero-mount sandbox image (gpushare-worker-sandbox:latest)..."
    docker build -t gpushare-worker-sandbox:latest -f agent/Dockerfile.sandbox agent/ || true
  fi
fi

exec .venv/bin/python -m agent.worker \
  --coordinator "${COORDINATOR_URL}" \
  --username "laptop_b_gamer" \
  --password "password123" \
  --workers "${NUM_WORKERS}"
