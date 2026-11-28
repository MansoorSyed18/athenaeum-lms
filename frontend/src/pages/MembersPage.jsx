import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Mail, Pencil, Phone, Plus, Search, Trash2, Users } from "lucide-react";
import { api } from "../api/client";
import { formatDate } from "../utils/format";
import { Modal } from "../components/ui/Modal";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { StatusBadge } from "../components/ui/StatusBadge";

export function MembersPage({ onNotify, refreshKey }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [form, setForm] = useState({ memberName: "", phone: "", email: "" });
  const [submitting, setSubmitting] = useState(false);

  const [historyMember, setHistoryMember] = useState(null);
  const [memberIssues, setMemberIssues] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!hasLoaded) setLoading(true);
    setError("");
    try {
      const res = await api.getMembers(search);
      setMembers(res.members || []);
      setHasLoaded(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, hasLoaded]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers, refreshKey]);

  const openCreate = () => {
    setEditingMember(null);
    setForm({ memberName: "", phone: "", email: "" });
    setFormOpen(true);
  };

  const openEdit = (member) => {
    setEditingMember(member);
    setForm({
      memberName: member.memberName,
      phone: member.phone,
      email: member.email,
    });
    setFormOpen(true);
  };

  const openHistory = async (member) => {
    setHistoryMember(member);
    setHistoryLoading(true);
    try {
      const res = await api.getIssues({ memberId: member.memberId });
      setMemberIssues(res.issues || []);
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingMember) {
        await api.updateMember(editingMember.memberId, form);
        onNotify(`Updated member "${form.memberName}".`);
      } else {
        await api.createMember(form);
        onNotify(`Registered member "${form.memberName}".`);
      }
      setFormOpen(false);
      await loadMembers();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (member) => {
    if (!window.confirm(`Delete member "${member.memberName}"?`)) return;
    try {
      await api.deleteMember(member.memberId);
      onNotify(`Deleted member "${member.memberName}".`);
      await loadMembers();
    } catch (err) {
      onNotify(err.message, "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search members by name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-navy-800 hover:bg-navy-900 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Register Member
        </button>
      </div>

      {loading ? (
        <LoadingState label="Loading members directory..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadMembers} />
      ) : members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members found"
          description="Register a new library member to start issuing books."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Member Name</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3 text-center">Borrowing Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {members.map((m) => (
                  <tr key={m.memberId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 text-slate-500 font-mono text-xs">#{m.memberId}</td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{m.memberName}</td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {m.phone}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {m.email}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {m.pendingIssuesCount > 0 ? (
                        <StatusBadge variant="amber">{m.pendingIssuesCount} Pending Return</StatusBadge>
                      ) : (
                        <StatusBadge variant="emerald">Clear ({m.totalIssuesCount} total)</StatusBadge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openHistory(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
                          title="View issued books"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Books
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-navy-700 hover:bg-slate-100"
                          title="Edit member"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Member Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingMember ? "Edit Member Record" : "Register New Member"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.memberName}
              onChange={(e) => setForm({ ...form, memberName: e.target.value })}
              placeholder="e.g., Aarav Sharma"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number *</label>
            <input
              type="text"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="555-0123"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="member@library.edu"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-navy-800 hover:bg-navy-900 rounded-lg disabled:opacity-60"
            >
              {submitting ? "Saving..." : editingMember ? "Save Changes" : "Register"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Member Book Issues History Modal */}
      <Modal
        open={Boolean(historyMember)}
        onClose={() => setHistoryMember(null)}
        title={`Issued Books — ${historyMember?.memberName || ""}`}
        subtitle={historyMember?.email}
        maxWidth="max-w-2xl"
      >
        {historyLoading ? (
          <LoadingState label="Loading member history..." />
        ) : memberIssues.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">
            This member has not borrowed any books yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {memberIssues.map((issue) => (
              <div key={issue.issueId} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">{issue.bookName}</p>
                  <p className="text-xs text-slate-500">
                    Issued: {formatDate(issue.issueDate)} &middot; Returned:{" "}
                    {formatDate(issue.returnDate)}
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
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
