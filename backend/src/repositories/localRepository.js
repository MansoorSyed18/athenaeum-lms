import fs from "fs";
import path from "path";
import { env } from "../config/env.js";
import { createInitialSeedData } from "../db/seedData.js";
import { AppError, daysBetween } from "./errors.js";

export class LocalRepository {
  constructor(storePath = env.paths.localStoreFile) {
    this.storePath = storePath;
    this.data = null;
    this.loadOrSeed();
  }

  loadOrSeed() {
    if (this.storePath === ":memory:") {
      this.data = createInitialSeedData();
      return;
    }
    const dir = path.dirname(this.storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(this.storePath)) {
      const raw = fs.readFileSync(this.storePath, "utf8");
      this.data = JSON.parse(raw);
    } else {
      this.data = createInitialSeedData();
      this.persist();
    }
  }

  persist() {
    if (this.storePath === ":memory:") return;
    fs.writeFileSync(this.storePath, JSON.stringify(this.data, null, 2), "utf8");
  }

  resetSeed() {
    this.data = createInitialSeedData();
    this.persist();
  }

  // -------------------- AUTHORS --------------------
  async getAuthors(search = "") {
    const q = search.trim().toLowerCase();
    const authors = this.data.authors
      .filter((a) => !q || a.authorName.toLowerCase().includes(q))
      .map((author) => {
        const books = this.data.books
          .filter((b) => b.authorId === author.authorId)
          .map((b) => ({
            bookId: b.bookId,
            bookName: b.bookName,
            publisher: b.publisher,
            price: b.price,
            availableQuantity: b.availableQuantity,
          }));
        return {
          ...author,
          bookCount: books.length,
          totalAvailableCopies: books.reduce((sum, b) => sum + b.availableQuantity, 0),
          books,
        };
      })
      .sort((a, b) => a.authorName.localeCompare(b.authorName));
    return authors;
  }

  async createAuthor({ authorName }) {
    const name = String(authorName || "").trim();
    if (!name) throw new AppError("Author name is required.", 400);
    const exists = this.data.authors.some(
      (a) => a.authorName.toLowerCase() === name.toLowerCase()
    );
    if (exists) throw new AppError(`Author "${name}" already exists.`, 409);

    const author = {
      authorId: this.data.counters.author++,
      authorName: name,
    };
    this.data.authors.push(author);
    this.persist();
    return { ...author, bookCount: 0, totalAvailableCopies: 0, books: [] };
  }

  async updateAuthor(id, { authorName }) {
    const authorId = Number(id);
    const author = this.data.authors.find((a) => a.authorId === authorId);
    if (!author) throw new AppError("Author not found.", 404);
    const name = String(authorName || "").trim();
    if (!name) throw new AppError("Author name is required.", 400);

    const duplicate = this.data.authors.some(
      (a) => a.authorId !== authorId && a.authorName.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) throw new AppError(`Author "${name}" already exists.`, 409);

    author.authorName = name;
    this.persist();
    return author;
  }

  async deleteAuthor(id) {
    const authorId = Number(id);
    const idx = this.data.authors.findIndex((a) => a.authorId === authorId);
    if (idx === -1) throw new AppError("Author not found.", 404);

    const hasBooks = this.data.books.some((b) => b.authorId === authorId);
    if (hasBooks) {
      throw new AppError(
        "Cannot delete author with existing books. Reassign or delete their books first.",
        409
      );
    }
    this.data.authors.splice(idx, 1);
    this.persist();
    return { deleted: true, authorId };
  }

