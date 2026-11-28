import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Pencil, Plus, Search, Trash2, UserCheck } from "lucide-react";
import { api } from "../api/client";
import { formatCurrency } from "../utils/format";
import { Modal } from "../components/ui/Modal";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { StatusBadge } from "../components/ui/StatusBadge";

export function AuthorsPage({ onNotify, refreshKey }) {
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingAuthor, setEditingAuthor] = useState(null);
  const [authorName, setAuthorName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAuthors = useCallback(async () => {
    if (!hasLoaded) setLoading(true);
    setError("");
    try {
      const res = await api.getAuthors(search);
      setAuthors(res.authors || []);
      setHasLoaded(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, hasLoaded]);

  useEffect(() => {
    loadAuthors();
  }, [loadAuthors, refreshKey]);

  const openCreate = () => {
    setEditingAuthor(null);
    setAuthorName("");
    setFormOpen(true);
  };

  const openEdit = (author) => {
    setEditingAuthor(author);
    setAuthorName(author.authorName);
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!authorName.trim()) {
      onNotify("Author name is required.", "error");
      return;
    }
    setSubmitting(true);
    try {
      if (editingAuthor) {
        await api.updateAuthor(editingAuthor.authorId, { authorName: authorName.trim() });
        onNotify(`Updated author "${authorName.trim()}".`);
      } else {
        await api.createAuthor({ authorName: authorName.trim() });
        onNotify(`Added author "${authorName.trim()}".`);
      }
      setFormOpen(false);
      await loadAuthors();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (author) => {
    if (!window.confirm(`Delete author "${author.authorName}"?`)) return;
    try {
      await api.deleteAuthor(author.authorId);
      onNotify(`Deleted "${author.authorName}".`);
      await loadAuthors();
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
            placeholder="Search authors..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-navy-800 hover:bg-navy-900 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Author
        </button>
      </div>

      {loading ? (
        <LoadingState label="Loading authors..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAuthors} />
      ) : authors.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No authors found"
          description="Add an author to begin organizing books."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {authors.map((author) => (
            <div
              key={author.authorId}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{author.authorName}</h3>
                      <span className="text-xs font-mono text-slate-400">#{author.authorId}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {author.bookCount} {author.bookCount === 1 ? "title" : "titles"} &middot;{" "}
                      {author.totalAvailableCopies} copies available
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(author)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-navy-700 hover:bg-slate-100"
                      title="Edit author"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(author)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete author"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Books Written
                  </p>
                  {author.books.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No books assigned yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {author.books.map((book) => (
                        <li
                          key={book.bookId}
                          className="flex items-center justify-between gap-3 text-xs bg-slate-50 rounded-lg px-3 py-2 border border-slate-100"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span className="font-medium text-slate-800 truncate">{book.bookName}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-slate-500 tabular-nums">
                              {formatCurrency(book.price)}
                            </span>
                            <StatusBadge variant={book.availableQuantity > 0 ? "emerald" : "rose"}>
                              {book.availableQuantity} qty
                            </StatusBadge>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingAuthor ? "Edit Author" : "Add New Author"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Author Name *</label>
            <input
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="e.g., Martin Fowler"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          <div className="flex justify-end gap-2">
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
              {submitting ? "Saving..." : editingAuthor ? "Save Changes" : "Add Author"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
