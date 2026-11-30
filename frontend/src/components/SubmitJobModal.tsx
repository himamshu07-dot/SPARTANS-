import React, { useEffect, useState } from "react";
import { X, Cpu, Zap, Sparkles, Play } from "lucide-react";
import { api } from "../api/client";
import { ComputeNode, Job, MatchCandidate } from "../types";

interface SubmitJobModalProps {
  open: boolean;
  preselectedNode?: ComputeNode | null;
  onClose: () => void;
  onSubmitted: (job: Job) => void;
}

const PRESETS = [
  {
    label: "AI Inference (GPU Check)",
    workload_type: "ai_inference",
    docker_image: "pytorch/pytorch:2.4.0-cuda12.1-cudnn9-runtime",
    command:
      'python3 -c "import platform, os; print(\'Host:\', platform.node(), \'CPUs:\', os.cpu_count()); print(\'Inference batch: 128 tokens/s -> OK\')"',
    min_vram_gb: 8,
    min_ram_gb: 8,
    gpu_required: true,
  },
  {
    label: "ML Training Micro-Batch",
    workload_type: "ml_training",
    docker_image: "python:3.11-slim",
    command:
      'python3 -c "import time, math; s=sum(math.sqrt(i) for i in range(250000)); print(\'Epoch 1/1 loss=0.0412 checksum=\', round(s,2))"',
    min_vram_gb: 4,
    min_ram_gb: 4,
    gpu_required: false,
  },
  {
    label: "Data Processing Pipeline",
    workload_type: "data_processing",
    docker_image: "python:3.11-slim",
    command:
      'python3 -c "import json; data=[{\'id\':i,\'score\':i*1.5} for i in range(1000)]; print(\'Processed records:\', len(data))"',
    min_vram_gb: 0,
    min_ram_gb: 4,
    gpu_required: false,
  },
];

export const SubmitJobModal: React.FC<SubmitJobModalProps> = ({
  open,
  preselectedNode,
  onClose,
  onSubmitted,
}) => {
  const [title, setTitle] = useState("LLM Inference Batch #1");
  const [workloadType, setWorkloadType] = useState("ai_inference");
  const [dockerImage, setDockerImage] = useState("pytorch/pytorch:2.4.0-cuda12.1-cudnn9-runtime");
  const [command, setCommand] = useState(PRESETS[0].command);
  const [minVram, setMinVram] = useState(8);
  const [minRam, setMinRam] = useState(8);
  const [minCpu, setMinCpu] = useState(2);
  const [maxPrice, setMaxPrice] = useState(3.0);
  const [gpuRequired, setGpuRequired] = useState(true);
  const [autoMatch, setAutoMatch] = useState(!preselectedNode);
  const [matches, setMatches] = useState<MatchCandidate[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (preselectedNode) {
      setAutoMatch(false);
      setMinVram(Math.min(preselectedNode.vram_gb, 8));
      setGpuRequired(preselectedNode.gpu_count > 0);
    } else {
      setAutoMatch(true);
    }
  }, [preselectedNode, open]);

  useEffect(() => {
    if (!open || !autoMatch) return;
    const t = setTimeout(async () => {
      try {
        const res = await api.matchPreview({
          workload_type: workloadType,
          min_vram_gb: gpuRequired ? minVram : 0,
          min_ram_gb: minRam,
          min_cpu_cores: minCpu,
          max_price_per_hour: maxPrice,
          gpu_required: gpuRequired,
        });
        setMatches(res);
      } catch {
        setMatches([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [open, autoMatch, workloadType, minVram, minRam, minCpu, maxPrice, gpuRequired]);

  if (!open) return null;

  const applyPreset = (p: (typeof PRESETS)[0]) => {
    setTitle(p.label);
    setWorkloadType(p.workload_type);
    setDockerImage(p.docker_image);
    setCommand(p.command);
    setMinVram(p.min_vram_gb);
    setMinRam(p.min_ram_gb);
    setGpuRequired(p.gpu_required);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const job = await api.submitJob({
        title,
        workload_type: workloadType,
        docker_image: dockerImage,
        command,
        min_vram_gb: gpuRequired ? minVram : 0,
        min_ram_gb: minRam,
        min_cpu_cores: minCpu,
        max_price_per_hour: maxPrice,
        gpu_required: gpuRequired,
        target_node_id: autoMatch ? null : preselectedNode?.id || null,
      });
      onSubmitted(job);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to submit workload");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#0D1322] border border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 text-cyan-400" />
            <h2 className="font-bold text-white">Deploy Compute Workload</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* Presets */}
          <div>
            <div className="text-xs font-medium text-slate-400 mb-2">Quick Workload Templates</div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-cyan-300 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Job Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Workload Type</label>
              <select
                value={workloadType}
                onChange={(e) => setWorkloadType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="ai_inference">AI Model Inference</option>
                <option value="ml_training">ML Training</option>
                <option value="data_processing">Data Processing</option>
                <option value="custom_container">Custom Container</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Docker Image</label>
              <input
                required
                value={dockerImage}
                onChange={(e) => setDockerImage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="flex items-end gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={gpuRequired}
                  onChange={(e) => setGpuRequired(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-cyan-500"
                />
                Require NVIDIA GPU
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Execution Command</label>
            <textarea
              rows={2}
              required
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-300 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Min VRAM (GB)</label>
              <input
                type="number"
                min={0}
                value={minVram}
                onChange={(e) => setMinVram(Number(e.target.value))}
                disabled={!gpuRequired}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white disabled:opacity-40"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Min RAM (GB)</label>
              <input
                type="number"
                min={1}
                value={minRam}
                onChange={(e) => setMinRam(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Min CPU Cores</label>
              <input
                type="number"
                min={1}
                value={minCpu}
                onChange={(e) => setMinCpu(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Max $/hr</label>
              <input
                type="number"
                step="0.05"
                min={0.05}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
              />
            </div>
          </div>

          {/* Matching Engine Preview */}
          <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <Sparkles className="w-4 h-4" />
                {autoMatch
                  ? "Intelligent Resource-Matching Engine (Top Match)"
                  : `Targeted Node: ${preselectedNode?.name}`}
              </div>
              {preselectedNode && (
                <button
                  type="button"
                  onClick={() => setAutoMatch(!autoMatch)}
                  className="text-[11px] text-cyan-400 hover:underline"
                >
                  {autoMatch ? "Use Selected Node" : "Switch to Auto-Match"}
                </button>
              )}
            </div>

            {autoMatch && matches.length > 0 && (
              <div className="space-y-1.5">
                {matches.slice(0, 2).map((m, idx) => (
                  <div
                    key={m.node.id}
                    className={`flex items-center justify-between p-2.5 rounded-lg border text-xs ${
                      idx === 0
                        ? "bg-cyan-500/10 border-cyan-500/30 text-white"
                        : "bg-slate-950/50 border-slate-800 text-slate-400"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-cyan-400" />
                      <div>
                        <div className="font-semibold">
                          {idx === 0 && "★ "}
                          {m.node.name} ({m.node.gpu_model})
                        </div>
                        <div className="text-[11px] text-slate-400">{m.reason}</div>
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-cyan-300 font-bold">{m.total_score}/100</div>
                      <div className="text-[11px] text-emerald-400">${m.node.price_per_hour}/hr</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {autoMatch && matches.length === 0 && (
              <div className="text-xs text-amber-400">
                No online nodes match those exact constraints. Try relaxing VRAM or Max $/hr.
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {submitting ? "Dispatching..." : "Dispatch Workload"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
