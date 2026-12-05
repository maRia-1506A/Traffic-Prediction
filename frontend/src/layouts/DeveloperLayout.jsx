import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Zap,
  Target,
  Database,
  ScrollText,
  LogOut,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const DEV_NAV_ITEMS = [
  {
    to: '/internal-portal/insights',
    label: 'Traffic Insights',
    icon: BarChart3,
  },
  {
    to: '/internal-portal/rl-engine',
    label: 'RL Engine',
    icon: Zap,
  },
  {
    to: '/internal-portal/evaluation',
    label: 'Model Evaluation',
    icon: Target,
  },
  {
    to: '/internal-portal/datasets',
    label: 'Datasets & Systems',
    icon: Database,
  },
  {
    to: '/internal-portal/logs',
    label: 'Prediction Logs',
    icon: ScrollText,
  },
];

export default function DeveloperLayout() {
  const { user, developerProfile, logoutDeveloper } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logoutDeveloper();
    navigate('/internal-portal', { replace: true });
  };

  const devEmail = developerProfile?.email || user?.email || 'Authorized Developer';
  const devName = developerProfile?.name || user?.displayName || null;
  const devAvatar = user?.photoURL || null;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row font-sans">
      {/* ── Mobile Developer Topbar ─────────────────────────────────────── */}
      <header className="lg:hidden bg-slate-900 text-white px-4 h-14 flex items-center justify-between sticky top-0 z-50 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">TrafficPulse Portal</p>
            <p className="text-[10px] text-indigo-300 font-mono uppercase tracking-wider">Internal Dev Console</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((o) => !o)}
          className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          aria-label="Toggle developer navigation"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* ── Dedicated Developer Sidebar (Zero Public Navigation) ─────────── */}
      <aside
        className={`${
          sidebarOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden'
        } lg:flex lg:sticky lg:top-0 lg:h-screen w-64 shrink-0 bg-slate-900 text-slate-200 flex-col border-r border-slate-800`}
      >
        {/* Brand */}
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600/90 border border-indigo-400/30 flex items-center justify-center shadow-sm shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white tracking-tight truncate">
              TrafficPulse Internal
            </p>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Developer Portal
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Engineering &amp; ML Modules
          </p>
          {DEV_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Signed-in Developer Session & Sign Out */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50 space-y-3">
          <div className="px-2 flex items-center gap-2.5">
            {devAvatar && (
              <img
                src={devAvatar}
                alt={devName || devEmail}
                className="w-8 h-8 rounded-full border border-slate-700 shrink-0 object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Signed In (GitHub)
              </p>
              {devName && (
                <p className="text-xs font-semibold text-white truncate mt-0.5" title={devName}>
                  {devName}
                </p>
              )}
              <p className="text-[11px] font-medium text-slate-300 truncate" title={devEmail}>
                {devEmail}
              </p>
              <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {developerProfile?.role === 'admin' ? 'Admin' : 'Authorized Developer'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-700 hover:border-rose-500 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Main Developer Content Workspace ────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="hidden lg:flex items-center justify-between h-14 px-6 bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
              /internal-portal
            </span>
            <span>Private Telemetry, RL Control &amp; Data Administration</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500">
              Session: <strong className="text-slate-800">{devEmail}</strong>
            </span>
          </div>
        </div>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

