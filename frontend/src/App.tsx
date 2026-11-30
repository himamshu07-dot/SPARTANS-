import React, { useEffect, useState } from "react";
import { api } from "./api/client";
import { AuthModal } from "./components/AuthModal";
import { JobLogsModal } from "./components/JobLogsModal";
import { Navbar, TabKey } from "./components/Navbar";
import { SubmitJobModal } from "./components/SubmitJobModal";
import { ConsumerDashboard } from "./pages/ConsumerDashboard";
import { MarketplacePage } from "./pages/MarketplacePage";
import { ProviderDashboard } from "./pages/ProviderDashboard";
import { TrustOrchestrationPage } from "./pages/TrustOrchestrationPage";
import { ComputeNode, Job, NetworkStats, User } from "./types";

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>("marketplace");
  const [user, setUser] = useState<User | null>(null);
  const [nodes, setNodes] = useState<ComputeNode[]>([]);
  const [stats, setStats] = useState<NetworkStats | null>(null);

  const [authOpen, setAuthOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<ComputeNode | null>(null);
  const [activeLogJob, setActiveLogJob] = useState<Job | null>(null);

  const refreshMarket = async () => {
    try {
      const [n, s] = await Promise.all([api.listNodes(), api.networkStats()]);
      setNodes(n);
      setStats(s);
    } catch {
      // ignore
    }
  };

  const refreshUser = async () => {
    if (!localStorage.getItem("nexus_token")) return;
    try {
      const u = await api.me();
      setUser(u);
    } catch {
      localStorage.removeItem("nexus_token");
      setUser(null);
    }
  };

  useEffect(() => {
    refreshUser();
    refreshMarket();
    const timer = setInterval(refreshMarket, 4000);
    return () => clearInterval(timer);
  }, []);

  const handleAuthSuccess = (token: string, u: User) => {
    localStorage.setItem("nexus_token", token);
    setUser(u);
  };

  const handleLogout = () => {
    localStorage.removeItem("nexus_token");
    setUser(null);
  };

  const openDeployForNode = (node: ComputeNode) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setSelectedNode(node);
    setSubmitOpen(true);
  };

  const openAutoMatchDeploy = () => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setSelectedNode(null);
    setSubmitOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        stats={stats}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === "marketplace" && (
          <MarketplacePage
            nodes={nodes}
            stats={stats}
            onDeployNode={openDeployForNode}
            onAutoMatchDeploy={openAutoMatchDeploy}
          />
        )}
        {activeTab === "consumer" && (
          <ConsumerDashboard
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenSubmitJob={openAutoMatchDeploy}
            onViewLogs={(job) => setActiveLogJob(job)}
            onRefreshUser={refreshUser}
          />
        )}
        {activeTab === "provider" && (
          <ProviderDashboard
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onViewLogs={(job) => setActiveLogJob(job)}
          />
        )}
        {activeTab === "trust" && (
          <TrustOrchestrationPage nodes={nodes} user={user} onRefreshNodes={refreshMarket} />
        )}
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <SubmitJobModal
        open={submitOpen}
        preselectedNode={selectedNode}
        onClose={() => setSubmitOpen(false)}
        onSubmitted={(job) => {
          setActiveTab("consumer");
          setActiveLogJob(job);
          refreshUser();
          refreshMarket();
        }}
      />

      <JobLogsModal job={activeLogJob} onClose={() => setActiveLogJob(null)} />
    </div>
  );
}

export default App;
