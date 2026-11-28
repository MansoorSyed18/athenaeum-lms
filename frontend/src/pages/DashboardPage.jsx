import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  BookCheck,
  BookOpen,
  Clock,
  DollarSign,
  FileBarChart,
  Plus,
  RotateCcw,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { formatCurrency, formatDate } from "../utils/format";
import { ErrorState, LoadingState } from "../components/ui/States";
import { StatCard } from "../components/ui/StatCard";
import { StatusBadge } from "../components/ui/StatusBadge";

export function DashboardPage({ onNavigate, onQuickIssue, onNotify, refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [returningId, setReturningId] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  const handleQuickReturn = async (issueId, bookName) => {
    setReturningId(issueId);
    try {
      await api.returnBook(issueId);
      onNotify(`Returned "${bookName}" and restored inventory.`);
      await loadDashboard();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setReturningId(null);
    }
  };

  if (loading) return <LoadingState label="Loading library dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;
  if (!data) return null;

  const { kpis, bookInventoryChart, issueReturnAnalytics, recentIssues, pendingReturns } = data;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="Total Books"
          value={kpis.totalBooks}
          subtitle={`${kpis.availableTitles} titles currently in stock`}
          icon={BookOpen}
          tone="navy"
          onClick={() => onNavigate("books")}
        />
        <StatCard
          title="Available Books"
          value={kpis.availableBooks}
          subtitle="Total copies ready to issue"
          icon={BookCheck}
          tone="emerald"
          onClick={() => onNavigate("books")}
        />
        <StatCard
          title="Issued Books"
          value={kpis.issuedBooks}
          subtitle={`${kpis.totalIssuedAllTime} total lifetime issues`}
          icon={ArrowLeftRight}
          tone="blue"
          onClick={() => onNavigate("issues")}
        />
        <StatCard
          title="Total Members"
          value={kpis.totalMembers}
          subtitle="Registered library patrons"
          icon={Users}
          tone="navy"
          onClick={() => onNavigate("members")}
        />
        <StatCard
          title="Pending Returns"
          value={kpis.pendingReturns}
          subtitle={`${kpis.returnedCount} completed returns`}
          icon={Clock}
          tone="amber"
          onClick={() => onNavigate("issues")}
        />
        <StatCard
          title="Total Fines Collected"
          value={formatCurrency(kpis.totalFinesCollected)}
          subtitle="Assessed late return fees"
          icon={DollarSign}
          tone="rose"
          onClick={() => onNavigate("fines")}
        />
      </div>

      {/* Quick Action Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Quick Actions</h2>
          <p className="text-xs text-slate-500">Jump straight to common circulation and catalog tasks</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickIssue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-navy-800 hover:bg-navy-900 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Issue Book
          </button>
          <button
            type="button"
            onClick={() => onNavigate("books")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Manage Books
          </button>
          <button
            type="button"
            onClick={() => onNavigate("members")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Manage Members
          </button>
          <button
            type="button"
            onClick={() => onNavigate("reports")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
          >
            <FileBarChart className="w-3.5 h-3.5" />
            View Reports
          </button>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Book Inventory by Author</h3>
            <p className="text-xs text-slate-500">Available copies vs currently issued copies</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bookInventoryChart} margin={{ top: 10, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="author"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickFormatter={(val) => (val.length > 13 ? `${val.slice(0, 12)}…` : val)}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                <Bar dataKey="available" name="Available Copies" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="issued" name="Currently Issued" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Issue & Return Analytics</h3>
            <p className="text-xs text-slate-500">Weekly circulation trends across recent weeks</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={issueReturnAnalytics} margin={{ top: 10, right: 12, left: -12, bottom: 10 }}>
                <defs>
                  <linearGradient id="issuedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="returnedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                <Area
                  type="monotone"
                  dataKey="issued"
                  name="Books Issued"
                  stroke="#1e3a8a"
                  strokeWidth={2}
                  fill="url(#issuedGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="returned"
                  name="Books Returned"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#returnedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recently Issued Books */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recently Issued Books</h3>
              <p className="text-xs text-slate-500">Latest circulation activity</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("issues")}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentIssues.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No recent issue transactions.</p>
            ) : (
              recentIssues.map((issue) => (
                <div key={issue.issueId} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{issue.bookName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      Issued to <span className="font-medium text-slate-700">{issue.memberName}</span> on{" "}
                      {formatDate(issue.issueDate)}
                    </p>
                  </div>
                  <StatusBadge
                    variant={
                      issue.status === "Returned"
                        ? "emerald"
                        : issue.status === "Overdue"
                        ? "rose"
                        : "amber"
                    }
                  >
                    {issue.status}
                  </StatusBadge>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Returns Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Pending Returns</h3>
              <p className="text-xs text-slate-500">Books currently checked out by members</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("issues")}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Manage desk
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-2.5">Book</th>
                  <th className="px-4 py-2.5">Member</th>
                  <th className="px-4 py-2.5">Held</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pendingReturns.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      All issued books have been returned.
                    </td>
                  </tr>
                ) : (
                  pendingReturns.map((row) => (
                    <tr key={row.issueId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900 max-w-[180px] truncate">
                        {row.bookName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{row.memberName}</td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={row.overdueDays > 0 ? "rose" : "amber"}>
                          {row.daysHeld}d {row.overdueDays > 0 ? `(+${row.overdueDays}d late)` : ""}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={returningId === row.issueId}
                          onClick={() => handleQuickReturn(row.issueId, row.bookName)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 transition-colors"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {returningId === row.issueId ? "Returning..." : "Return"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
