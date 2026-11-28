import React, { useCallback, useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { api } from "../api/client";
import { downloadCsv, formatCurrency, formatDate } from "../utils/format";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { StatusBadge } from "../components/ui/StatusBadge";

const REPORT_TYPES = [
  { id: "issued", label: "Issued Books Report" },
  { id: "pending", label: "Pending Returns Report" },
  { id: "inventory", label: "Available Inventory Report" },
  { id: "member-issues", label: "Member-wise Issue Report" },
  { id: "fines", label: "Total Fine Report" },
];

export function ReportsPage({ onNotify, refreshKey }) {
  const [activeReport, setActiveReport] = useState("issued");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getReport(activeReport);
      setReport(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeReport]);

  useEffect(() => {
    loadReport();
  }, [loadReport, refreshKey]);

  const handleExportCsv = () => {
    if (!report?.rows?.length) {
      onNotify("No rows to export.", "info");
      return;
    }
    downloadCsv(`library-${activeReport}-report.csv`, report.rows);
    onNotify(`Exported ${report.title} to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* Report Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveReport(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                activeReport === tab.id
                  ? "bg-navy-800 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!report?.rows?.length}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {loading ? (
        <LoadingState label="Generating report..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReport} />
      ) : !report ? null : (
        <div className="space-y-5">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Object.entries(report.summary || {}).map(([key, val]) => (
              <div key={key} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  {key.replace(/([A-Z])/g, " $1")}
                </p>
                <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                  {key.toLowerCase().includes("fine") ? formatCurrency(val) : val}
                </p>
              </div>
            ))}
          </div>

          {/* Report Table */}
          {report.rows.length === 0 ? (
            <EmptyState icon={FileText} title="No data in this report" />
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{report.title}</h3>
                <span className="text-xs text-slate-400">
                  Generated {formatDate(report.generatedAt)}
                </span>
              </div>

              <div className="overflow-x-auto">
                {activeReport === "inventory" && (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <th className="px-5 py-3">Book</th>
                        <th className="px-5 py-3">Author</th>
                        <th className="px-5 py-3">Publisher</th>
                        <th className="px-5 py-3 text-right">Price</th>
                        <th className="px-5 py-3 text-center">Available</th>
                        <th className="px-5 py-3 text-center">Issued Out</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.rows.map((r) => (
                        <tr key={r.bookId}>
                          <td className="px-5 py-3 font-medium text-slate-900">{r.bookName}</td>
                          <td className="px-5 py-3 text-slate-600">{r.authorName}</td>
                          <td className="px-5 py-3 text-slate-600">{r.publisher}</td>
                          <td className="px-5 py-3 text-right tabular-nums">{formatCurrency(r.price)}</td>
                          <td className="px-5 py-3 text-center">
                            <StatusBadge variant={r.availableQuantity > 0 ? "emerald" : "rose"}>
                              {r.availableQuantity}
                            </StatusBadge>
                          </td>
                          <td className="px-5 py-3 text-center tabular-nums">{r.activeIssuedCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {(activeReport === "issued" || activeReport === "pending") && (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <th className="px-5 py-3">Issue ID</th>
                        <th className="px-5 py-3">Book</th>
                        <th className="px-5 py-3">Member</th>
                        <th className="px-5 py-3">Issued On</th>
                        <th className="px-5 py-3">Returned On</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Fine</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.rows.map((r) => (
                        <tr key={r.issueId}>
                          <td className="px-5 py-3 font-mono text-xs text-slate-500">#{r.issueId}</td>
                          <td className="px-5 py-3 font-medium text-slate-900">{r.bookName}</td>
                          <td className="px-5 py-3 text-slate-600">{r.memberName}</td>
                          <td className="px-5 py-3 text-xs text-slate-600">{formatDate(r.issueDate)}</td>
                          <td className="px-5 py-3 text-xs text-slate-600">{formatDate(r.returnDate)}</td>
                          <td className="px-5 py-3">
                            <StatusBadge
                              variant={
                                r.status === "Returned"
                                  ? "emerald"
                                  : r.status === "Overdue"
                                  ? "rose"
                                  : "amber"
                              }
                            >
                              {r.status}
                            </StatusBadge>
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums">
                            {formatCurrency(r.fineAmount || r.estimatedFine || 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {activeReport === "member-issues" && (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <th className="px-5 py-3">Member</th>
                        <th className="px-5 py-3">Contact</th>
                        <th className="px-5 py-3 text-center">Total Borrowed</th>
                        <th className="px-5 py-3 text-center">Pending</th>
                        <th className="px-5 py-3">Active Books</th>
                        <th className="px-5 py-3 text-right">Fines</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.rows.map((r) => (
                        <tr key={r.memberId}>
                          <td className="px-5 py-3 font-medium text-slate-900">{r.memberName}</td>
                          <td className="px-5 py-3 text-xs text-slate-600">{r.email}</td>
                          <td className="px-5 py-3 text-center tabular-nums">{r.totalBorrowed}</td>
                          <td className="px-5 py-3 text-center">
                            <StatusBadge variant={r.pendingReturns > 0 ? "amber" : "emerald"}>
                              {r.pendingReturns}
                            </StatusBadge>
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-600">{r.activeBooks}</td>
                          <td className="px-5 py-3 text-right tabular-nums">{formatCurrency(r.totalFines)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {activeReport === "fines" && (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <th className="px-5 py-3">Fine ID</th>
                        <th className="px-5 py-3">Issue ID</th>
                        <th className="px-5 py-3">Book</th>
                        <th className="px-5 py-3">Member</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.rows.map((r) => (
                        <tr key={r.fineId}>
                          <td className="px-5 py-3 font-mono text-xs text-slate-500">#{r.fineId}</td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-600">#{r.issueId}</td>
                          <td className="px-5 py-3 font-medium text-slate-900">{r.bookName}</td>
                          <td className="px-5 py-3 text-slate-600">{r.memberName}</td>
                          <td className="px-5 py-3">
                            <StatusBadge variant={r.returnDate ? "emerald" : "amber"}>{r.status}</StatusBadge>
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-rose-700 tabular-nums">
                            {formatCurrency(r.fineAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
