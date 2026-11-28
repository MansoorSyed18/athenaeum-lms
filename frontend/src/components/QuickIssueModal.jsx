import React, { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { api } from "../api/client";
import { Modal } from "./ui/Modal";

export function QuickIssueModal({ open, onClose, onSuccess, onNotify }) {
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [bookId, setBookId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    Promise.all([api.getBooks(), api.getMembers()])
      .then(([bRes, mRes]) => {
        const bList = bRes.books || [];
        const mList = mRes.members || [];
        setBooks(bList);
        setMembers(mList);
        const firstAvailable = bList.find((b) => b.availableQuantity > 0) || bList[0];
        setBookId(firstAvailable ? String(firstAvailable.bookId) : "");
        setMemberId(mList[0] ? String(mList[0].memberId) : "");
      })
      .catch((err) => onNotify(err.message, "error"))
      .finally(() => setLoading(false));
  }, [open, onNotify]);

  const selectedBook = books.find((b) => String(b.bookId) === String(bookId));
  const isOutOfStock = selectedBook && selectedBook.availableQuantity <= 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!bookId || !memberId) {
      onNotify("Select both a book and a member.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.issueBook({
        bookId: Number(bookId),
        memberId: Number(memberId),
        issueDate,
      });
      onNotify(`Issued "${created.bookName}" to ${created.memberName}.`);
      onSuccess?.();
      onClose();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue Book to Member"
      subtitle="Automatically validates availability and decrements stock by 1"
    >
      {loading ? (
        <p className="text-sm text-slate-500 py-6 text-center">Loading books and members...</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Select Book *</label>
            <select
              required
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              {books.map((b) => (
                <option key={b.bookId} value={b.bookId}>
                  {b.bookName} — {b.authorName} ({b.availableQuantity} available)
                </option>
              ))}
            </select>
          </div>

          {isOutOfStock && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Zero Availability Guard</p>
                <p className="mt-0.5">
                  "{selectedBook.bookName}" has 0 available copies. Issuing is blocked by database integrity rules.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Select Member *</label>
            <select
              required
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              {members.map((m) => (
                <option key={m.memberId} value={m.memberId}>
                  {m.memberName} ({m.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Issue Date *</label>
            <input
              type="date"
              required
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || isOutOfStock}
              className="px-4 py-2 text-xs font-semibold text-white bg-navy-800 hover:bg-navy-900 rounded-lg disabled:opacity-50"
            >
              {submitting ? "Issuing..." : "Confirm Issue"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
