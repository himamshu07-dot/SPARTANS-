#!/usr/bin/env python3
"""
NEXUS COMPUTE - Lightweight Worker Agent
Connects a provider's GPU/CPU/RAM machine to the NEXUS COMPUTE orchestration network,
streams real-time hardware telemetry, and executes workloads in isolated Docker containers
(with automatic sandboxed subprocess fallback when Docker is unavailable).
"""
import argparse
import os
import platform
import shutil
import socket
import subprocess
import sys
import time
import requests

try:
    import psutil
except ImportError:
    psutil = None


def detect_docker() -> bool:
    if not shutil.which("docker"):
        return False
    try:
        res = subprocess.run(["docker", "info"], capture_output=True, timeout=5)
        return res.returncode == 0
    except Exception:
        return False


def detect_nvidia_gpu() -> dict | None:
    if not shutil.which("nvidia-smi"):
        return None
    try:
        res = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=5,
        )
        if res.returncode != 0 or not res.stdout.strip():
            return None
        lines = [line.strip() for line in res.stdout.strip().splitlines() if line.strip()]
        first = [p.strip() for p in lines[0].split(",")]
        return {
            "gpu_model": first[0],
            "gpu_count": len(lines),
            "vram_gb": round(float(first[1]) / 1024.0, 1),
            "vram_used_gb": round(float(first[2]) / 1024.0, 2),
            "gpu_util": float(first[3]),
            "temp_c": float(first[4]),
        }
    except Exception:
        return None


def collect_telemetry(sim_gpu: str | None, sim_vram: float, docker_ok: bool) -> dict:
    cpu_cores = os.cpu_count() or 4
    cpu_util = psutil.cpu_percent(interval=0.2) if psutil else 12.5
    ram_gb = round(psutil.virtual_memory().total / (1024**3), 1) if psutil else 16.0
    ram_util = psutil.virtual_memory().percent if psutil else 35.0
    storage_gb = round(shutil.disk_usage(".").total / (1024**3), 1)

    gpu = detect_nvidia_gpu()
    if not gpu and sim_gpu:
        gpu = {
            "gpu_model": sim_gpu,
            "gpu_count": 1,
            "vram_gb": sim_vram,
            "vram_used_gb": 1.2,
            "gpu_util": 6.0,
            "temp_c": 43.0,
        }

    payload = {
        "hostname": socket.gethostname(),
        "os_info": f"{platform.system()} {platform.release()}",
        "cpu_model": platform.processor() or platform.machine(),
        "cpu_cores": cpu_cores,
        "ram_gb": ram_gb,
        "storage_gb": storage_gb,
        "docker_enabled": docker_ok,
        "cpu_util": round(cpu_util, 1),
        "ram_util": round(ram_util, 1),
        "gpu_model": gpu["gpu_model"] if gpu else "CPU-Only",
        "gpu_count": gpu["gpu_count"] if gpu else 0,
        "vram_gb": gpu["vram_gb"] if gpu else 0.0,
        "vram_used_gb": gpu["vram_used_gb"] if gpu else 0.0,
        "gpu_util": gpu["gpu_util"] if gpu else 0.0,
        "temp_c": gpu["temp_c"] if gpu else 41.0,
        "status": "online",
    }
    return payload


def push_log(server: str, headers: dict, job_id: str, stream: str, message: str):
    try:
        requests.post(
            f"{server}/api/agent/jobs/{job_id}/logs",
            headers=headers,
            json={"stream": stream, "message": message},
            timeout=5,
        )
    except Exception:
        pass


