import { ObjectId } from "mongodb";
import { env } from "../config/env.js";
import { getMongoDb } from "../db/mongoClient.js";
import { createInitialSeedData } from "../db/seedData.js";
import { AppError, daysBetween } from "./errors.js";

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export class MongoRepository {
  db() {
    const db = getMongoDb();
    if (!db) throw new AppError("MongoDB connection is unavailable.", 503);
    return db;
  }

  async ensureSeeded() {
    const db = this.db();
    const count = await db.collection("books").countDocuments();
    if (count > 0) return;

    const seed = createInitialSeedData();
    const authorIdMap = new Map();
    const authorDocs = seed.authors.map((a) => {
      const _id = new ObjectId();
      authorIdMap.set(a.authorId, _id);
      return { _id, author_id: a.authorId, author_name: a.authorName, created_at: new Date() };
    });
    await db.collection("authors").insertMany(authorDocs);

    const bookIdMap = new Map();
    const authorNameMap = new Map(seed.authors.map((a) => [a.authorId, a.authorName]));
    const bookDocs = seed.books.map((b) => {
      const _id = new ObjectId();
      bookIdMap.set(b.bookId, _id);
      return {
        _id,
        book_id: b.bookId,
        book_name: b.bookName,
        author_id: authorIdMap.get(b.authorId),
        author_num_id: b.authorId,
        author_name: authorNameMap.get(b.authorId),
        publisher: b.publisher,
        price: b.price,
        available_quantity: b.availableQuantity,
        created_at: new Date(),
      };
    });
    await db.collection("books").insertMany(bookDocs);

    const memberIdMap = new Map();
    const memberDocs = seed.members.map((m) => {
      const _id = new ObjectId();
      memberIdMap.set(m.memberId, _id);
      return {
        _id,
        member_id: m.memberId,
        member_name: m.memberName,
        phone: m.phone,
        email: m.email,
      };
    });
    await db.collection("members").insertMany(memberDocs);

    const fineMap = new Map(seed.fines.map((f) => [f.issueId, f]));
    const issueDocs = seed.issues.map((i) => ({
      issue_id: i.issueId,
      book_id: bookIdMap.get(i.bookId),
      book_num_id: i.bookId,
      member_id: memberIdMap.get(i.memberId),
      member_num_id: i.memberId,
      issue_date: new Date(i.issueDate),
      return_date: i.returnDate ? new Date(i.returnDate) : null,
      fine_id: fineMap.get(i.issueId)?.fineId || null,
      fine_amount: fineMap.get(i.issueId)?.fineAmount || 0,
    }));
    await db.collection("book_issues").insertMany(issueDocs);
  }

  async nextSeq(collection, field) {
    const doc = await this.db()
      .collection(collection)
      .find({})
      .sort({ [field]: -1 })
      .limit(1)
      .toArray();
    return (doc[0]?.[field] || 0) + 1;
  }

  async getAuthors(search = "") {
    await this.ensureSeeded();
    const db = this.db();
    const filter = search.trim()
      ? { author_name: { $regex: escapeRegex(search.trim()), $options: "i" } }
      : {};
    const authors = await db.collection("authors").find(filter).sort({ author_name: 1 }).toArray();
    const books = await db.collection("books").find({}).toArray();

    return authors.map((a) => {
      const authorBooks = books
        .filter((b) => String(b.author_id) === String(a._id))
        .map((b) => ({
          bookId: b.book_id,
          bookName: b.book_name,
          publisher: b.publisher,
          price: b.price,
          availableQuantity: b.available_quantity,
        }));
      return {
        authorId: a.author_id,
        authorName: a.author_name,
        bookCount: authorBooks.length,
        totalAvailableCopies: authorBooks.reduce((s, b) => s + b.availableQuantity, 0),
        books: authorBooks,
      };
    });
  }

  async createAuthor({ authorName }) {
    await this.ensureSeeded();
    const name = String(authorName || "").trim();
    if (!name) throw new AppError("Author name is required.", 400);
    const db = this.db();
    const existing = await db
      .collection("authors")
      .findOne({ author_name: { $regex: `^${escapeRegex(name)}$`, $options: "i" } });
    if (existing) throw new AppError(`Author "${name}" already exists.`, 409);

    const authorId = await this.nextSeq("authors", "author_id");
    await db.collection("authors").insertOne({
      author_id: authorId,
      author_name: name,
      created_at: new Date(),
    });
    return { authorId, authorName: name, bookCount: 0, totalAvailableCopies: 0, books: [] };
  }

  async updateAuthor(id, { authorName }) {
    const authorId = Number(id);
    const name = String(authorName || "").trim();
    if (!name) throw new AppError("Author name is required.", 400);
    const db = this.db();
    const res = await db
      .collection("authors")
      .updateOne({ author_id: authorId }, { $set: { author_name: name } });
    if (!res.matchedCount) throw new AppError("Author not found.", 404);
    await db
      .collection("books")
      .updateMany({ author_num_id: authorId }, { $set: { author_name: name } });
    return { authorId, authorName: name };
  }

  async deleteAuthor(id) {
    const authorId = Number(id);
    const db = this.db();
    const author = await db.collection("authors").findOne({ author_id: authorId });
    if (!author) throw new AppError("Author not found.", 404);
    const count = await db.collection("books").countDocuments({ author_id: author._id });
    if (count > 0) throw new AppError("Cannot delete author with existing books.", 409);
    await db.collection("authors").deleteOne({ author_id: authorId });
    return { deleted: true, authorId };
  }

  async getBooks({ search = "", authorId = null, availableOnly = false, sortBy = "bookName", order = "asc" } = {}) {
    await this.ensureSeeded();
    const db = this.db();
    const query = {};
    if (search.trim()) {
      const rx = { $regex: escapeRegex(search.trim()), $options: "i" };
      query.$or = [{ book_name: rx }, { author_name: rx }, { publisher: rx }];
    }
    if (authorId) query.author_num_id = Number(authorId);
    if (availableOnly) query.available_quantity = { $gt: 0 };

    const sortFieldMap = {
      bookName: "book_name",
      authorName: "author_name",
      price: "price",
      availableQuantity: "available_quantity",
      bookId: "book_id",
    };
    const sortDir = order === "desc" ? -1 : 1;
    const books = await db
      .collection("books")
      .find(query)
      .sort({ [sortFieldMap[sortBy] || "book_name"]: sortDir })
      .toArray();
    const activeIssues = await db
      .collection("book_issues")
      .find({ return_date: null })
      .toArray();

    return books.map((b) => ({
      bookId: b.book_id,
      bookName: b.book_name,
      authorId: b.author_num_id,
      authorName: b.author_name,
      publisher: b.publisher,
      price: b.price,
      availableQuantity: b.available_quantity,
      activeIssuedCount: activeIssues.filter((i) => String(i.book_id) === String(b._id)).length,
    }));
  }

  async createBook({ bookName, authorId, publisher, price, availableQuantity }) {
    await this.ensureSeeded();
    const name = String(bookName || "").trim();
    const pub = String(publisher || "").trim();
    const pr = Number(price);
    const qty = Number(availableQuantity);
    if (!name) throw new AppError("Book name is required.", 400);
    if (!pub) throw new AppError("Publisher is required.", 400);
    if (!Number.isFinite(pr) || pr < 0) throw new AppError("Price must be a non-negative number.", 400);
    if (!Number.isInteger(qty) || qty < 0) {
      throw new AppError("Available quantity must be a non-negative integer.", 400);
    }

    const db = this.db();
    const author = await db.collection("authors").findOne({ author_id: Number(authorId) });
    if (!author) throw new AppError("Selected author does not exist.", 400);
    const bookId = await this.nextSeq("books", "book_id");
    const roundedPrice = Number(pr.toFixed(2));
    await db.collection("books").insertOne({
      book_id: bookId,
      book_name: name,
      author_id: author._id,
      author_num_id: author.author_id,
      author_name: author.author_name,
      publisher: pub,
      price: roundedPrice,
      available_quantity: qty,
      created_at: new Date(),
    });
    return {
      bookId,
      bookName: name,
      authorId: author.author_id,
      authorName: author.author_name,
      publisher: pub,
      price: roundedPrice,
      availableQuantity: qty,
      activeIssuedCount: 0,
    };
  }

  async updateBook(id, payload) {
    const bookId = Number(id);
    const db = this.db();
    const updates = {};
    if (payload.bookName !== undefined) {
      const name = String(payload.bookName).trim();
      if (!name) throw new AppError("Book name cannot be empty.", 400);
      updates.book_name = name;
    }
    if (payload.publisher !== undefined) {
      const pub = String(payload.publisher).trim();
      if (!pub) throw new AppError("Publisher cannot be empty.", 400);
      updates.publisher = pub;
    }
    if (payload.price !== undefined) {
      const pr = Number(payload.price);
      if (!Number.isFinite(pr) || pr < 0) throw new AppError("Price must be a non-negative number.", 400);
      updates.price = Number(pr.toFixed(2));
    }
    if (payload.availableQuantity !== undefined) {
      const qty = Number(payload.availableQuantity);
      if (!Number.isInteger(qty) || qty < 0) {
        throw new AppError("Available quantity must be a non-negative integer.", 400);
      }
      updates.available_quantity = qty;
    }
    if (payload.authorId !== undefined) {
      const author = await db.collection("authors").findOne({ author_id: Number(payload.authorId) });
      if (!author) throw new AppError("Selected author does not exist.", 400);
      updates.author_id = author._id;
      updates.author_num_id = author.author_id;
      updates.author_name = author.author_name;
    }
    const res = await db.collection("books").updateOne({ book_id: bookId }, { $set: updates });
    if (!res.matchedCount) throw new AppError("Book not found.", 404);
    const books = await this.getBooks();
    return books.find((b) => b.bookId === bookId);
  }

  async deleteBook(id) {
    const bookId = Number(id);
    const db = this.db();
    const book = await db.collection("books").findOne({ book_id: bookId });
    if (!book) throw new AppError("Book not found.", 404);
    const issueCount = await db.collection("book_issues").countDocuments({ book_id: book._id });
    if (issueCount > 0) throw new AppError("Cannot delete book with issue records.", 409);
    await db.collection("books").deleteOne({ book_id: bookId });
    return { deleted: true, bookId };
  }

  async getMembers(search = "") {
    await this.ensureSeeded();
    const db = this.db();
    const query = search.trim()
      ? {
          $or: [
            { member_name: { $regex: escapeRegex(search.trim()), $options: "i" } },
            { email: { $regex: escapeRegex(search.trim()), $options: "i" } },
            { phone: { $regex: escapeRegex(search.trim()), $options: "i" } },
          ],
        }
      : {};
    const members = await db.collection("members").find(query).sort({ member_name: 1 }).toArray();
    const issues = await db.collection("book_issues").find({}).toArray();

    return members.map((m) => {
      const mIssues = issues.filter((i) => String(i.member_id) === String(m._id));
      return {
        memberId: m.member_id,
        memberName: m.member_name,
        phone: m.phone,
        email: m.email,
        totalIssuesCount: mIssues.length,
        pendingIssuesCount: mIssues.filter((i) => !i.return_date).length,
      };
    });
  }

  async createMember({ memberName, phone, email }) {
    await this.ensureSeeded();
    const name = String(memberName || "").trim();
    const ph = String(phone || "").trim();
    const em = String(email || "").trim().toLowerCase();
    if (!name) throw new AppError("Member name is required.", 400);
    if (!ph) throw new AppError("Phone number is required.", 400);
    if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      throw new AppError("A valid email address is required.", 400);
    }

    const db = this.db();
    const existing = await db.collection("members").findOne({ $or: [{ email: em }, { phone: ph }] });
    if (existing) throw new AppError("Email or phone is already registered.", 409);

    const memberId = await this.nextSeq("members", "member_id");
    await db.collection("members").insertOne({
      member_id: memberId,
      member_name: name,
      phone: ph,
      email: em,
    });
    return { memberId, memberName: name, phone: ph, email: em, totalIssuesCount: 0, pendingIssuesCount: 0 };
  }

  async updateMember(id, payload) {
    const memberId = Number(id);
    const db = this.db();
    const updates = {};
    if (payload.memberName !== undefined) {
      const name = String(payload.memberName).trim();
      if (!name) throw new AppError("Member name cannot be empty.", 400);
      updates.member_name = name;
    }
    if (payload.phone !== undefined) {
      const ph = String(payload.phone).trim();
      if (!ph) throw new AppError("Phone cannot be empty.", 400);
      const dupPhone = await db.collection("members").findOne({ member_id: { $ne: memberId }, phone: ph });
      if (dupPhone) throw new AppError(`Phone "${ph}" is already registered.`, 409);
      updates.phone = ph;
    }
    if (payload.email !== undefined) {
      const em = String(payload.email).trim().toLowerCase();
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        throw new AppError("A valid email address is required.", 400);
      }
      const dupEmail = await db.collection("members").findOne({ member_id: { $ne: memberId }, email: em });
      if (dupEmail) throw new AppError(`Email "${em}" is already registered.`, 409);
      updates.email = em;
    }
    const res = await db.collection("members").updateOne({ member_id: memberId }, { $set: updates });
    if (!res.matchedCount) throw new AppError("Member not found.", 404);
    const members = await this.getMembers();
    return members.find((m) => m.memberId === memberId);
  }

  async deleteMember(id) {
    const memberId = Number(id);
    const db = this.db();
    const member = await db.collection("members").findOne({ member_id: memberId });
    if (!member) throw new AppError("Member not found.", 404);
    const issueCount = await db.collection("book_issues").countDocuments({ member_id: member._id });
    if (issueCount > 0) throw new AppError("Cannot delete member with issue records.", 409);
    await db.collection("members").deleteOne({ member_id: memberId });
    return { deleted: true, memberId };
  }

  async getIssues({ status = "all", memberId = null, search = "" } = {}) {
    await this.ensureSeeded();
    const db = this.db();
    const [issues, books, members] = await Promise.all([
      db.collection("book_issues").find({}).sort({ issue_date: -1 }).toArray(),
      db.collection("books").find({}).toArray(),
      db.collection("members").find({}).toArray(),
    ]);
    const bookMap = new Map(books.map((b) => [String(b._id), b]));
    const memberMap = new Map(members.map((m) => [String(m._id), m]));

    let rows = issues.map((i) => {
      const b = bookMap.get(String(i.book_id));
      const m = memberMap.get(String(i.member_id));
      const issueIso = new Date(i.issue_date).toISOString();
      const returnIso = i.return_date ? new Date(i.return_date).toISOString() : null;
      const daysHeld = daysBetween(issueIso, returnIso || new Date().toISOString());
      const overdueDays = Math.max(0, daysHeld - env.policy.loanPeriodDays);
      return {
        issueId: i.issue_id,
        bookId: b?.book_id || i.book_num_id,
        bookName: b?.book_name || "Unknown Book",
        authorName: b?.author_name || "Unknown Author",
        publisher: b?.publisher || "",
        availableQuantity: b?.available_quantity ?? 0,
        memberId: m?.member_id || i.member_num_id,
        memberName: m?.member_name || "Unknown Member",
        memberEmail: m?.email || "",
        memberPhone: m?.phone || "",
        issueDate: issueIso,
        returnDate: returnIso,
        status: returnIso ? "Returned" : overdueDays > 0 ? "Overdue" : "Issued",
        daysHeld,
        overdueDays,
        estimatedFine: Number((overdueDays * env.policy.dailyFineAmount).toFixed(2)),
        fineAmount: Number(i.fine_amount || 0),
        fineId: i.fine_amount > 0 ? i.fine_id || i.issue_id : null,
      };
    });

    if (status === "pending") rows = rows.filter((r) => !r.returnDate);
    if (status === "returned") rows = rows.filter((r) => Boolean(r.returnDate));
    if (status === "overdue") rows = rows.filter((r) => !r.returnDate && r.overdueDays > 0);
    if (memberId) rows = rows.filter((r) => r.memberId === Number(memberId));
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.bookName.toLowerCase().includes(q) ||
          r.memberName.toLowerCase().includes(q) ||
          r.authorName.toLowerCase().includes(q)
      );
    }
    return rows;
  }

  async issueBook({ bookId, memberId, issueDate }) {
    await this.ensureSeeded();
    const db = this.db();
    const book = await db.collection("books").findOne({ book_id: Number(bookId) });
    if (!book) throw new AppError(`Invalid Book_ID: Book ${bookId} not found.`, 404);
    const member = await db.collection("members").findOne({ member_id: Number(memberId) });
    if (!member) throw new AppError(`Invalid Member_ID: Member ${memberId} not found.`, 404);

    const activeDup = await db.collection("book_issues").findOne({
      book_id: book._id,
      member_id: member._id,
      return_date: null,
    });
    if (activeDup) {
      throw new AppError(`${member.member_name} already has an unreturned copy of "${book.book_name}".`, 409);
    }

    const parsedDate = issueDate ? new Date(issueDate) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      throw new AppError("Invalid issue date provided.", 400);
    }

    // Atomic conditional decrement prevents issuing when available_quantity == 0
    const updated = await db.collection("books").findOneAndUpdate(
      { _id: book._id, available_quantity: { $gt: 0 } },
      { $inc: { available_quantity: -1 } },
      { returnDocument: "after" }
    );
    if (!updated) {
      throw new AppError(`Cannot issue "${book.book_name}": Available quantity is 0.`, 409);
    }

    const issueId = await this.nextSeq("book_issues", "issue_id");
    await db.collection("book_issues").insertOne({
      issue_id: issueId,
      book_id: book._id,
      book_num_id: book.book_id,
      member_id: member._id,
      member_num_id: member.member_id,
      issue_date: parsedDate,
      return_date: null,
      fine_amount: 0,
    });
    const issues = await this.getIssues();
    return issues.find((i) => i.issueId === issueId);
  }

  async returnBook(id, { customFineAmount = null } = {}) {
    const db = this.db();
    const issueId = Number(id);
    const issue = await db.collection("book_issues").findOne({ issue_id: issueId });
    if (!issue) throw new AppError(`Issue ${issueId} not found.`, 404);
    if (issue.return_date) throw new AppError(`Issue ${issueId} has already been returned.`, 409);

    const now = new Date();
    const daysHeld = daysBetween(new Date(issue.issue_date).toISOString(), now.toISOString());
    const overdueDays = Math.max(0, daysHeld - env.policy.loanPeriodDays);
    const autoFine = Number((overdueDays * env.policy.dailyFineAmount).toFixed(2));
    const fineAmount =
      customFineAmount !== null && customFineAmount !== undefined && customFineAmount !== ""
        ? Number(customFineAmount)
        : autoFine;

    if (!Number.isFinite(fineAmount) || fineAmount < 0) {
      throw new AppError("Fine amount must be non-negative.", 400);
    }
    const roundedFine = Number(fineAmount.toFixed(2));

    await db.collection("book_issues").updateOne(
      { issue_id: issueId },
      { $set: { return_date: now, fine_amount: roundedFine, fine_id: roundedFine > 0 ? issueId : null } }
    );
    await db.collection("books").updateOne({ _id: issue.book_id }, { $inc: { available_quantity: 1 } });

    const issues = await this.getIssues();
    return issues.find((i) => i.issueId === issueId);
  }

  async getFines() {
    const issues = await this.getIssues();
    const fines = issues
      .filter((i) => i.fineAmount > 0)
      .map((i) => ({
        fineId: i.fineId || i.issueId,
        issueId: i.issueId,
        fineAmount: i.fineAmount,
        bookId: i.bookId,
        bookName: i.bookName,
        memberId: i.memberId,
        memberName: i.memberName,
        memberEmail: i.memberEmail,
        issueDate: i.issueDate,
        returnDate: i.returnDate,
        status: i.status,
      }));
    return {
      fines,
      totalFinesCollected: Number(fines.reduce((s, f) => s + f.fineAmount, 0).toFixed(2)),
      totalFineRecords: fines.length,
      eligibleIssues: issues.filter((i) => i.fineAmount === 0),
    };
  }

  async createFine({ issueId, fineAmount }) {
    const db = this.db();
    const iId = Number(issueId);
    const amount = Number(fineAmount);
    if (!Number.isFinite(amount) || amount <= 0) throw new AppError("Fine amount must be > 0.", 400);
    const res = await db
      .collection("book_issues")
      .updateOne({ issue_id: iId }, { $set: { fine_amount: Number(amount.toFixed(2)), fine_id: iId } });
    if (!res.matchedCount) throw new AppError(`Issue ${iId} not found.`, 404);
    return { fineId: iId, issueId: iId, fineAmount: Number(amount.toFixed(2)) };
  }

  async getDashboard() {
    const books = await this.getBooks();
    const members = await this.getMembers();
    const issues = await this.getIssues();
    const finesData = await this.getFines();
    const pendingIssues = issues.filter((i) => !i.returnDate);

    // Real MongoDB aggregation pipeline for author-wise inventory stats
    const agg = await this.db()
      .collection("books")
      .aggregate([
        {
          $group: {
            _id: "$author_name",
            available: { $sum: "$available_quantity" },
            titles: { $sum: 1 },
          },
        },
        { $sort: { available: -1 } },
        { $limit: 8 },
      ])
      .toArray();

    const bookInventoryChart = agg.map((row) => ({
      author: row._id,
      available: row.available,
      issued: books
        .filter((b) => b.authorName === row._id)
        .reduce((s, b) => s + b.activeIssuedCount, 0),
    }));

    const buckets = [];
    for (let w = 4; w >= 0; w--) {
      const start = Date.now() - (w + 1) * 7 * 24 * 60 * 60 * 1000;
      const end = Date.now() - w * 7 * 24 * 60 * 60 * 1000;
      buckets.push({
        period: w === 0 ? "This Week" : `${w}w Ago`,
        issued: issues.filter((i) => {
          const t = new Date(i.issueDate).getTime();
          return t >= start && t < end;
        }).length,
        returned: issues.filter((i) => {
          if (!i.returnDate) return false;
          const t = new Date(i.returnDate).getTime();
          return t >= start && t < end;
        }).length,
      });
    }

    return {
      kpis: {
        totalBooks: books.length,
        availableTitles: books.filter((b) => b.availableQuantity > 0).length,
        availableBooks: books.reduce((s, b) => s + b.availableQuantity, 0),
        issuedBooks: pendingIssues.length,
        totalIssuedAllTime: issues.length,
        totalMembers: members.length,
        pendingReturns: pendingIssues.length,
        returnedCount: issues.length - pendingIssues.length,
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

    if (type === "issued") {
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
    }
    if (type === "pending") {
      const pending = issues.filter((i) => !i.returnDate);
      return {
        title: "Pending Returns Report",
        generatedAt: new Date().toISOString(),
        summary: {
          pendingCount: pending.length,
          overdueCount: pending.filter((i) => i.overdueDays > 0).length,
          projectedFines: Number(pending.reduce((s, i) => s + i.estimatedFine, 0).toFixed(2)),
        },
        rows: pending,
      };
    }
    if (type === "inventory") {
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
    }
    if (type === "member-issues") {
      const rows = members.map((m) => {
        const mIssues = issues.filter((i) => i.memberId === m.memberId);
        const active = mIssues.filter((i) => !i.returnDate);
        return {
          memberId: m.memberId,
          memberName: m.memberName,
          email: m.email,
          phone: m.phone,
          totalBorrowed: mIssues.length,
          pendingReturns: active.length,
          returnedCount: mIssues.length - active.length,
          totalFines: Number(mIssues.reduce((s, i) => s + i.fineAmount, 0).toFixed(2)),
          activeBooks: active.map((a) => a.bookName).join(", ") || "None",
        };
      });
      return {
        title: "Member-wise Issue Report",
        generatedAt: new Date().toISOString(),
        summary: {
          totalMembers: rows.length,
          membersWithPendingBooks: rows.filter((r) => r.pendingReturns > 0).length,
        },
        rows,
      };
    }
    if (type === "fines") {
      return {
        title: "Total Fine Collection Report",
        generatedAt: new Date().toISOString(),
        summary: {
          totalFineRecords: finesData.totalFineRecords,
          totalFinesCollected: finesData.totalFinesCollected,
        },
        rows: finesData.fines,
      };
    }
    throw new AppError(`Unsupported report type "${type}".`, 400);
  }
}
