import React from "react";
import { Cpu, Globe, ShieldCheck, Server, Terminal, Wallet, LogOut, LogIn } from "lucide-react";
import { NetworkStats, User } from "../types";

export type TabKey = "marketplace" | "consumer" | "provider" | "trust";

interface NavbarProps {
  activeTab: TabKey;
  setActiveTab: (t: TabKey) => void;
  user: User | null;
  stats: NetworkStats | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  user,
  stats,
  onOpenAuth,
  onLogout,
}) => {
  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: "marketplace", label: "Marketplace", icon: <Globe className="w-4 h-4" /> },
    { key: "consumer", label: "Consumer Studio", icon: <Terminal className="w-4 h-4" /> },
    { key: "provider", label: "Provider Hub", icon: <Server className="w-4 h-4" /> },
    { key: "trust", label: "Trust & Orchestration", icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070B14]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div
          onClick={() => setActiveTab("marketplace")}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-600 p-[1px] shadow-lg shadow-cyan-500/20">
            <div className="w-full h-full rounded-[11px] bg-[#070B14] flex items-center justify-center">
              <Cpu className="w-5 h-5 text-cyan-400 group-hover:scale-110 transition-transform" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-wider text-white text-sm sm:text-base">
                NEXUS <span className="text-cyan-400">COMPUTE</span>
              </span>
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {stats ? `${stats.online_nodes} NODES LIVE` : "MESH ONLINE"}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">Decentralized GPU & RAM Network</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="hidden lg:flex items-center gap-1 bg-slate-900/70 p-1 rounded-xl border border-slate-800">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-sm shadow-cyan-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User / Auth */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs">
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-400">Balance:</span>
                <span className="font-mono font-semibold text-emerald-400">
                  ${user.wallet_balance.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
                <div className="text-right hidden md:block">
                  <div className="text-xs font-semibold text-slate-200">{user.name}</div>
                  <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-mono">
                    {user.role}
                  </div>
                </div>
                <button
                  onClick={onLogout}
                  title="Sign out"
                  className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-semibold text-xs shadow-lg shadow-cyan-500/20 transition-all"
            >
              <LogIn className="w-4 h-4" />
              Connect / Sign In
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex lg:hidden border-t border-slate-800/80 px-2 py-1.5 gap-1 overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.key}
            onClick={() => setActiveTab(item.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === item.key
                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                : "text-slate-400"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>
    </header>
  );
};
