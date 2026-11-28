import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { formatCurrency } from "../utils/format";
import { Modal } from "../components/ui/Modal";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { StatusBadge } from "../components/ui/StatusBadge";

export function BooksPage({ onNotify, refreshKey }) {
  const [books, setBooks] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [authorFilter, setAuthorFilter] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState("bookName");
  const [order, setOrder] = useState("asc");

  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [viewingBook, setViewingBook] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    bookName: "",
    authorId: "",
    publisher: "",
    price: "",
    availableQuantity: "1",
  });

  const loadData = useCallback(async () => {
    if (!hasLoaded) setLoading(true);
    setError("");
    try {
      const [booksRes, authorsRes] = await Promise.all([
        api.getBooks({ search, authorId: authorFilter, availableOnly, sortBy, order }),
        api.getAuthors(),
      ]);
      setBooks(booksRes.books || []);
      setAuthors(authorsRes.authors || []);
      setHasLoaded(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, authorFilter, availableOnly, sortBy, order, hasLoaded]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const openCreate = () => {
    setEditingBook(null);
    setForm({
      bookName: "",
      authorId: authors[0]?.authorId ? String(authors[0].authorId) : "",
      publisher: "",
      price: "",
      availableQuantity: "1",
    });
    setFormOpen(true);
  };

  const openEdit = (book) => {
    setEditingBook(book);
    setForm({
      bookName: book.bookName,
      authorId: String(book.authorId),
      publisher: book.publisher,
      price: String(book.price),
      availableQuantity: String(book.availableQuantity),
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.bookName.trim() || !form.publisher.trim() || !form.authorId) {
      onNotify("Please complete all required book fields.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        bookName: form.bookName.trim(),
        authorId: Number(form.authorId),
        publisher: form.publisher.trim(),
        price: Number(form.price),
        availableQuantity: Number(form.availableQuantity),
      };
      if (editingBook) {
        await api.updateBook(editingBook.bookId, payload);
        onNotify(`Updated "${payload.bookName}".`);
      } else {
        await api.createBook(payload);
        onNotify(`Added "${payload.bookName}" to catalog.`);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (book) => {
    if (!window.confirm(`Delete "${book.bookName}"? This cannot be undone.`)) return;
    try {
      await api.deleteBook(book.bookId);
      onNotify(`Deleted "${book.bookName}".`);
      await loadData();
    } catch (err) {
      onNotify(err.message, "error");
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by book title, author, or publisher..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <select
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="">All Authors</option>
            {authors.map((a) => (
              <option key={a.authorId} value={a.authorId}>
                {a.authorName}
              </option>
            ))}
          </select>

          <select
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [s, o] = e.target.value.split(":");
              setSortBy(s);
              setOrder(o);
            }}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="bookName:asc">Sort: Title (A-Z)</option>
            <option value="bookName:desc">Sort: Title (Z-A)</option>
            <option value="price:desc">Sort: Price (High-Low)</option>
            <option value="price:asc">Sort: Price (Low-High)</option>
            <option value="availableQuantity:desc">Sort: Stock (High-Low)</option>
            <option value="availableQuantity:asc">Sort: Stock (Low-High)</option>
          </select>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none px-2">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Available only</span>
          </label>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-navy-800 hover:bg-navy-900 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Book
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingState label="Loading books catalog..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : books.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No books match your filters"
          description="Try clearing your search or add a new book to the catalog."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 text-xs font-semibold text-white bg-navy-800 rounded-lg"
            >
              Add New Book
            </button>
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Book Name</th>
                  <th className="px-5 py-3">Author</th>
                  <th className="px-5 py-3">Publisher</th>
                  <th className="px-5 py-3 text-right">Price</th>
                  <th className="px-5 py-3 text-center">Available Qty</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {books.map((book) => (
                  <tr key={book.bookId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 text-slate-500 font-mono text-xs">#{book.bookId}</td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{book.bookName}</td>
                    <td className="px-5 py-3.5 text-slate-600">{book.authorName}</td>
                    <td className="px-5 py-3.5 text-slate-600">{book.publisher}</td>
                    <td className="px-5 py-3.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatCurrency(book.price)}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <StatusBadge
                        variant={
                          book.availableQuantity === 0
                            ? "rose"
                            : book.availableQuantity <= 2
                            ? "amber"
                            : "emerald"
                        }
                      >
                        {book.availableQuantity === 0
                          ? "Out of Stock (0)"
                          : `${book.availableQuantity} Available`}
                      </StatusBadge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingBook(book)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(book)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-navy-700 hover:bg-slate-100 transition-colors"
                          title="Edit book"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(book)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete book"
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

      {/* Add / Edit Book Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingBook ? "Edit Book Details" : "Add New Book"}
        subtitle="Changes persist directly to the active database"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Book Name *</label>
            <input
              type="text"
              required
              value={form.bookName}
              onChange={(e) => setForm({ ...form, bookName: e.target.value })}
              placeholder="e.g., Clean Code"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Author *</label>
            <select
              required
              value={form.authorId}
              onChange={(e) => setForm({ ...form, authorId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="" disabled>
                Select an author
              </option>
              {authors.map((a) => (
                <option key={a.authorId} value={a.authorId}>
                  {a.authorName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Publisher *</label>
            <input
              type="text"
              required
              value={form.publisher}
              onChange={(e) => setForm({ ...form, publisher: e.target.value })}
              placeholder="e.g., Prentice Hall"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Price ($) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="42.50"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Available Quantity *</label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={form.availableQuantity}
                onChange={(e) => setForm({ ...form, availableQuantity: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-navy-800 hover:bg-navy-900 rounded-lg disabled:opacity-60"
            >
              {submitting ? "Saving..." : editingBook ? "Save Changes" : "Create Book"}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Book Modal */}
      <Modal
        open={Boolean(viewingBook)}
        onClose={() => setViewingBook(null)}
        title={viewingBook?.bookName || "Book Details"}
        subtitle={`Book ID #${viewingBook?.bookId}`}
      >
        {viewingBook && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Author</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingBook.authorName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Publisher</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingBook.publisher}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Price</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{formatCurrency(viewingBook.price)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Available Copies</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingBook.availableQuantity}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Currently Checked Out</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingBook.activeIssuedCount || 0}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