  // -------------------- BOOKS --------------------
  async getBooks({ search = "", authorId = null, availableOnly = false, sortBy = "bookName", order = "asc" } = {}) {
    const q = search.trim().toLowerCase();
    const authorMap = new Map(this.data.authors.map((a) => [a.authorId, a.authorName]));

    let rows = this.data.books.map((b) => ({
      ...b,
      authorName: authorMap.get(b.authorId) || "Unknown Author",
      activeIssuedCount: this.data.issues.filter(
        (i) => i.bookId === b.bookId && !i.returnDate
      ).length,
    }));

    if (q) {
      rows = rows.filter(
        (b) =>
          b.bookName.toLowerCase().includes(q) ||
          b.authorName.toLowerCase().includes(q) ||
          b.publisher.toLowerCase().includes(q)
      );
    }
    if (authorId) {
      rows = rows.filter((b) => b.authorId === Number(authorId));
    }
    if (availableOnly) {
      rows = rows.filter((b) => b.availableQuantity > 0);
    }

    const dir = order === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      if (sortBy === "price") return (a.price - b.price) * dir;
      if (sortBy === "availableQuantity") return (a.availableQuantity - b.availableQuantity) * dir;
      if (sortBy === "bookId") return (a.bookId - b.bookId) * dir;
      if (sortBy === "authorName") return a.authorName.localeCompare(b.authorName) * dir;
      return a.bookName.localeCompare(b.bookName) * dir;
    });

    return rows;
  }

  async createBook({ bookName, authorId, publisher, price, availableQuantity }) {
    const name = String(bookName || "").trim();
    const pub = String(publisher || "").trim();
    const aId = Number(authorId);
    const parsedPrice = Number(price);
    const parsedQty = Number(availableQuantity);

    if (!name) throw new AppError("Book name is required.", 400);
    if (!pub) throw new AppError("Publisher is required.", 400);
    if (!this.data.authors.some((a) => a.authorId === aId)) {
      throw new AppError("Selected author does not exist.", 400);
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      throw new AppError("Price must be a non-negative number.", 400);
    }
    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      throw new AppError("Available quantity must be a non-negative integer.", 400);
    }

    const book = {
      bookId: this.data.counters.book++,
      bookName: name,
      authorId: aId,
      publisher: pub,
      price: Number(parsedPrice.toFixed(2)),
      availableQuantity: parsedQty,
    };
    this.data.books.push(book);
    this.persist();

    const author = this.data.authors.find((a) => a.authorId === aId);
    return { ...book, authorName: author?.authorName || "", activeIssuedCount: 0 };
  }

  async updateBook(id, { bookName, authorId, publisher, price, availableQuantity }) {
    const bookId = Number(id);
    const book = this.data.books.find((b) => b.bookId === bookId);
    if (!book) throw new AppError("Book not found.", 404);

    if (bookName !== undefined) {
      const name = String(bookName).trim();
      if (!name) throw new AppError("Book name cannot be empty.", 400);
      book.bookName = name;
    }
    if (publisher !== undefined) {
      const pub = String(publisher).trim();
      if (!pub) throw new AppError("Publisher cannot be empty.", 400);
      book.publisher = pub;
    }
    if (authorId !== undefined) {
      const aId = Number(authorId);
      if (!this.data.authors.some((a) => a.authorId === aId)) {
        throw new AppError("Selected author does not exist.", 400);
      }
      book.authorId = aId;
    }
    if (price !== undefined) {
      const parsedPrice = Number(price);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        throw new AppError("Price must be a non-negative number.", 400);
      }
      book.price = Number(parsedPrice.toFixed(2));
    }
    if (availableQuantity !== undefined) {
      const parsedQty = Number(availableQuantity);
      if (!Number.isInteger(parsedQty) || parsedQty < 0) {
        throw new AppError("Available quantity must be a non-negative integer.", 400);
      }
      book.availableQuantity = parsedQty;
    }

    this.persist();
    const author = this.data.authors.find((a) => a.authorId === book.authorId);
    return { ...book, authorName: author?.authorName || "" };
  }

  async deleteBook(id) {
    const bookId = Number(id);
    const idx = this.data.books.findIndex((b) => b.bookId === bookId);
    if (idx === -1) throw new AppError("Book not found.", 404);

    const hasActiveIssue = this.data.issues.some((i) => i.bookId === bookId && !i.returnDate);
    if (hasActiveIssue) {
      throw new AppError("Cannot delete a book that currently has unreturned copies.", 409);
    }
    const hasHistory = this.data.issues.some((i) => i.bookId === bookId);
    if (hasHistory) {
      throw new AppError(
        "Cannot delete book with historical issue records (referential integrity constraint).",
        409
      );
    }

    this.data.books.splice(idx, 1);
    this.persist();
    return { deleted: true, bookId };
  }

  // -------------------- MEMBERS --------------------
  async getMembers(search = "") {
    const q = search.trim().toLowerCase();
    return this.data.members
      .filter(
        (m) =>
          !q ||
          m.memberName.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          m.phone.toLowerCase().includes(q)
      )
      .map((member) => {
        const memberIssues = this.data.issues.filter((i) => i.memberId === member.memberId);
        const pendingIssuesCount = memberIssues.filter((i) => !i.returnDate).length;
        return {
          ...member,
          totalIssuesCount: memberIssues.length,
          pendingIssuesCount,
        };
      })
      .sort((a, b) => a.memberName.localeCompare(b.memberName));
  }

  async createMember({ memberName, phone, email }) {
    const name = String(memberName || "").trim();
    const ph = String(phone || "").trim();
    const em = String(email || "").trim().toLowerCase();

    if (!name) throw new AppError("Member name is required.", 400);
    if (!ph) throw new AppError("Phone number is required.", 400);
    if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      throw new AppError("A valid email address is required.", 400);
    }
    if (this.data.members.some((m) => m.email.toLowerCase() === em)) {
      throw new AppError(`Email "${em}" is already registered.`, 409);
    }
    if (this.data.members.some((m) => m.phone === ph)) {
      throw new AppError(`Phone "${ph}" is already registered.`, 409);
    }

    const member = {
      memberId: this.data.counters.member++,
      memberName: name,
      phone: ph,
      email: em,
    };
    this.data.members.push(member);
    this.persist();
    return { ...member, totalIssuesCount: 0, pendingIssuesCount: 0 };
  }

  async updateMember(id, { memberName, phone, email }) {
    const memberId = Number(id);
    const member = this.data.members.find((m) => m.memberId === memberId);
    if (!member) throw new AppError("Member not found.", 404);

    if (memberName !== undefined) {
      const name = String(memberName).trim();
      if (!name) throw new AppError("Member name cannot be empty.", 400);
      member.memberName = name;
    }
    if (phone !== undefined) {
      const ph = String(phone).trim();
      if (!ph) throw new AppError("Phone cannot be empty.", 400);
      if (this.data.members.some((m) => m.memberId !== memberId && m.phone === ph)) {
        throw new AppError(`Phone "${ph}" is already registered.`, 409);
      }
      member.phone = ph;
    }
    if (email !== undefined) {
      const em = String(email).trim().toLowerCase();
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        throw new AppError("A valid email address is required.", 400);
      }
      if (this.data.members.some((m) => m.memberId !== memberId && m.email.toLowerCase() === em)) {
        throw new AppError(`Email "${em}" is already registered.`, 409);
      }
      member.email = em;
    }

    this.persist();
    return member;
  }

  async deleteMember(id) {
    const memberId = Number(id);
    const idx = this.data.members.findIndex((m) => m.memberId === memberId);
    if (idx === -1) throw new AppError("Member not found.", 404);

    const hasPending = this.data.issues.some((i) => i.memberId === memberId && !i.returnDate);
    if (hasPending) {
      throw new AppError("Cannot delete member with unreturned books.", 409);
    }
    const hasHistory = this.data.issues.some((i) => i.memberId === memberId);
    if (hasHistory) {
      throw new AppError(
        "Cannot delete member with historical issue records (referential integrity constraint).",
        409
      );
    }

    this.data.members.splice(idx, 1);
    this.persist();
    return { deleted: true, memberId };
  }

  // -------------------- ISSUES & RETURNS --------------------
  hydrateIssue(issue) {
    const book = this.data.books.find((b) => b.bookId === issue.bookId);
    const author = book ? this.data.authors.find((a) => a.authorId === book.authorId) : null;
    const member = this.data.members.find((m) => m.memberId === issue.memberId);
    const fine = this.data.fines.find((f) => f.issueId === issue.issueId);
    const daysHeld = daysBetween(issue.issueDate, issue.returnDate || new Date().toISOString());
    const overdueDays = Math.max(0, daysHeld - env.policy.loanPeriodDays);
    const estimatedFine = Number((overdueDays * env.policy.dailyFineAmount).toFixed(2));

    return {
      ...issue,
      bookName: book?.bookName || "Unknown Book",
      authorName: author?.authorName || "Unknown Author",
      publisher: book?.publisher || "",
      availableQuantity: book?.availableQuantity ?? 0,
      memberName: member?.memberName || "Unknown Member",
      memberEmail: member?.email || "",
      memberPhone: member?.phone || "",
      status: issue.returnDate ? "Returned" : overdueDays > 0 ? "Overdue" : "Issued",
      daysHeld,
      overdueDays,
      estimatedFine,
      fineAmount: fine ? fine.fineAmount : 0,
      fineId: fine ? fine.fineId : null,
    };
  }

  async getIssues({ status = "all", memberId = null, search = "" } = {}) {
    const q = search.trim().toLowerCase();
    let rows = this.data.issues.map((i) => this.hydrateIssue(i));

    if (status === "pending") rows = rows.filter((i) => !i.returnDate);
    if (status === "returned") rows = rows.filter((i) => Boolean(i.returnDate));
    if (status === "overdue") rows = rows.filter((i) => !i.returnDate && i.overdueDays > 0);
    if (memberId) rows = rows.filter((i) => i.memberId === Number(memberId));
    if (q) {
      rows = rows.filter(
        (i) =>
          i.bookName.toLowerCase().includes(q) ||
          i.memberName.toLowerCase().includes(q) ||
          i.authorName.toLowerCase().includes(q)
      );
    }

    return rows.sort((a, b) => new Date(b.issueDate) - new Date(a.issueDate));
  }

  async issueBook({ bookId, memberId, issueDate }) {
    const bId = Number(bookId);
    const mId = Number(memberId);

    const book = this.data.books.find((b) => b.bookId === bId);
    if (!book) throw new AppError(`Invalid Book_ID: Book ${bId} not found.`, 404);

    const member = this.data.members.find((m) => m.memberId === mId);
    if (!member) throw new AppError(`Invalid Member_ID: Member ${mId} not found.`, 404);

    if (book.availableQuantity <= 0) {
      throw new AppError(
        `Cannot issue "${book.bookName}": Available quantity is 0.`,
        409
      );
    }

    const duplicateActive = this.data.issues.some(
      (i) => i.bookId === bId && i.memberId === mId && !i.returnDate
    );
    if (duplicateActive) {
      throw new AppError(
        `${member.memberName} already has an active unreturned copy of "${book.bookName}".`,
        409
      );
    }

    const parsedDate = issueDate ? new Date(issueDate) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      throw new AppError("Invalid issue date provided.", 400);
    }

    // Atomic state update (decrement inventory exactly once)
    book.availableQuantity -= 1;
    const issue = {
      issueId: this.data.counters.issue++,
      bookId: bId,
      memberId: mId,
      issueDate: parsedDate.toISOString(),
      returnDate: null,
    };
    this.data.issues.push(issue);
    this.persist();

    return this.hydrateIssue(issue);
  }

  async returnBook(id, { customFineAmount = null } = {}) {
    const issueId = Number(id);
    const issue = this.data.issues.find((i) => i.issueId === issueId);
    if (!issue) throw new AppError(`Issue record ${issueId} not found.`, 404);
    if (issue.returnDate) {
      throw new AppError(`Issue ${issueId} has already been returned.`, 409);
    }

    const book = this.data.books.find((b) => b.bookId === issue.bookId);
    if (!book) throw new AppError("Associated book record missing.", 500);

    const nowIso = new Date().toISOString();
    issue.returnDate = nowIso;
    book.availableQuantity += 1;

    const daysHeld = daysBetween(issue.issueDate, nowIso);
    const overdueDays = Math.max(0, daysHeld - env.policy.loanPeriodDays);
    const autoFine = Number((overdueDays * env.policy.dailyFineAmount).toFixed(2));
    const finalFine =
      customFineAmount !== null && customFineAmount !== undefined && customFineAmount !== ""
        ? Number(customFineAmount)
        : autoFine;

    if (!Number.isFinite(finalFine) || finalFine < 0) {
      throw new AppError("Fine amount must be non-negative.", 400);
    }

    if (finalFine > 0) {
      const existingFine = this.data.fines.find((f) => f.issueId === issueId);
      if (existingFine) {
        existingFine.fineAmount = Number(finalFine.toFixed(2));
      } else {
        this.data.fines.push({
          fineId: this.data.counters.fine++,
          issueId,
          fineAmount: Number(finalFine.toFixed(2)),
        });
      }
    }

    this.persist();
    return this.hydrateIssue(issue);
  }

  // -------------------- FINES --------------------
  async getFines() {
    const fines = this.data.fines
      .map((fine) => {
        const issue = this.data.issues.find((i) => i.issueId === fine.issueId);
        const hydrated = issue ? this.hydrateIssue(issue) : null;
        return {
          ...fine,
          bookId: hydrated?.bookId || null,
          bookName: hydrated?.bookName || "Unknown Book",
          memberId: hydrated?.memberId || null,
          memberName: hydrated?.memberName || "Unknown Member",
          memberEmail: hydrated?.memberEmail || "",
          issueDate: hydrated?.issueDate || null,
          returnDate: hydrated?.returnDate || null,
          status: hydrated?.status || "Unknown",
          daysHeld: hydrated?.daysHeld || 0,
        };
      })
      .sort((a, b) => b.fineId - a.fineId);

    const totalFinesCollected = Number(
      fines.reduce((sum, f) => sum + Number(f.fineAmount || 0), 0).toFixed(2)
    );

    const issuesWithoutFine = this.data.issues
      .filter((i) => !this.data.fines.some((f) => f.issueId === i.issueId))
      .map((i) => this.hydrateIssue(i));

    return {
      fines,
      totalFinesCollected,
      totalFineRecords: fines.length,
      eligibleIssues: issuesWithoutFine,
    };
  }

  async createFine({ issueId, fineAmount }) {
    const iId = Number(issueId);
    const amount = Number(fineAmount);
    const issue = this.data.issues.find((i) => i.issueId === iId);
    if (!issue) throw new AppError(`Invalid Issue_ID: Issue ${iId} does not exist.`, 404);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError("Fine amount must be greater than zero.", 400);
    }

    const existing = this.data.fines.find((f) => f.issueId === iId);
    if (existing) {
      existing.fineAmount = Number(amount.toFixed(2));
      this.persist();
      return existing;
    }

    const fine = {
      fineId: this.data.counters.fine++,
      issueId: iId,
      fineAmount: Number(amount.toFixed(2)),
    };
    this.data.fines.push(fine);
    this.persist();
    return fine;
  }

  // -------------------- DASHBOARD & REPORTS --------------------
  async getDashboard() {
    const books = await this.getBooks();
    const members = await this.getMembers();
    const issues = await this.getIssues();
    const finesData = await this.getFines();

    const totalBooks = books.length;
    const availableCopies = books.reduce((sum, b) => sum + b.availableQuantity, 0);
    const availableTitles = books.filter((b) => b.availableQuantity > 0).length;
    const pendingIssues = issues.filter((i) => !i.returnDate);
    const returnedIssues = issues.filter((i) => Boolean(i.returnDate));

    // Book inventory chart: top titles or grouped by author
    const authorGroups = new Map();
    for (const b of books) {
      const current = authorGroups.get(b.authorName) || {
        author: b.authorName,
        available: 0,
        issued: 0,
      };
      current.available += b.availableQuantity;
      current.issued += b.activeIssuedCount;
      authorGroups.set(b.authorName, current);
    }
    const bookInventoryChart = Array.from(authorGroups.values()).slice(0, 8);

    // Issue & Return Analytics over the last 6 buckets (weeks/days)
    const buckets = [];
    for (let w = 4; w >= 0; w--) {
      const start = Date.now() - (w + 1) * 7 * 24 * 60 * 60 * 1000;
      const end = Date.now() - w * 7 * 24 * 60 * 60 * 1000;
      const label = w === 0 ? "This Week" : `${w}w Ago`;
      const issuedCount = issues.filter((i) => {
        const t = new Date(i.issueDate).getTime();
        return t >= start && t < end;
      }).length;
      const returnedCount = issues.filter((i) => {
        if (!i.returnDate) return false;
        const t = new Date(i.returnDate).getTime();
        return t >= start && t < end;
      }).length;
      buckets.push({ period: label, issued: issuedCount, returned: returnedCount });
    }

    return {
      kpis: {
        totalBooks,
        availableTitles,
        availableBooks: availableCopies,
        issuedBooks: pendingIssues.length,
        totalIssuedAllTime: issues.length,
        totalMembers: members.length,
        pendingReturns: pendingIssues.length,
        returnedCount: returnedIssues.length,
        totalFinesCollected: finesData.totalFinesCollected,
      },
      bookInventoryChart,
      issueReturnAnalytics: buckets,
      recentIssues: issues.slice(0, 5),
      pendingReturns: pendingIssues.slice(0, 6),
    };
  }

  async getReport(type) {
    const books = await this.getBooks();
    const members = await this.getMembers();
    const issues = await this.getIssues();
    const finesData = await this.getFines();

    switch (type) {
      case "issued":
        return {
          title: "Issued Books Report",
          generatedAt: new Date().toISOString(),
          summary: {
            totalIssues: issues.length,
            activeIssues: issues.filter((i) => !i.returnDate).length,
            returnedIssues: issues.filter((i) => Boolean(i.returnDate)).length,
          },
          rows: issues,
        };
      case "pending":
        const pending = issues.filter((i) => !i.returnDate);
        return {
          title: "Pending Returns Report",
          generatedAt: new Date().toISOString(),
          summary: {
            pendingCount: pending.length,
            overdueCount: pending.filter((i) => i.overdueDays > 0).length,
            projectedFines: Number(
              pending.reduce((s, i) => s + i.estimatedFine, 0).toFixed(2)
            ),
          },
          rows: pending,
        };
      case "inventory":
        return {
          title: "Available Inventory Report",
          generatedAt: new Date().toISOString(),
          summary: {
            totalTitles: books.length,
            inStockTitles: books.filter((b) => b.availableQuantity > 0).length,
            outOfStockTitles: books.filter((b) => b.availableQuantity === 0).length,
            totalCopiesAvailable: books.reduce((s, b) => s + b.availableQuantity, 0),
          },
          rows: books,
        };
      case "member-issues":
        const memberRows = members.map((m) => {
          const mIssues = issues.filter((i) => i.memberId === m.memberId);
          const active = mIssues.filter((i) => !i.returnDate);
          const finesSum = mIssues.reduce((s, i) => s + Number(i.fineAmount || 0), 0);
          return {
            memberId: m.memberId,
            memberName: m.memberName,
            email: m.email,
            phone: m.phone,
            totalBorrowed: mIssues.length,
            pendingReturns: active.length,
            returnedCount: mIssues.length - active.length,
            totalFines: Number(finesSum.toFixed(2)),
            activeBooks: active.map((a) => a.bookName).join(", ") || "None",
          };
        });
        return {
          title: "Member-wise Issue Report",
          generatedAt: new Date().toISOString(),
          summary: {
            totalMembers: memberRows.length,
            membersWithPendingBooks: memberRows.filter((m) => m.pendingReturns > 0).length,
          },
          rows: memberRows,
        };
      case "fines":
        return {
          title: "Total Fine Collection Report",
          generatedAt: new Date().toISOString(),
          summary: {
            totalFineRecords: finesData.totalFineRecords,
            totalFinesCollected: finesData.totalFinesCollected,
          },
          rows: finesData.fines,
        };
      default:
        throw new AppError(`Unsupported report type "${type}".`, 400);
    }
  }
}