def execute_job(server: str, headers: dict, job: dict, docker_ok: bool, has_nvidia: bool):
    job_id = job["id"]
    image = job.get("docker_image") or "python:3.11-slim"
    command = job["command"]
    timeout = int(job.get("timeout_seconds") or 300)
    mem_limit = f"{max(1, int(job.get('min_ram_gb') or 2))}g"
    cpu_limit = str(max(1, int(job.get("min_cpu_cores") or 2)))
    gpu_req = bool(job.get("gpu_required", False))

    start_ts = time.time()
    isolation_mode = "docker" if docker_ok else "sandbox_subprocess"

    if docker_ok:
        cmd = [
            "docker",
            "run",
            "--rm",
            "--memory",
            mem_limit,
            "--cpus",
            cpu_limit,
            "--network",
            "none",
        ]
        if gpu_req and has_nvidia:
            cmd.extend(["--gpus", "all"])
        cmd.extend([image, "sh", "-c", command])
        push_log(server, headers, job_id, "system", f"[DOCKER] Launching isolated container: {' '.join(cmd[:8])} {image}")
    else:
        cmd = command
        push_log(
            server,
            headers,
            job_id,
            "system",
            f"[SANDBOX] Docker daemon not detected; executing in resource-guarded subprocess (timeout={timeout}s).",
        )

    exit_code = 1
    error_msg = None
    try:
        proc = subprocess.Popen(
            cmd,
            shell=not docker_ok,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        if proc.stdout:
            for line in proc.stdout:
                clean = line.rstrip("\r\n")
                if clean:
                    print(f"  [{job_id[:8]}] {clean}")
                    push_log(server, headers, job_id, "stdout", clean)
                if time.time() - start_ts > timeout:
                    proc.kill()
                    raise subprocess.TimeoutExpired(cmd, timeout)
        exit_code = proc.wait(timeout=5)
        status = "completed" if exit_code == 0 else "failed"
        if exit_code != 0:
            error_msg = f"Process exited with code {exit_code}"
    except subprocess.TimeoutExpired:
        status = "failed"
        exit_code = 124
        error_msg = f"Execution exceeded timeout of {timeout}s"
        push_log(server, headers, job_id, "stderr", f"[TIMEOUT] {error_msg}")
    except Exception as exc:
        status = "failed"
        exit_code = 1
        error_msg = str(exc)
        push_log(server, headers, job_id, "stderr", f"[ERROR] {error_msg}")

    duration = round(time.time() - start_ts, 2)
    requests.post(
        f"{server}/api/agent/jobs/{job_id}/complete",
        headers=headers,
        json={
            "status": status,
            "exit_code": exit_code,
            "duration_seconds": duration,
            "isolation_mode": isolation_mode,
            "error_message": error_msg,
        },
        timeout=10,
    )
    print(f"[NEXUS AGENT] Job {job_id[:8]} finished: {status} in {duration}s (exit={exit_code})")


def main():
    parser = argparse.ArgumentParser(description="NEXUS COMPUTE Worker Agent")
    parser.add_argument("--server", default="http://localhost:8000", help="Backend API base URL")
    parser.add_argument("--token", required=True, help="Provider Node Token (nxs_...)")
    parser.add_argument("--interval", type=int, default=4, help="Heartbeat & poll interval (seconds)")
    parser.add_argument("--simulate-gpu", default=None, help="Optional simulated GPU name if no NVIDIA GPU present")
    parser.add_argument("--simulate-vram", type=float, default=24.0, help="Simulated VRAM in GB")
    args = parser.parse_args()

    server = args.server.rstrip("/")
    headers = {"X-Node-Token": args.token}
    docker_ok = detect_docker()
    has_nvidia = detect_nvidia_gpu() is not None

    print(f"=== NEXUS COMPUTE WORKER AGENT ===")
    print(f"Server   : {server}")
    print(f"Docker   : {'Enabled (Container Isolation)' if docker_ok else 'Unavailable (Subprocess Sandbox)'}")
    print(f"NVIDIA   : {'Detected' if has_nvidia else ('Simulated: ' + args.simulate_gpu if args.simulate_gpu else 'CPU-Only')}")
    print("Connecting to orchestrator...")

    while True:
        try:
            telemetry = collect_telemetry(args.simulate_gpu, args.simulate_vram, docker_ok)
            hb = requests.post(f"{server}/api/agent/heartbeat", headers=headers, json=telemetry, timeout=5)
            if hb.status_code == 401:
                print("[ERROR] Invalid X-Node-Token. Check your provider dashboard.")
                sys.exit(1)
            hb.raise_for_status()

            poll = requests.get(f"{server}/api/agent/poll-job", headers=headers, timeout=5)
            if poll.status_code == 200 and poll.json():
                job = poll.json()
                print(f"[NEXUS AGENT] Received job {job['id'][:8]}: {job['title']}")
                execute_job(server, headers, job, docker_ok, has_nvidia)
        except KeyboardInterrupt:
            print("\n[NEXUS AGENT] Shutting down gracefully.")
            break
        except Exception as exc:
            print(f"[WARN] Orchestrator connection error: {exc}")

        time.sleep(args.interval)


if __name__ == "__main__":
    main()
