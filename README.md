# GPUShare — Peer-to-Peer Idle GPU/RAM Marketplace & Distributed Compute Platform

**GPUShare** is a working prototype of a two-sided marketplace + distributed compute coordinator where PC owners rent out idle GPU/RAM to AI companies. It is designed to be demoed live on **two laptops connected to the same Wi-Fi network or mobile hotspot**:
- **Laptop A**: Runs the **Coordinator Backend** (FastAPI + SQLite + WebSockets + Anti-Cheat Verifier + Billing Ledger) and the **AI Company Portal**.
- **Laptop B**: Runs the **Outbound Worker Agent** (PyTorch GPU/CPU sandbox executor) and opens the **PC Provider Portal**.

---

## Architecture & Folder Structure

```text
SPartans/
├── server/
│   ├── __init__.py
│   ├── main.py          # FastAPI REST + WebSocket coordinator, time-window scheduler, ledger
│   ├── db.py            # SQLite schema (users, provider_profiles, jobs, bookings, tasks, ledger)
│   ├── auth.py          # JWT role auth ('company', 'provider'), HMAC-SHA256 task signing, Fernet encryption
│   ├── workloads.py     # MatMul block splitter/assembler, Data-Parallel MLP SGD engine, anti-cheat verifier
│   └── seed.py          # Creates demo company, provider, and 2 sample distributed workloads
├── agent/
│   ├── __init__.py
│   ├── worker.py        # Outbound WebSocket worker agent, hardware auto-detect, telemetry, Docker/subprocess manager
│   ├── executor.py      # Locked-down numeric tensor runner invoked inside the zero-mount container/sandbox
│   └── Dockerfile.sandbox # Zero-mount, read-only rootfs Docker image for isolated task execution
├── web/
│   ├── index.html       # Two-Laptop Demo Control Hub & LAN IP guide
│   ├── company.html     # AI Company Portal (post jobs, live loss/accuracy curve, workers, download result)
│   ├── provider.html    # PC Provider Portal (kill switch, privacy proof panel, GPU/RAM telemetry, bookings, earnings)
│   └── styles.css       # Clean dark-mode stylesheet
├── requirements.txt     # Python dependencies (FastAPI, Uvicorn, PyTorch, NumPy, Cryptography, PyJWT, Psutil)
├── docker-compose.yml   # Single-command container setup
├── run_server.sh        # Starts Coordinator Server on Laptop A (0.0.0.0:8000)
└── run_agent.sh         # Starts 1..N Outbound Worker Agents on Laptop B
```

---

## Security & Privacy Guarantees

1. **Zero Arbitrary Code Execution**:
   - The Coordinator **never** sends Python code, `pickle` blobs, file paths, or shell commands.
   - Only a strict whitelist of cryptographically signed task types (`matmul_chunk`, `gradient_step`) signed with **HMAC-SHA256** is accepted. Any other `task_type` or invalid signature is rejected by the Worker Agent before execution.
2. **Pure Numeric Tensor Validation**:
   - Inside `agent/executor.py`, `validate_payload_schema()` recursively inspects every payload field (`a_block`, `b_block`, `weights`, `batch_x`, `batch_y`) to verify it contains strictly nested numeric `int`/`float` arrays.
3. **Zero Host Filesystem Access + Visible Privacy Proof Panel**:
   - Primary Sandbox: Executes every task inside a Docker container with `--rm --read-only --network none --tmpfs /tmp:rw,noexec,nosuid,size=64m --cpus 2.0 --memory 2g --pids-limit 64 --cap-drop ALL --security-opt no-new-privileges` and **zero `-v` host volume mounts (`Mounts: []`)**.
   - Automatic Fallback: If Docker is not installed on Laptop B, the agent automatically falls back to a restricted subprocess (`python3 -I` in an empty ephemeral `TemporaryDirectory`, stripped environment variables, `RLIMIT_CPU`/`RLIMIT_CORE` caps, and a hard 15-second timeout) and displays a prominent **"REDUCED ISOLATION WARNING"** banner in the Provider UI.
4. **Encrypted Wire Protocol**:
   - Every WebSocket message between the Coordinator and Worker Agent is encrypted and authenticated using **Fernet (AES-128-CBC + HMAC-SHA256)**.
5. **Anti-Cheat Spot-Check Verifier**:
   - The Coordinator spot-checks tasks by recomputing them locally (or comparing redundant runs). If a worker returns a corrupted tensor (testable live via the **"Simulate Byzantine/Corrupted Tensor"** button in the Provider Portal), the Coordinator rejects the result, logs a `SECURITY` alert, slashes payment (`$0.00`), and re-queues the task.

---

## Exact Two-Laptop Wi-Fi / Hotspot Demo Steps

