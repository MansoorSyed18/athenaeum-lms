import React, { useCallback, useEffect, useState } from "react";
import { DollarSign, Plus, Receipt } from "lucide-react";
import { api } from "../api/client";
import { formatCurrency, formatDate } from "../utils/format";
import { Modal } from "../components/ui/Modal";
import { StatCard } from "../components/ui/StatCard";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { StatusBadge } from "../components/ui/StatusBadge";

export function FinesPage({ onNotify, refreshKey, onDataMutated }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [issueId, setIssueId] = useState("");
  const [fineAmount, setFineAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadFines = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getFines();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFines();
  }, [loadFines, refreshKey]);

  const openAssess = () => {
    const eligible = data?.eligibleIssues || [];
    setIssueId(eligible[0] ? String(eligible[0].issueId) : "");
    setFineAmount(eligible[0]?.estimatedFine > 0 ? String(eligible[0].estimatedFine) : "5.00");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!issueId || !fineAmount) {
      onNotify("Select an issue record and enter a fine amount.", "error");
      return;
    }
    setSubmitting(true);
    try {
      await api.createFine({ issueId: Number(issueId), fineAmount: Number(fineAmount) });
      onNotify(`Fine of ${formatCurrency(fineAmount)} recorded for Issue #${issueId}.`);
      setModalOpen(false);
      onDataMutated?.();
      await loadFines();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading fine ledger..." />;
  if (error) return <ErrorState message={error} onRetry={loadFines} />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Fines Collected"
          value={formatCurrency(data.totalFinesCollected)}
          subtitle="Sum of all FINE records"
          icon={DollarSign}
          tone="rose"
        />
        <StatCard
          title="Total Fine Records"
          value={data.totalFineRecords}
          subtitle="Issues with assessed penalties"
          icon={Receipt}
          tone="navy"
        />
        <StatCard
          title="Unfined Issues"
          value={data.eligibleIssues.length}
          subtitle="Issues available for manual assessment"
          icon={Plus}
          tone="blue"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Fine Collection Ledger</h2>
          <p className="text-xs text-slate-500">Every fine is linked via foreign key to a BOOK_ISSUE record</p>
        </div>
        <button
          type="button"
          onClick={openAssess}
          disabled={data.eligibleIssues.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-navy-800 hover:bg-navy-900 disabled:opacity-50 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Assess Fine on Issue
        </button>
      </div>

      {data.fines.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No fines recorded"
          description="Fines appear automatically upon overdue book returns or manual assessment."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3">Fine ID</th>
                  <th className="px-5 py-3">Issue ID</th>
                  <th className="px-5 py-3">Book</th>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Issue / Return</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Fine Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.fines.map((fine) => (
                  <tr key={fine.fineId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-500">#{fine.fineId}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">Issue #{fine.issueId}</td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{fine.bookName}</td>
                    <td className="px-5 py-3.5 text-slate-700">{fine.memberName}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDate(fine.issueDate)} → {formatDate(fine.returnDate)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge variant={fine.returnDate ? "emerald" : "amber"}>
                        {fine.status}
                      </StatusBadge>
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-rose-700 tabular-nums">
                      {formatCurrency(fine.fineAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Associate Fine with Book Issue"
        subtitle="Creates a record in FINE referencing BOOK_ISSUE(Issue_ID)"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Book Issue *</label>
            <select
              required
              value={issueId}
              onChange={(e) => {
                setIssueId(e.target.value);
                const selected = data.eligibleIssues.find((i) => String(i.issueId) === e.target.value);
                if (selected && selected.estimatedFine > 0) {
                  setFineAmount(String(selected.estimatedFine));
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {data.eligibleIssues.map((i) => (
                <option key={i.issueId} value={i.issueId}>
                  Issue #{i.issueId}: {i.bookName} — {i.memberName} ({i.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Fine Amount ($) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={fineAmount}
              onChange={(e) => setFineAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-navy-800 hover:bg-navy-900 rounded-lg disabled:opacity-60"
            >
              {submitting ? "Saving..." : "Record Fine"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
