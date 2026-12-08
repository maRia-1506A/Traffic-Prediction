import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Zap,
  Target,
  Database,
  ScrollText,
  LogOut,
  Menu,
  X,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const DEV_NAV_ITEMS = [
  { to: '/developer-portal/insights', label: 'Traffic Insights', icon: BarChart3 },
  { to: '/developer-portal/rl-engine', label: 'RL Engine', icon: Zap },
  { to: '/developer-portal/evaluation', label: 'Model Evaluation', icon: Target },
  { to: '/developer-portal/datasets', label: 'Datasets & Systems', icon: Database },
  { to: '/developer-portal/logs', label: 'Prediction Logs', icon: ScrollText },
];

const SIDEBAR_STORAGE_KEY = 'trafficpulse_dev_sidebar_collapsed';

export default function DeveloperLayout() {
  const { user, developerProfile, logoutDeveloper } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleDesktopSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await logoutDeveloper();
    navigate('/developer-portal', { replace: true });
  };

  const rawEmail = developerProfile?.email || user?.email || '';
  const hasRealEmail = rawEmail.includes('@');
  const devName =
    developerProfile?.name || user?.displayName || (hasRealEmail ? rawEmail.split('@')[0] : 'Developer');
  const devRoleLabel = developerProfile?.role === 'admin' ? 'Admin' : 'Authorized Developer';
  const devAvatar = user?.photoURL || null;
  const initials =
    devName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'TP';

  const activeItem =
    DEV_NAV_ITEMS.find((item) => location.pathname.startsWith(item.to)) || DEV_NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col lg:flex-row font-sans text-slate-800">
      {/* ── Mobile Developer Topbar ─────────────────────────────────────── */}
      <header className="lg:hidden bg-white px-4 h-14 flex items-center justify-between sticky top-0 z-50 border-b border-slate-200/90 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo/logo.svg"
            alt="TrafficPulse Logo"
            className="w-8 h-8 rounded-lg object-contain shadow-2xs"
          />
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900 tracking-tight">TrafficPulse</span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70">
              Portal
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((o) => !o)}
          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
          aria-label="Toggle developer navigation"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* ── Slideable Light-Frost Developer Sidebar ─────────────────────── */}
      <aside
        aria-hidden={sidebarCollapsed ? true : undefined}
        className={`fixed inset-y-0 left-0 z-50 bg-white border-r border-slate-200/90 overflow-hidden transition-all duration-300 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:z-20 lg:shrink-0 ${
          sidebarOpen ? 'w-64 translate-x-0 shadow-xl pointer-events-auto' : 'w-64 -translate-x-full shadow-none pointer-events-none'
        } ${
          sidebarCollapsed
            ? 'lg:w-0 lg:-translate-x-full lg:border-r-0 lg:opacity-0 lg:pointer-events-none'
            : 'lg:w-64 lg:translate-x-0 lg:opacity-100 lg:pointer-events-auto'
        }`}
      >
        {/* Fixed-width inner wrapper prevents text wrapping during 300ms slide */}
        <div className="w-64 h-full flex flex-col">
          {/* Brand Header (matched h-14 to align seamlessly with workspace topbar) */}
          <div className="h-14 px-4 border-b border-slate-200/80 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/logo/logo.svg"
                alt="TrafficPulse Logo"
                className="w-8 h-8 rounded-lg object-contain shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 tracking-tight truncate leading-none">
                  TrafficPulse
                </p>
                <p className="text-[11px] font-medium text-blue-600 mt-0.5 leading-none">
                  Developer Portal
                </p>
              </div>
            </div>

            {/* Close Drawer Button (Mobile only) */}
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Analytics &amp; ML
            </p>
            {DEV_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200/80 shadow-2xs'
                      : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                    {isActive && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Signed-in Developer Session Card & Sign Out */}
          <div className="p-3.5 border-t border-slate-200/80 bg-slate-50/70 space-y-2.5 shrink-0">
            <div className="rounded-xl bg-white border border-slate-200/90 p-2.5 flex items-center gap-2.5 shadow-2xs">
              <div className="relative shrink-0">
                {devAvatar ? (
                  <img
                    src={devAvatar}
                    alt={devName}
                    className="w-9 h-9 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white">
                    {initials}
                  </div>
                )}
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
                  title="Verified GitHub Session"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate" title={devName}>
                  {devName}
                </p>
                {hasRealEmail && (
                  <p className="text-[11px] text-slate-500 truncate" title={rawEmail}>
                    {rawEmail}
                  </p>
                )}
                <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                  {devRoleLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition cursor-pointer shadow-2xs"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Main Developer Content Workspace ────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 transition-all duration-300">
        <header className="hidden lg:flex items-center justify-between h-14 px-6 bg-white/90 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 transition cursor-pointer shrink-0"
              title={sidebarCollapsed ? 'Show sidebar navigation' : 'Slide sidebar closed for full-screen view'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? (
                <>
                  <PanelLeftOpen className="w-4 h-4 text-blue-600" />
                  <span>Menu</span>
                </>
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            {sidebarCollapsed && (
              <div className="flex items-center gap-2 pr-2 border-r border-slate-200">
                <img
                  src="/logo/logo.svg"
                  alt="TrafficPulse Logo"
                  className="w-6 h-6 rounded-md object-contain"
                />
                <span className="text-xs font-bold text-slate-800">TrafficPulse</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-slate-400 font-medium">Portal</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-slate-800 truncate">{activeItem.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live Session
            </span>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 transition"
            >
              <span>Public Site</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </header>

        <main
          className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 transition-all duration-300 ${
            sidebarCollapsed ? 'max-w-full' : 'max-w-7xl'
          }`}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