### Step 1: Find Laptop A's Local Wi-Fi IP Address
Connect **Laptop A** and **Laptop B** to the same Wi-Fi network or phone hotspot.
On **Laptop A**, find its LAN IP address:
- **Linux**: `hostname -I | awk '{print $1}'` or `ip route get 8.8.8.8 | awk '{print $7; exit}'`
- **macOS**: `ipconfig getifaddr en0`
- **Windows**: `ipconfig` (look for `IPv4 Address`, e.g., `192.168.1.42`)

*(Note: `./run_server.sh` and the Demo Hub at `http://localhost:8000` also auto-detect and display Laptop A's LAN IP automatically!)*

### Step 2: Start the Coordinator Server on Laptop A
On **Laptop A**, open a terminal in this folder and run:
```bash
chmod +x run_server.sh run_agent.sh
./run_server.sh
```
This automatically:
1. Seeds the SQLite database (`python -m server.seed`) with:
   - **Company account**: `neurocorp` / `password123` (`$250.00` starting balance)
   - **Provider account**: `laptop_b_gamer` / `password123`
   - **Job #1**: *Data-Parallel 2-Layer MLP Training (12 Epochs × 2 Batches)* (`gradient_step`, `$4.80/hr`)
   - **Job #2**: *Distributed Matrix Multiplication A×B (160×160, 4×4 Block Grid)* (`matmul_chunk`, `$3.60/hr`)
2. Starts the FastAPI + WebSocket Coordinator bound to `0.0.0.0:8000`.
3. Open **http://localhost:8000/company** on Laptop A to view the **AI Company Portal**.

### Step 3: Open the Provider Portal & Start the Worker Agent on Laptop B
On **Laptop B** (connected to the same Wi-Fi/hotspot):
1. Open the **PC Provider Portal** in Laptop B's browser using Laptop A's IP:
   ```text
   http://<LAPTOP_A_IP>:8000/provider
   ```
2. In a terminal on **Laptop B**, start the outbound Worker Agent pointing to Laptop A's IP:
   ```bash
   ./run_agent.sh http://<LAPTOP_A_IP>:8000 1
   ```
   *(Or run directly with Python: `.venv/bin/python -m agent.worker --coordinator http://<LAPTOP_A_IP>:8000 --workers 1`)*

### Step 4: Live Demo Walkthrough Flow
1. **Hardware Auto-Detect & Privacy Proof**:
   - Watch Laptop B's GPU/CPU model, RAM, utilization %, and core temperature appear live in the **Provider Portal**, alongside the **Privacy Proof Panel** (`container_mounts: []`, `whitelisted_tasks: ["gradient_step", "matmul_chunk"]`).
2. **Time-Window Enforcement & Booking**:
   - In the **Provider Portal**, click **"Accept & Book Time Slot"** on Job #1 (*Data-Parallel MLP Training*) or Job #2 (*Distributed Matrix Multiplication*).
   - Because the current time is inside the booked `00:00–23:59` slot, the scheduler immediately begins dispatching signed tasks over the outbound WebSocket.
   - *(Optional demo)*: Change your availability window in the Provider Portal to a future slot (e.g., `23:55` to `23:59`) and click **Update Time Window** — task dispatch pauses immediately until you restore `00:00` to `23:59`.
3. **Live Loss Curve & Result Verification**:
   - On **Laptop A (Company Portal)**, watch the **Live Training Loss & Accuracy Curve** drop from `~1.42` loss down to `<0.15` (and accuracy climb above `95%`) across 12 synchronous data-parallel SGD rounds, or watch the 16 matrix blocks assemble and verify (`Full Matrix Verified vs Local PyTorch: PASSED`).
   - Click **"Download JSON"** on any job to download the trained model weights / assembled matrix + full billing ledger.
4. **1 Worker vs N Workers Speedup**:
   - Click **"Reset & Re-Run"** on Job #2 (*Distributed Matrix Multiplication*) with 1 worker (`--workers 1`) and note the `wall_time_seconds`.
   - Restart the agent with 4 concurrent workers (`./run_agent.sh http://<LAPTOP_A_IP>:8000 4`), click **"Reset & Re-Run"**, and watch the 16 blocks complete in parallel with a clear speedup!
5. **Kill Switch & Anti-Cheat Demonstration**:
   - In the **Provider Portal**, click the big red **"PAUSE / DISCONNECT WORKER AGENT NOW"** kill switch during a running job to halt task execution immediately. Click again to resume.
   - Click **"Simulate Byzantine/Corrupted Tensor (Test Anti-Cheat)"** to inject a corrupted gradient/matrix on the next task and watch the Coordinator catch it (`ANTI-CHEAT ALERT: CHEAT DETECTED`), slash payout (`$0.00`), and automatically re-queue the task.
