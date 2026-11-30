import React, { useEffect, useState } from "react";
import { Server, Plus, Copy, Check, DollarSign, Cpu, Trash2, Terminal } from "lucide-react";
import { api } from "../api/client";
import { ComputeNode, Job, Transaction, User } from "../types";

interface ProviderDashboardProps {
  user: User | null;
  onOpenAuth: () => void;
  onViewLogs: (job: Job) => void;
}

export const ProviderDashboard: React.FC<ProviderDashboardProps> = ({
  user,
  onOpenAuth,
  onViewLogs,
}) => {
  const [myNodes, setMyNodes] = useState<ComputeNode[]>([]);
  const [providerJobs, setProviderJobs] = useState<Job[]>([]);
  const [earningsTx, setEarningsTx] = useState<Transaction[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Register Node Form
  const [name, setName] = useState("My-RTX-Workstation");
  const [region, setRegion] = useState("us-east");
  const [gpuModel, setGpuModel] = useState("NVIDIA GeForce RTX 4090");
  const [vramGb, setVramGb] = useState(24);
  const [cpuCores, setCpuCores] = useState(16);
  const [ramGb, setRamGb] = useState(64);
  const [price, setPrice] = useState(0.45);
  const [error, setError] = useState("");

  const loadData = async () => {
    if (!user) return;
    try {
      const [nodes, jobs, txs] = await Promise.all([
        api.listMyNodes(),
        api.listJobs("provider"),
        api.transactions(),
      ]);
      setMyNodes(nodes);
      setProviderJobs(jobs);
      setEarningsTx(txs.filter((t) => t.tx_type === "provider_earning"));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 3500);
    return () => clearInterval(timer);
  }, [user?.id]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api.registerNode({
        name,
        region,
        gpu_model: gpuModel,
        gpu_count: vramGb > 0 ? 1 : 0,
        vram_gb: vramGb,
        cpu_cores: cpuCores,
        ram_gb: ramGb,
        price_per_hour: price,
        cloud_ref_price_per_hour: Number((price * 3.8).toFixed(2)),
      });
      setShowAdd(false);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to register node");
    }
  };

  const copyCommand = (node: ComputeNode) => {
    const serverUrl = window.location.origin.replace(":5173", ":8000");
    const cmd = `python worker_agent/agent.py --server ${serverUrl} --token ${node.node_token}`;
    navigator.clipboard.writeText(cmd);
    setCopiedId(node.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: string) => {
    await api.deleteNode(id);
    await loadData();
  };

  if (!user) {
    return (
      <div className="rounded-3xl border border-slate-800 bg-[#0D1322] p-12 text-center space-y-4">
        <Server className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">Sign in to become a Compute Provider</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Register your NVIDIA GPU or high-RAM machine, run the lightweight worker agent, and earn 85% of every executed job automatically.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
        >
          Sign In / Demo Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Provider Hardware Hub</h1>
          <p className="text-xs text-slate-400">
            Connect machines via the lightweight worker agent & track real-time earnings (85% revenue share)
          </p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20"
        >
          <Plus className="w-4 h-4" />
          Register Compute Machine
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Provider Earnings</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-2">
            ${user.total_earned.toFixed(4)}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800">
          <div className="text-xs text-slate-400">Registered Machines</div>
          <div className="text-2xl font-bold font-mono text-white mt-2">
            {myNodes.length}{" "}
            <span className="text-xs text-cyan-400">
              ({myNodes.filter((n) => n.status !== "offline").length} online)
            </span>
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800">
          <div className="text-xs text-slate-400">Jobs Executed on Your Nodes</div>
          <div className="text-2xl font-bold font-mono text-violet-400 mt-2">
            {providerJobs.length}
          </div>
        </div>
      </div>

      {/* Register Form */}
      {showAdd && (
        <form
          onSubmit={handleRegister}
          className="rounded-2xl bg-[#0D1322] border border-cyan-500/30 p-6 space-y-4"
        >
          <h3 className="font-bold text-white text-sm">Register New Compute Node</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Node Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">GPU Model</label>
              <input
                value={gpuModel}
                onChange={(e) => setGpuModel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Region</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              >
                <option value="us-east">us-east</option>
                <option value="us-west">us-west</option>
                <option value="eu-central">eu-central</option>
                <option value="ap-south">ap-south</option>
                <option value="ap-southeast">ap-southeast</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">VRAM (GB)</label>
              <input
                type="number"
                value={vramGb}
                onChange={(e) => setVramGb(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">RAM (GB)</label>
              <input
                type="number"
                value={ramGb}
                onChange={(e) => setRamGb(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Hourly Rate ($/hr)</label>
              <input
                type="number"
                step="0.05"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
          </div>
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 rounded-xl bg-slate-900 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
            >
              Create Node & Generate Token
            </button>
          </div>
        </form>
      )}

      {/* My Nodes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {myNodes.map((node) => (
          <div key={node.id} className="rounded-2xl bg-[#0D1322] border border-slate-800 p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  <h3 className="font-bold text-white">{node.name}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                      node.status === "online"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : node.status === "busy"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {node.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {node.gpu_model} ({node.vram_gb}GB VRAM) · {node.cpu_cores}C / {node.ram_gb}GB RAM · ${node.price_per_hour}/hr
                </p>
              </div>
              {!node.is_demo && (
                <button
                  onClick={() => handleDelete(node.id)}
                  title="Remove node"
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Live Telemetry */}
            <div className="grid grid-cols-4 gap-2 text-center bg-slate-950/70 rounded-xl p-3 border border-slate-800/70 text-xs font-mono">
              <div>
                <div className="text-[10px] text-slate-500">CPU</div>
                <div className="text-slate-200">{node.current_cpu_util.toFixed(0)}%</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">RAM</div>
                <div className="text-violet-300">{node.current_ram_util.toFixed(0)}%</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">GPU</div>
                <div className="text-cyan-300">{node.current_gpu_util.toFixed(0)}%</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">TEMP</div>
                <div className="text-amber-300">{node.current_temp_c.toFixed(0)}°C</div>
              </div>
            </div>

            {/* Worker Agent Connection Command */}
            {node.node_token && !node.is_demo && (
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
                    <Terminal className="w-3.5 h-3.5" />
                    Worker Agent Launch Command
                  </span>
                  <button
                    onClick={() => copyCommand(node)}
                    className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                  >
                    {copiedId === node.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === node.id ? "Copied!" : "Copy"}
                  </button>
                </div>
                <code className="block text-[11px] font-mono text-emerald-300 break-all">
                  python worker_agent/agent.py --server {window.location.origin.replace(":5173", ":8000")} --token{" "}
                  {node.node_token}
                </code>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Provider Jobs & Automatic Payouts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-[#0D1322] border border-slate-800 p-5 space-y-3">
          <h3 className="font-bold text-sm text-white">Executed Jobs on Your Hardware</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {providerJobs.length === 0 ? (
              <div className="text-xs text-slate-500">No jobs executed on your nodes yet.</div>
            ) : (
              providerJobs.map((j) => (
                <div
                  key={j.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/70 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{j.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {j.node_name} · {j.duration_seconds.toFixed(1)}s · {j.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-emerald-400">+${j.provider_payout_amount.toFixed(4)}</span>
                    <button
                      onClick={() => onViewLogs(j)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-cyan-300 hover:bg-slate-700"
                    >
                      Logs
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0D1322] border border-slate-800 p-5 space-y-3">
          <h3 className="font-bold text-sm text-white">Automatic Payout Ledger (85% Share)</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {earningsTx.length === 0 ? (
              <div className="text-xs text-slate-500">Payouts appear automatically upon job completion.</div>
            ) : (
              earningsTx.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between py-2 border-b border-slate-800/60 last:border-0 text-xs"
                >
                  <div>
                    <div className="text-slate-200">{tx.description}</div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {new Date(tx.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">+${tx.amount.toFixed(4)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
