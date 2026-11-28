import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, Plus, RotateCcw, Search } from "lucide-react";
import { api } from "../api/client";
import { formatCurrency, formatDate } from "../utils/format";
import { Modal } from "../components/ui/Modal";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { StatusBadge } from "../components/ui/StatusBadge";

const FILTERS = [
  { id: "all", label: "All Records" },
  { id: "pending", label: "Pending Returns" },
  { id: "overdue", label: "Overdue" },
  { id: "returned", label: "Returned" },
];

export function IssueReturnPage({ onQuickIssue, onNotify, refreshKey, onDataMutated }) {
  const [issues, setIssues] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");

  const [returnTarget, setReturnTarget] = useState(null);
  const [customFine, setCustomFine] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadIssues = useCallback(async () => {
    if (!hasLoaded) setLoading(true);
    setError("");
    try {
      const res = await api.getIssues({ status: statusFilter, search });
      setIssues(res.issues || []);
      setHasLoaded(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, hasLoaded]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues, refreshKey]);

  const openReturnModal = (issue) => {
    setReturnTarget(issue);
    setCustomFine(issue.estimatedFine > 0 ? String(issue.estimatedFine) : "0");
  };

  const handleReturnSubmit = async (e) => {
    e.preventDefault();
    if (!returnTarget) return;
    setSubmitting(true);
    try {
      const result = await api.returnBook(returnTarget.issueId, {
        customFineAmount: customFine === "" ? null : Number(customFine),
      });
      onNotify(
        `Returned "${result.bookName}".${
          result.fineAmount > 0 ? ` Fine assessed: ${formatCurrency(result.fineAmount)}.` : ""
        }`
      );
      setReturnTarget(null);
      onDataMutated?.();
      await loadIssues();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === f.id
                  ? "bg-navy-800 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search book or member..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <button
            type="button"
            onClick={onQuickIssue}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-navy-800 hover:bg-navy-900 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Issue New Book
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading circulation records..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadIssues} />
      ) : issues.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No issue records found"
          description="Issue a book to a member or adjust your active filter."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3">Issue ID</th>
                  <th className="px-5 py-3">Book</th>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Issue Date</th>
                  <th className="px-5 py-3">Return Date</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Fine</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {issues.map((issue) => (
                  <tr key={issue.issueId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 text-slate-500 font-mono text-xs">#{issue.issueId}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{issue.bookName}</p>
                      <p className="text-xs text-slate-500">{issue.authorName}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{issue.memberName}</p>
                      <p className="text-xs text-slate-500">{issue.memberEmail}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 text-xs">{formatDate(issue.issueDate)}</td>
                    <td className="px-5 py-3.5 text-slate-600 text-xs">{formatDate(issue.returnDate)}</td>
                    <td className="px-5 py-3.5">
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
                        {issue.status === "Overdue" ? ` (+${issue.overdueDays}d)` : ""}
                      </StatusBadge>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-xs font-medium text-slate-700">
                      {issue.fineAmount > 0
                        ? formatCurrency(issue.fineAmount)
                        : !issue.returnDate && issue.estimatedFine > 0
                        ? `Est. ${formatCurrency(issue.estimatedFine)}`
                        : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {issue.returnDate ? (
                        <span className="text-xs text-slate-400">Completed</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReturnModal(issue)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Process Return
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Return Modal */}
      <Modal
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title="Process Book Return"
        subtitle={`Issue #${returnTarget?.issueId} — ${returnTarget?.bookName || ""}`}
      >
        {returnTarget && (
          <form onSubmit={handleReturnSubmit} className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Borrower:</span>
                <span className="font-semibold text-slate-900">{returnTarget.memberName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Issued Date:</span>
                <span className="font-medium text-slate-800">{formatDate(returnTarget.issueDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Days Held:</span>
                <span className="font-medium text-slate-800">
                  {returnTarget.daysHeld} days ({returnTarget.overdueDays} overdue)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Policy Auto-Calculated Fine:</span>
                <span className="font-semibold text-rose-700">
                  {formatCurrency(returnTarget.estimatedFine)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Collected Fine Amount ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={customFine}
                onChange={(e) => setCustomFine(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Returning this book automatically restores +1 copy to inventory.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold text-white bg-navy-800 hover:bg-navy-900 rounded-lg disabled:opacity-60"
              >
                {submitting ? "Processing..." : "Confirm Return"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
