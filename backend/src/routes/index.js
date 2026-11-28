import express from "express";
import fs from "fs";
import path from "path";
import { env } from "../config/env.js";
import { getSystemStatus, resolveProvider, setActiveProvider } from "../repositories/index.js";

const router = express.Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const getReqRepo = (req, res) => {
  const requested = req.query.db || req.get("x-database-provider") || null;
  const { provider, repo } = resolveProvider(requested);
  res.setHeader("X-Database-Provider", provider);
  return repo;
};

// Health & System Status
router.get("/health", (req, res) => {
  const status = getSystemStatus();
  res.setHeader("X-Database-Provider", status.activeProvider);
  res.json({ ok: status.activeProvider !== "unavailable", service: "library-management-api", ...status });
});

router.get("/system/status", (req, res) => {
  const status = getSystemStatus();
  res.setHeader("X-Database-Provider", status.activeProvider);
  res.json(status);
});

router.post(
  "/system/provider",
  asyncHandler(async (req, res) => {
    const status = setActiveProvider(req.body?.provider);
    res.setHeader("X-Database-Provider", status.activeProvider);
    res.json(status);
  })
);

// Dashboard
router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    const data = await getReqRepo(req, res).getDashboard();
    res.json(data);
  })
);

// Authors
router.get(
  "/authors",
  asyncHandler(async (req, res) => {
    const rows = await getReqRepo(req, res).getAuthors(req.query.search || "");
    res.json({ authors: rows });
  })
);

router.get(
  "/authors/:id",
  asyncHandler(async (req, res) => {
    const rows = await getReqRepo(req, res).getAuthors();
    const author = rows.find((a) => a.authorId === Number(req.params.id));
    if (!author) return res.status(404).json({ error: "Author not found." });
    res.json(author);
  })
);

router.post(
  "/authors",
  asyncHandler(async (req, res) => {
    const created = await getReqRepo(req, res).createAuthor(req.body);
    res.status(201).json(created);
  })
);

router.put(
  "/authors/:id",
  asyncHandler(async (req, res) => {
    const updated = await getReqRepo(req, res).updateAuthor(req.params.id, req.body);
    res.json(updated);
  })
);

router.delete(
  "/authors/:id",
  asyncHandler(async (req, res) => {
    const result = await getReqRepo(req, res).deleteAuthor(req.params.id);
    res.json(result);
  })
);

// Books
router.get(
  "/books",
  asyncHandler(async (req, res) => {
    const rows = await getReqRepo(req, res).getBooks({
      search: req.query.search || "",
      authorId: req.query.authorId ? Number(req.query.authorId) : null,
      availableOnly: req.query.availableOnly === "true",
      sortBy: req.query.sortBy || "bookName",
      order: req.query.order || "asc",
    });
    res.json({ books: rows });
  })
);

router.get(
  "/books/:id",
  asyncHandler(async (req, res) => {
    const rows = await getReqRepo(req, res).getBooks();
    const book = rows.find((b) => b.bookId === Number(req.params.id));
    if (!book) return res.status(404).json({ error: "Book not found." });
    res.json(book);
  })
);

router.post(
  "/books",
  asyncHandler(async (req, res) => {
    const created = await getReqRepo(req, res).createBook(req.body);
    res.status(201).json(created);
  })
);

router.put(
  "/books/:id",
  asyncHandler(async (req, res) => {
    const updated = await getReqRepo(req, res).updateBook(req.params.id, req.body);
    res.json(updated);
  })
);

router.delete(
  "/books/:id",
  asyncHandler(async (req, res) => {
    const result = await getReqRepo(req, res).deleteBook(req.params.id);
    res.json(result);
  })
);

// Members
router.get(
  "/members",
  asyncHandler(async (req, res) => {
    const rows = await getReqRepo(req, res).getMembers(req.query.search || "");
    res.json({ members: rows });
  })
);

router.get(
  "/members/:id",
  asyncHandler(async (req, res) => {
    const rows = await getReqRepo(req, res).getMembers();
    const member = rows.find((m) => m.memberId === Number(req.params.id));
    if (!member) return res.status(404).json({ error: "Member not found." });
    res.json(member);
  })
);

router.post(
  "/members",
  asyncHandler(async (req, res) => {
    const created = await getReqRepo(req, res).createMember(req.body);
    res.status(201).json(created);
  })
);

