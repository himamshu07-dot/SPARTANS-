import React, { useEffect, useRef, useState } from "react";
import { X, Terminal, Shield, Clock, DollarSign, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { api } from "../api/client";
import { Job, JobLog } from "../types";

interface JobLogsModalProps {
  job: Job | null;
  onClose: () => void;
}

export const JobLogsModal: React.FC<JobLogsModalProps> = ({ job, onClose }) => {
  const [liveJob, setLiveJob] = useState<Job | null>(job);
  const [logs, setLogs] = useState<JobLog[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLiveJob(job);
    setLogs([]);
  }, [job]);

  useEffect(() => {
    if (!job) return;
    let active = true;

    const fetchAll = async () => {
      try {
        const [jRes, lRes] = await Promise.all([
          api.listJobs("all").then((all) => all.find((x) => x.id === job.id) || job),
          api.getJobLogs(job.id, 0),
        ]);
        if (!active) return;
        setLiveJob(jRes);
        setLogs(lRes);
      } catch {
        // ignore
      }
    };

    fetchAll();
    const timer = setInterval(() => {
      if (liveJob && ["completed", "failed", "cancelled"].includes(liveJob.status)) return;
      fetchAll();
    }, 1200);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [job, liveJob?.status]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs.length]);

  if (!job || !liveJob) return null;

  const statusBadge = () => {
    switch (liveJob.status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <AlertCircle className="w-3.5 h-3.5" /> Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> {liveJob.status.toUpperCase()}
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-[#0B101D] border border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-3">
            <Terminal className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="font-bold text-white text-sm sm:text-base">{liveJob.title}</h3>
              <p className="text-xs text-slate-400 font-mono">
                ID: {liveJob.id.slice(0, 8)} · Node: {liveJob.node_name || "Pending"} ({liveJob.node_gpu || "Auto"})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {statusBadge()}
            <button onClick={onClose} className="text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-6 py-3 bg-slate-900/30 border-b border-slate-800/80 text-xs">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-violet-400" />
            <div>
              <div className="text-slate-400">Isolation</div>
              <div className="font-mono text-slate-200">{liveJob.isolation_mode}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="text-slate-400">Duration</div>
              <div className="font-mono text-slate-200">{liveJob.duration_seconds.toFixed(2)}s</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-slate-400">Nexus Cost</div>
              <div className="font-mono text-emerald-400">${liveJob.total_cost.toFixed(4)}</div>
            </div>
          </div>
          <div>
            <div className="text-slate-400">Cloud Est. Cost</div>
            <div className="font-mono text-slate-400 line-through">${liveJob.cloud_estimated_cost.toFixed(4)}</div>
          </div>
        </div>

        {/* Terminal Logs */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#050810] font-mono text-xs space-y-1.5">
          {logs.length === 0 ? (
            <div className="text-slate-500 italic">Waiting for worker output stream...</div>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="flex gap-3 leading-relaxed">
                <span className="text-slate-600 select-none shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
                <span
                  className={
                    log.stream === "stderr"
                      ? "text-rose-400"
                      : log.stream === "system"
                      ? "text-cyan-400"
                      : "text-slate-200"
                  }
                >
                  {log.message}
                </span>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
};
