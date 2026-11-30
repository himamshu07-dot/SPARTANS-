export interface User {
  id: string;
  email: string;
  name: string;
  role: "consumer" | "provider" | "both" | "admin";
  wallet_balance: number;
  total_spent: number;
  total_earned: number;
  verification_status: string;
  created_at: string;
}

export interface ComputeNode {
  id: string;
  owner_id: string;
  name: string;
  node_token?: string;
  hostname: string;
  os_info: string;
  region: string;
  gpu_model: string;
  gpu_count: number;
  vram_gb: number;
  cpu_model: string;
  cpu_cores: number;
  ram_gb: number;
  storage_gb: number;
  price_per_hour: number;
  cloud_ref_price_per_hour: number;
  status: "online" | "busy" | "offline";
  verification_tier: "unverified" | "verified" | "enterprise";
  docker_enabled: boolean;
  reliability_score: number;
  total_jobs_completed: number;
  total_uptime_hours: number;
  is_demo: boolean;
  current_cpu_util: number;
  current_ram_util: number;
  current_gpu_util: number;
  current_vram_used_gb: number;
  current_temp_c: number;
  last_heartbeat: string | null;
  created_at: string;
}

export interface MatchCandidate {
  node: ComputeNode;
  total_score: number;
  cost_score: number;
  performance_score: number;
  reliability_score: number;
  availability_score: number;
  estimated_savings_pct: number;
  reason: string;
}

export interface Job {
  id: string;
  consumer_id: string;
  node_id: string | null;
  title: string;
  workload_type: string;
  docker_image: string;
  command: string;
  min_vram_gb: number;
  min_ram_gb: number;
  min_cpu_cores: number;
  max_price_per_hour: number;
  gpu_required: boolean;
  timeout_seconds: number;
  status: "queued" | "matched" | "running" | "completed" | "failed" | "cancelled";
  match_score: number;
  isolation_mode: string;
  started_at: string | null;
  completed_at: string | null;
  duration_seconds: number;
  total_cost: number;
  provider_payout_amount: number;
  platform_fee_amount: number;
  cloud_estimated_cost: number;
  exit_code: number | null;
  error_message: string | null;
  created_at: string;
  node_name?: string;
  node_gpu?: string;
}

export interface JobLog {
  id: number;
  job_id: string;
  stream: "stdout" | "stderr" | "system";
  message: string;
  timestamp: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  job_id: string | null;
  tx_type: string;
  amount: number;
  description: string;
  created_at: string;
}

export interface NetworkStats {
  total_nodes: number;
  online_nodes: number;
  total_vram_gb: number;
  total_ram_gb: number;
  total_cpu_cores: number;
  avg_cloud_savings_pct: number;
  total_jobs_executed: number;
}

export interface BillingSummary {
  wallet_balance: number;
  total_spent: number;
  total_earned: number;
  cloud_equivalent_cost: number;
  total_cloud_savings: number;
  completed_jobs_count: number;
}

export interface AuditEvent {
  id: string;
  actor_id: string | null;
  event_type: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}