router.put(
  "/members/:id",
  asyncHandler(async (req, res) => {
    const updated = await getReqRepo(req, res).updateMember(req.params.id, req.body);
    res.json(updated);
  })
);

router.delete(
  "/members/:id",
  asyncHandler(async (req, res) => {
    const result = await getReqRepo(req, res).deleteMember(req.params.id);
    res.json(result);
  })
);

// Book Issues & Returns
router.get(
  "/issues",
  asyncHandler(async (req, res) => {
    const rows = await getReqRepo(req, res).getIssues({
      status: req.query.status || "all",
      memberId: req.query.memberId ? Number(req.query.memberId) : null,
      search: req.query.search || "",
    });
    res.json({ issues: rows });
  })
);

router.post(
  "/issues",
  asyncHandler(async (req, res) => {
    const created = await getReqRepo(req, res).issueBook(req.body);
    res.status(201).json(created);
  })
);

router.post(
  "/issues/:id/return",
  asyncHandler(async (req, res) => {
    const updated = await getReqRepo(req, res).returnBook(req.params.id, req.body || {});
    res.json(updated);
  })
);

// Fines
router.get(
  "/fines",
  asyncHandler(async (req, res) => {
    const data = await getReqRepo(req, res).getFines();
    res.json(data);
  })
);

router.post(
  "/fines",
  asyncHandler(async (req, res) => {
    const created = await getReqRepo(req, res).createFine(req.body);
    res.status(201).json(created);
  })
);

// Reports
router.get(
  "/reports/:type",
  asyncHandler(async (req, res) => {
    const report = await getReqRepo(req, res).getReport(req.params.type);
    res.json(report);
  })
);

// Database Operations Scripts (reads actual files from database/oracle and database/mongodb)
const readScriptSafe = (dir, filename) => {
  const fullPath = path.join(dir, filename);
  if (!fs.existsSync(fullPath)) return `-- File not found: ${filename}`;
  return fs.readFileSync(fullPath, "utf8");
};

router.get("/db-ops/scripts", (req, res) => {
  res.json({
    oracle: {
      schema: readScriptSafe(env.paths.oracleDir, "schema.sql"),
      sampleData: readScriptSafe(env.paths.oracleDir, "sample_data.sql"),
      queries: readScriptSafe(env.paths.oracleDir, "queries.sql"),
      procedures: readScriptSafe(env.paths.oracleDir, "procedures.sql"),
      triggers: readScriptSafe(env.paths.oracleDir, "triggers.sql"),
    },
    mongodb: {
      sampleData: readScriptSafe(env.paths.mongoDir, "sample_data.js"),
      operations: readScriptSafe(env.paths.mongoDir, "operations.js"),
    },
  });
});

// Live execution preview for demonstrating Oracle / MongoDB queries against current dataset
router.post(
  "/db-ops/preview",
  asyncHandler(async (req, res) => {
    const { operation } = req.body || {};
    const repo = getReqRepo(req, res);
    const books = await repo.getBooks();
    const issues = await repo.getIssues();
    const fines = await repo.getFines();
    const authors = await repo.getAuthors();

    switch (operation) {
      case "available_books":
        return res.json({
          label: "Available Books (Available_Quantity > 0)",
          rows: books.filter((b) => b.availableQuantity > 0),
        });
      case "author_group_count":
        return res.json({
          label: "Author-wise Book Aggregation ($group)",
          rows: authors.map((a) => ({
            authorName: a.authorName,
            totalTitles: a.bookCount,
            totalAvailableCopies: a.totalAvailableCopies,
          })),
        });
      case "pending_members":
        return res.json({
          label: "Members With Unreturned Books",
          rows: issues.filter((i) => !i.returnDate),
        });
      case "total_fines":
        return res.json({
          label: "Total Fines Collected",
          rows: [{ totalFineRecords: fines.totalFineRecords, totalFinesCollected: fines.totalFinesCollected }],
        });
      case "sorted_price_top5":
        return res.json({
          label: "Top 5 Books Sorted by Price (DESC)",
          rows: [...books].sort((a, b) => b.price - a.price).slice(0, 5),
        });
      default:
        return res.json({
          label: "All Books Inventory",
          rows: books,
        });
    }
  })
);

export default router;
