import React, { useMemo, useState } from "react";
import {
  Cpu,
  HardDrive,
  MemoryStick,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Zap,
  Check,
  Scale,
} from "lucide-react";
import { ComputeNode, NetworkStats } from "../types";

interface MarketplacePageProps {
  nodes: ComputeNode[];
  stats: NetworkStats | null;
  onDeployNode: (node: ComputeNode) => void;
  onAutoMatchDeploy: () => void;
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({
  nodes,
  stats,
  onDeployNode,
  onAutoMatchDeploy,
}) => {
  const [search, setSearch] = useState("");
  const [regionFilter, setRegionFilter] = useState("all");
  const [minVram, setMinVram] = useState(0);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const regions = useMemo(() => {
    const set = new Set(nodes.map((n) => n.region));
    return ["all", ...Array.from(set)];
  }, [nodes]);

  const filtered = useMemo(() => {
    return nodes.filter((n) => {
      if (regionFilter !== "all" && n.region !== regionFilter) return false;
      if (n.vram_gb < minVram) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          n.name.toLowerCase().includes(q) ||
          n.gpu_model.toLowerCase().includes(q) ||
          n.cpu_model.toLowerCase().includes(q) ||
          n.region.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [nodes, regionFilter, minVram, search]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const comparedNodes = nodes.filter((n) => compareIds.includes(n.id));

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-[#0D1528] via-[#090F1D] to-[#0E1024] p-6 sm:p-10 shadow-2xl">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-xs font-mono text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              DECENTRALIZED AI & COMPUTE INFRASTRUCTURE
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Turn Idle GPUs & RAM into{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                Global AI Compute
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Rent verified NVIDIA GPUs and high-memory nodes from peers worldwide at up to{" "}
              <span className="text-emerald-400 font-semibold">
                {stats ? `${stats.avg_cloud_savings_pct}%` : "74%"} lower cost
              </span>{" "}
              than hyperscale cloud providers — with Docker container isolation and intelligent workload matching.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={onAutoMatchDeploy}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/20 transition-all"
              >
                <Zap className="w-4 h-4" />
                Auto-Match & Deploy Workload
              </button>
            </div>
          </div>

          {/* Live Network Stats */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 min-w-[280px] lg:w-[380px]">
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <div className="text-xs text-slate-400">Online Nodes</div>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {stats?.online_nodes ?? 0}
                <span className="text-xs text-emerald-400 ml-1.5">/ {stats?.total_nodes ?? 0}</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <div className="text-xs text-slate-400">Available VRAM</div>
              <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">
                {stats?.total_vram_gb ?? 0} <span className="text-xs">GB</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <div className="text-xs text-slate-400">Cluster RAM</div>
              <div className="text-2xl font-bold font-mono text-violet-400 mt-1">
                {stats?.total_ram_gb ?? 0} <span className="text-xs">GB</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <div className="text-xs text-slate-400">Avg Cloud Savings</div>
              <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                {stats?.avg_cloud_savings_pct ?? 74}%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-[#0D1322]/90 border border-slate-800 rounded-2xl p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by GPU (RTX 4090, A100, H100), CPU, or node name..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            {regions.map((r) => (
              <option key={r} value={r}>
                {r === "all" ? "All Regions" : r}
              </option>
            ))}
          </select>
          <select
            value={minVram}
            onChange={(e) => setMinVram(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value={0}>Any VRAM</option>
            <option value={8}>8+ GB VRAM</option>
            <option value={24}>24+ GB VRAM</option>
            <option value={48}>48+ GB VRAM</option>
            <option value={80}>80+ GB VRAM</option>
          </select>
        </div>
      </section>

      {/* Side-by-Side Comparison Drawer */}
      {comparedNodes.length > 0 && (
        <section className="rounded-2xl border border-cyan-500/30 bg-[#0B1426] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-cyan-300">
              <Scale className="w-4 h-4" />
              Node Spec & Cloud Savings Comparison ({comparedNodes.length}/3)
            </div>
            <button
              onClick={() => setCompareIds([])}
              className="text-xs text-slate-400 hover:text-white"
            >
              Clear
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Node</th>
                  <th className="py-2 pr-4">GPU / VRAM</th>
                  <th className="py-2 pr-4">CPU / RAM</th>
                  <th className="py-2 pr-4">Nexus Price</th>
                  <th className="py-2 pr-4">Cloud Ref</th>
                  <th className="py-2 pr-4">Savings</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {comparedNodes.map((n) => {
                  const sav = Math.max(0, (1 - n.price_per_hour / n.cloud_ref_price_per_hour) * 100);
                  return (
                    <tr key={n.id} className="text-slate-200">
                      <td className="py-2.5 pr-4 font-semibold">{n.name}</td>
                      <td className="py-2.5 pr-4 font-mono">
                        {n.gpu_model} ({n.vram_gb}GB)
                      </td>
                      <td className="py-2.5 pr-4 font-mono">
                        {n.cpu_cores}C / {n.ram_gb}GB
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-cyan-400 font-bold">
                        ${n.price_per_hour.toFixed(2)}/hr
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-500 line-through">
                        ${n.cloud_ref_price_per_hour.toFixed(2)}/hr
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-emerald-400">{sav.toFixed(0)}%</td>
                      <td className="py-2.5">
                        <button
                          onClick={() => onDeployNode(n)}
                          className="px-3 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30"
                        >
                          Deploy
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Nodes Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((node) => {
          const savingsPct = Math.max(
            0,
            Math.round((1 - node.price_per_hour / Math.max(node.cloud_ref_price_per_hour, 0.01)) * 100)
          );
          const isCompared = compareIds.includes(node.id);
          const isOnline = node.status === "online";
          const isBusy = node.status === "busy";

          return (
            <div
              key={node.id}
              className="group rounded-2xl bg-[#0D1322]/90 border border-slate-800 hover:border-cyan-500/40 transition-all p-5 flex flex-col justify-between gap-4 shadow-lg"
            >
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-white text-base">{node.name}</h3>
                      {!node.is_demo && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                          LIVE HOST
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                      <span className="font-mono">{node.region}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {node.verification_tier}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium ${
                      isOnline
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : isBusy
                        ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        : "bg-slate-800 text-slate-400 border border-slate-700"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isOnline ? "bg-emerald-400 animate-pulse" : isBusy ? "bg-amber-400" : "bg-slate-500"
                      }`}
                    />
                    {node.status.toUpperCase()}
                  </span>
                </div>

                {/* GPU Highlight */}
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
                      <Cpu className="w-4 h-4" />
                      {node.gpu_count > 1 ? `${node.gpu_count}x ` : ""}
                      {node.gpu_model}
                    </div>
                    {node.vram_gb > 0 && (
                      <span className="font-mono text-xs font-bold text-white bg-slate-800 px-2 py-0.5 rounded-md">
                        {node.vram_gb} GB VRAM
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1">
                      <MemoryStick className="w-3.5 h-3.5 text-violet-400" />
                      {node.ram_gb}GB RAM
                    </div>
                    <div>{node.cpu_cores} vCPU</div>
                    <div className="flex items-center gap-1">
                      <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                      {node.storage_gb}GB
                    </div>
                  </div>
                </div>

                {/* Live Telemetry Bars */}
                <div className="space-y-2 text-[11px]">
                  <div>
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>GPU Load / Temp</span>
                      <span className="font-mono text-slate-300">
                        {node.current_gpu_util.toFixed(0)}% · {node.current_temp_c.toFixed(0)}°C
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all"
                        style={{ width: `${Math.min(100, node.current_gpu_util)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>CPU / RAM Utilization</span>
                      <span className="font-mono text-slate-300">
                        {node.current_cpu_util.toFixed(0)}% / {node.current_ram_util.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-400 to-emerald-400 transition-all"
                        style={{ width: `${Math.min(100, node.current_ram_util)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Pricing & Actions */}
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-extrabold font-mono text-white">
                      ${node.price_per_hour.toFixed(2)}
                    </span>
                    <span className="text-xs text-slate-400">/hr</span>
                    <span className="text-xs text-slate-500 line-through font-mono ml-1">
                      ${node.cloud_ref_price_per_hour.toFixed(2)}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                    <TrendingDown className="w-3 h-3" />
                    Save {savingsPct}% vs Cloud
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleCompare(node.id)}
                    title="Compare specs"
                    className={`p-2 rounded-xl border text-xs transition-colors ${
                      isCompared
                        ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-300"
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {isCompared ? <Check className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
                  </button>
                  <button
                    disabled={node.status === "offline"}
                    onClick={() => onDeployNode(node)}
                    className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Deploy
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
