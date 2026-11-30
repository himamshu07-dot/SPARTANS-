import React, { useEffect, useState } from "react";
import { Plus, Terminal, Wallet, TrendingDown, RefreshCw, Eye, XCircle } from "lucide-react";
import { api } from "../api/client";
import { BillingSummary, Job, Transaction, User } from "../types";

interface ConsumerDashboardProps {
  user: User | null;
  onOpenAuth: () => void;
  onOpenSubmitJob: () => void;
  onViewLogs: (job: Job) => void;
  onRefreshUser: () => void;
}

export const ConsumerDashboard: React.FC<ConsumerDashboardProps> = ({
  user,
  onOpenAuth,
  onOpenSubmitJob,
  onViewLogs,
  onRefreshUser,
}) => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [j, s, t] = await Promise.all([
        api.listJobs("mine"),
        api.billingSummary(),
        api.transactions(),
      ]);
      setJobs(j);
      setSummary(s);
      setTransactions(t);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 3500);
    return () => clearInterval(timer);
  }, [user?.id]);

  const handleTopUp = async () => {
    await api.topup(50);
    await loadData();
    onRefreshUser();
  };

  const handleCancel = async (jobId: string) => {
    await api.cancelJob(jobId);
    await loadData();
  };

  if (!user) {
    return (
      <div className="rounded-3xl border border-slate-800 bg-[#0D1322] p-12 text-center space-y-4">
        <Terminal className="w-10 h-10 text-cyan-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">Sign in to access Consumer Studio</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Submit AI inference, ML training, and data processing workloads, monitor live logs, and track cloud cost savings.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm"
        >
          Sign In / Demo Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Consumer Orchestration Studio</h1>
          <p className="text-xs text-slate-400">
            Submit workloads, inspect intelligent node matching, and track usage-based billing
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleTopUp}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-emerald-400"
          >
            <Plus className="w-4 h-4" />
            Add $50 Credits
          </button>
          <button
            onClick={onOpenSubmitJob}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20"
          >
            <Terminal className="w-4 h-4" />
            New Workload
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Wallet Balance</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white mt-2">
            ${(summary?.wallet_balance ?? user.wallet_balance).toFixed(2)}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800">
          <div className="text-xs text-slate-400">Total Compute Spent</div>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-2">
            ${(summary?.total_spent ?? user.total_spent).toFixed(4)}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Saved vs Cloud</span>
            <TrendingDown className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-2">
            ${(summary?.total_cloud_savings ?? 0).toFixed(4)}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-[#0D1322] border border-slate-800">
          <div className="text-xs text-slate-400">Completed Workloads</div>
          <div className="text-2xl font-bold font-mono text-violet-400 mt-2">
            {summary?.completed_jobs_count ?? 0}
          </div>
        </div>
      </div>

      {/* Jobs Table */}
      <div className="rounded-2xl bg-[#0D1322] border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-bold text-sm text-white">Submitted Workloads</h2>
          <button onClick={loadData} className="text-slate-400 hover:text-white">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/60 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-5 py-3">Workload</th>
                <th className="px-4 py-3">Assigned Node</th>
                <th className="px-4 py-3">Match</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Cost</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                    No workloads submitted yet. Click &ldquo;New Workload&rdquo; to dispatch your first job!
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-900/40">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-white">{job.title}</div>
                      <div className="text-[11px] font-mono text-slate-400">{job.workload_type}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-slate-200">{job.node_name || "Matching..."}</div>
                      <div className="text-[11px] text-slate-500">{job.node_gpu || ""}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-cyan-400">{job.match_score}/100</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                          job.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : job.status === "failed" || job.status === "cancelled"
                            ? "bg-rose-500/15 text-rose-400"
                            : "bg-cyan-500/15 text-cyan-300"
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-300">{job.duration_seconds.toFixed(1)}s</td>
                    <td className="px-4 py-3.5 font-mono text-emerald-400">${job.total_cost.toFixed(4)}</td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        onClick={() => onViewLogs(job)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300"
                      >
                        <Eye className="w-3.5 h-3.5" /> Logs
                      </button>
                      {["queued", "matched", "running"].includes(job.status) && (
                        <button
                          onClick={() => handleCancel(job.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Billing Ledger */}
      <div className="rounded-2xl bg-[#0D1322] border border-slate-800 p-5 space-y-3">
        <h2 className="font-bold text-sm text-white">Recent Billing & Credit Transactions</h2>
        <div className="space-y-2 max-h-56 overflow-y-auto">
          {transactions.slice(0, 10).map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between text-xs py-2 border-b border-slate-800/60 last:border-0"
            >
              <div>
                <div className="text-slate-200">{tx.description}</div>
                <div className="text-[10px] text-slate-500 font-mono">
                  {new Date(tx.created_at).toLocaleString()} · {tx.tx_type}
                </div>
              </div>
              <div
                className={`font-mono font-bold ${
                  tx.amount >= 0 ? "text-emerald-400" : "text-slate-300"
                }`}
              >
                {tx.amount >= 0 ? `+$${tx.amount.toFixed(4)}` : `-$${Math.abs(tx.amount).toFixed(4)}`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
