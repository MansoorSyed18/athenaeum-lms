import React, { useState } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Database,
  DollarSign,
  LayoutDashboard,
  Library,
  Menu,
  Plus,
  Users,
  UserCheck,
  X,
} from "lucide-react";

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "books", label: "Books", icon: BookOpen },
  { id: "authors", label: "Authors", icon: UserCheck },
  { id: "members", label: "Members", icon: Users },
  { id: "issues", label: "Issue / Return", icon: ArrowLeftRight },
  { id: "fines", label: "Fine Management", icon: DollarSign },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "db-ops", label: "Database Operations", icon: Database },
];

const PAGE_TITLES = {
  dashboard: { title: "Library Overview", subtitle: "Real-time inventory, circulation, and fine analytics" },
  books: { title: "Book Catalog", subtitle: "Manage titles, pricing, authors, and copy availability" },
  authors: { title: "Authors Directory", subtitle: "Explore authors and inspect all published titles per author" },
  members: { title: "Members Registry", subtitle: "Manage library members and monitor active borrowing" },
  issues: { title: "Issue & Return Desk", subtitle: "Process book checkouts, returns, and stock updates" },
  fines: { title: "Fine Management", subtitle: "Track collected overdue fines and associate issue penalties" },
  reports: { title: "Library Reports", subtitle: "Operational summaries and downloadable CSV exports" },
  "db-ops": {
    title: "Database Operations",
    subtitle: "Inspect live Oracle SQL / PL-SQL and MongoDB scripts & query previews",
  },
};

export function Layout({ activePage, onNavigate, systemStatus, onQuickIssue, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const meta = PAGE_TITLES[activePage] || PAGE_TITLES.dashboard;

  const providerLabel =
    systemStatus?.activeProvider === "oracle"
      ? "Oracle DB Live"
      : systemStatus?.activeProvider === "mongodb"
      ? "MongoDB Live"
      : "Local Fallback Store";

  const providerTone =
    systemStatus?.activeProvider === "oracle" || systemStatus?.activeProvider === "mongodb"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : "bg-amber-50 text-amber-800 border-amber-200";

  const NavContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800">
        <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
          <Library className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-bold text-white tracking-tight leading-none">Athenaeum</p>
          <p className="text-[11px] text-slate-400 mt-1">Library Management</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3 text-xs">
          <p className="text-slate-400 font-medium">Database Layer</p>
          <p className="text-slate-200 font-semibold mt-1">{providerLabel}</p>
          <div className="mt-2 space-y-1 text-[11px] text-slate-400">
            <div className="flex justify-between">
              <span>Oracle:</span>
              <span className={systemStatus?.oracle?.connected ? "text-emerald-400" : "text-slate-400"}>
                {systemStatus?.oracle?.state || "checking"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>MongoDB:</span>
              <span className={systemStatus?.mongodb?.connected ? "text-emerald-400" : "text-slate-400"}>
                {systemStatus?.mongodb?.state || "checking"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-navy-900 border-r border-slate-800">
        <NavContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-navy-900 h-full z-10 flex flex-col">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 text-slate-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
            <NavContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-semibold text-slate-900 truncate">{meta.title}</h1>
                <p className="text-xs text-slate-500 truncate hidden sm:block">{meta.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate("db-ops")}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${providerTone}`}
                title="View database status & scripts"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    systemStatus?.activeProvider === "local-fallback" ? "bg-amber-500" : "bg-emerald-500"
                  }`}
                />
                {providerLabel}
              </button>
              <button
                type="button"
                onClick={onQuickIssue}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-navy-800 hover:bg-navy-900 shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Issue Book</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
