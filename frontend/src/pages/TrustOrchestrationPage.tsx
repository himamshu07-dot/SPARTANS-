import React, { useEffect, useState } from "react";
import { ShieldCheck, Lock, Container, Activity, CheckCircle2 } from "lucide-react";
import { api } from "../api/client";
import { AuditEvent, ComputeNode, User } from "../types";

interface TrustOrchestrationPageProps {
  nodes: ComputeNode[];
  user: User | null;
  onRefreshNodes: () => void;
}

export const TrustOrchestrationPage: React.FC<TrustOrchestrationPageProps> = ({
  nodes,
  user,
  onRefreshNodes,
}) => {
  const [events, setEvents] = useState<AuditEvent[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        setEvents(await api.auditEvents());
      } catch {
        // ignore
      }
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  const handleUpgradeTier = async (nodeId: string, tier: string) => {
    try {
      await api.verifyNode(nodeId, tier);
      onRefreshNodes();
      setEvents(await api.auditEvents());
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Trust, Isolation & Security Layer</h1>
        <p className="text-xs text-slate-400">
          Containerized workload sandboxing, provider verification tiers, and immutable orchestration audit logs
        </p>
      </div>

      {/* Security Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800 space-y-2">
          <Container className="w-6 h-6 text-cyan-400" />
          <h3 className="font-bold text-white text-sm">Docker Container Isolation</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Every workload runs in an ephemeral container with strict <code className="text-cyan-300">--memory</code>,{" "}
            <code className="text-cyan-300">--cpus</code>, <code className="text-cyan-300">--network none</code>, and{" "}
            <code className="text-cyan-300">--gpus</code> resource limits.
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800 space-y-2">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <h3 className="font-bold text-white text-sm">Provider Verification Tiers</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Nodes are attested by hardware telemetry, uptime reliability scores, and verification status (Unverified, Verified, Enterprise).
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800 space-y-2">
          <Lock className="w-6 h-6 text-violet-400" />
          <h3 className="font-bold text-white text-sm">Zero-Trust Token Auth & Auto-Settlement</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Worker agents authenticate with per-node cryptographic tokens (<code className="text-violet-300">nxs_...</code>) and trigger usage-based payouts only on verified completion.
          </p>
        </div>
      </div>

      {/* Node Verification Table */}
      <div className="rounded-2xl bg-[#0D1322] border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <h2 className="font-bold text-sm text-white">Network Node Trust & Isolation Matrix</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/60 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-5 py-3">Node</th>
                <th className="px-4 py-3">Docker Isolation</th>
                <th className="px-4 py-3">Reliability</th>
                <th className="px-4 py-3">Jobs Done</th>
                <th className="px-4 py-3">Trust Tier</th>
                {user?.role === "admin" && <th className="px-5 py-3 text-right">Verify</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {nodes.map((n) => (
                <tr key={n.id}>
                  <td className="px-5 py-3 font-semibold text-white">{n.name}</td>
                  <td className="px-4 py-3 font-mono text-cyan-300">
                    {n.docker_enabled ? "Docker Enabled" : "Subprocess Sandbox"}
                  </td>
                  <td className="px-4 py-3 font-mono text-emerald-400">{n.reliability_score}%</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{n.total_jobs_completed}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      {n.verification_tier}
                    </span>
                  </td>
                  {user?.role === "admin" && (
                    <td className="px-5 py-3 text-right space-x-2">
                      <button
                        onClick={() => handleUpgradeTier(n.id, "enterprise")}
                        className="px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-300 hover:bg-violet-500/30"
                      >
                        Set Enterprise
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-2xl bg-[#0D1322] border border-slate-800 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-cyan-400" />
          <h2 className="font-bold text-sm text-white">Live Security & Orchestration Audit Log</h2>
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto font-mono text-xs">
          {events.map((ev) => (
            <div key={ev.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2 border-b border-slate-800/60">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 text-[10px]">
                  {ev.event_type}
                </span>
                <span className="text-slate-300">{ev.details}</span>
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">
                {new Date(ev.created_at).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
