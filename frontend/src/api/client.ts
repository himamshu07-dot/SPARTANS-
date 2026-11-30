const API_BASE = "/api";

function getToken(): string | null {
  return localStorage.getItem("nexus_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ access_token: string; user: any }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string, role: string) =>
    request<{ access_token: string; user: any }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, role }),
    }),
  me: () => request<any>("/auth/me"),

  // Nodes
  listNodes: (params = "") => request<any[]>(`/nodes${params ? `?${params}` : ""}`),
  listMyNodes: () => request<any[]>("/nodes/mine"),
  registerNode: (payload: any) =>
    request<any>("/nodes", { method: "POST", body: JSON.stringify(payload) }),
  verifyNode: (nodeId: string, tier: string) =>
    request<any>(`/nodes/${nodeId}/verify?tier=${tier}`, { method: "POST" }),
  deleteNode: (nodeId: string) =>
    request<void>(`/nodes/${nodeId}`, { method: "DELETE" }),

  // Jobs & Matching
  matchPreview: (payload: any) =>
    request<any[]>("/jobs/match-preview", { method: "POST", body: JSON.stringify(payload) }),
  submitJob: (payload: any) =>
    request<any>("/jobs", { method: "POST", body: JSON.stringify(payload) }),
  listJobs: (scope = "mine") => request<any[]>(`/jobs?scope=${scope}`),
  getJobLogs: (jobId: string, afterId = 0) =>
    request<any[]>(`/jobs/${jobId}/logs?after_id=${afterId}`),
  cancelJob: (jobId: string) =>
    request<any>(`/jobs/${jobId}/cancel`, { method: "POST" }),

  // Billing & Network
  networkStats: () => request<any>("/billing/network-stats"),
  billingSummary: () => request<any>("/billing/summary"),
  topup: (amount: number) =>
    request<any>("/billing/topup", { method: "POST", body: JSON.stringify({ amount }) }),
  transactions: () => request<any[]>("/billing/transactions"),
  auditEvents: () => request<any[]>("/billing/audit-events"),
};
