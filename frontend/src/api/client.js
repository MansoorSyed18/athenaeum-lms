const rawApiUrl = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const API_BASE = rawApiUrl || "/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : await res.text();

  if (!res.ok) {
    const message = typeof data === "object" && data?.error ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

export const api = {
  getSystemStatus: () => request("/system/status"),
  getDashboard: () => request("/dashboard"),

  // Books
  getBooks: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.authorId) qs.set("authorId", params.authorId);
    if (params.availableOnly) qs.set("availableOnly", "true");
    if (params.sortBy) qs.set("sortBy", params.sortBy);
    if (params.order) qs.set("order", params.order);
    const query = qs.toString();
    return request(`/books${query ? `?${query}` : ""}`);
  },
  createBook: (payload) => request("/books", { method: "POST", body: JSON.stringify(payload) }),
  updateBook: (id, payload) => request(`/books/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteBook: (id) => request(`/books/${id}`, { method: "DELETE" }),

  // Authors
  getAuthors: (search = "") => request(`/authors${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  createAuthor: (payload) => request("/authors", { method: "POST", body: JSON.stringify(payload) }),
  updateAuthor: (id, payload) => request(`/authors/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteAuthor: (id) => request(`/authors/${id}`, { method: "DELETE" }),

  // Members
  getMembers: (search = "") => request(`/members${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  createMember: (payload) => request("/members", { method: "POST", body: JSON.stringify(payload) }),
  updateMember: (id, payload) => request(`/members/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteMember: (id) => request(`/members/${id}`, { method: "DELETE" }),

  // Issues & Returns
  getIssues: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.memberId) qs.set("memberId", params.memberId);
    if (params.search) qs.set("search", params.search);
    const query = qs.toString();
    return request(`/issues${query ? `?${query}` : ""}`);
  },
  issueBook: (payload) => request("/issues", { method: "POST", body: JSON.stringify(payload) }),
  returnBook: (id, payload = {}) =>
    request(`/issues/${id}/return`, { method: "POST", body: JSON.stringify(payload) }),

  // Fines
  getFines: () => request("/fines"),
  createFine: (payload) => request("/fines", { method: "POST", body: JSON.stringify(payload) }),

  // Reports
  getReport: (type) => request(`/reports/${type}`),

  // DB Operations
  getDbScripts: () => request("/db-ops/scripts"),
  runDbPreview: (operation) =>
    request("/db-ops/preview", { method: "POST", body: JSON.stringify({ operation }) }),
};
