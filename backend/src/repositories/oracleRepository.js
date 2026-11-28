import oracledb from "oracledb";
import { env } from "../config/env.js";
import { getOraclePool } from "../db/oracleClient.js";
import { AppError, daysBetween } from "./errors.js";

export class OracleRepository {
  async withConnection(fn) {
    const pool = getOraclePool();
    if (!pool) throw new AppError("Oracle Database connection pool is unavailable.", 503);
    const conn = await pool.getConnection();
    try {
      return await fn(conn);
    } finally {
      await conn.close().catch(() => {});
    }
  }

  async getAuthors(search = "") {
    return this.withConnection(async (conn) => {
      const q = search.trim().toLowerCase();
      const authorSql = q
        ? `SELECT Author_ID, Author_Name FROM AUTHOR WHERE LOWER(Author_Name) LIKE :q ORDER BY Author_Name`
        : `SELECT Author_ID, Author_Name FROM AUTHOR ORDER BY Author_Name`;
      const authorsRes = await conn.execute(authorSql, q ? { q: `%${q}%` } : {});
      const booksRes = await conn.execute(
        `SELECT Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity FROM BOOK ORDER BY Book_Name`
      );

      return authorsRes.rows.map((a) => {
        const books = booksRes.rows
          .filter((b) => b.AUTHOR_ID === a.AUTHOR_ID)
          .map((b) => ({
            bookId: b.BOOK_ID,
            bookName: b.BOOK_NAME,
            publisher: b.PUBLISHER,
            price: Number(b.PRICE),
            availableQuantity: Number(b.AVAILABLE_QUANTITY),
          }));
        return {
          authorId: a.AUTHOR_ID,
          authorName: a.AUTHOR_NAME,
          bookCount: books.length,
          totalAvailableCopies: books.reduce((s, b) => s + b.availableQuantity, 0),
          books,
        };
      });
    });
  }

  async createAuthor({ authorName }) {
    const name = String(authorName || "").trim();
    if (!name) throw new AppError("Author name is required.", 400);
    return this.withConnection(async (conn) => {
      try {
        const res = await conn.execute(
          `INSERT INTO AUTHOR (Author_Name) VALUES (:name) RETURNING Author_ID INTO :id`,
          { name, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
          { autoCommit: true }
        );
        return {
          authorId: res.outBinds.id[0],
          authorName: name,
          bookCount: 0,
          totalAvailableCopies: 0,
          books: [],
        };
      } catch (err) {
        if (err.errorNum === 1) throw new AppError(`Author "${name}" already exists.`, 409);
        throw err;
      }
    });
  }

  async updateAuthor(id, { authorName }) {
    const authorId = Number(id);
    const name = String(authorName || "").trim();
    if (!name) throw new AppError("Author name is required.", 400);
    return this.withConnection(async (conn) => {
      const res = await conn.execute(
        `UPDATE AUTHOR SET Author_Name = :name WHERE Author_ID = :id`,
        { name, id: authorId },
        { autoCommit: true }
      );
      if (res.rowsAffected === 0) throw new AppError("Author not found.", 404);
      return { authorId, authorName: name };
    });
  }

  async deleteAuthor(id) {
    const authorId = Number(id);
    return this.withConnection(async (conn) => {
      try {
        const res = await conn.execute(
          `DELETE FROM AUTHOR WHERE Author_ID = :id`,
          { id: authorId },
          { autoCommit: true }
        );
        if (res.rowsAffected === 0) throw new AppError("Author not found.", 404);
        return { deleted: true, authorId };
      } catch (err) {
        if (err.errorNum === 2292) {
          throw new AppError("Cannot delete author with existing books.", 409);
        }
        throw err;
      }
    });
  }

  async getBooks({ search = "", authorId = null, availableOnly = false, sortBy = "bookName", order = "asc" } = {}) {
    return this.withConnection(async (conn) => {
      const binds = {};
      const clauses = [];
      if (search.trim()) {
        binds.q = `%${search.trim().toLowerCase()}%`;
        clauses.push(`(LOWER(b.Book_Name) LIKE :q OR LOWER(a.Author_Name) LIKE :q OR LOWER(b.Publisher) LIKE :q)`);
      }
      if (authorId) {
        binds.authorId = Number(authorId);
        clauses.push(`b.Author_ID = :authorId`);
      }
      if (availableOnly) {
        clauses.push(`b.Available_Quantity > 0`);
      }
      const whereClause = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const sortCols = {
        bookName: "b.Book_Name",
        authorName: "a.Author_Name",
        price: "b.Price",
        availableQuantity: "b.Available_Quantity",
        bookId: "b.Book_ID",
      };
      const sortCol = sortCols[sortBy] || "b.Book_Name";
      const sortDir = order === "desc" ? "DESC" : "ASC";

      const sql = `
        SELECT
          b.Book_ID, b.Book_Name, b.Author_ID, a.Author_Name,
          b.Publisher, b.Price, b.Available_Quantity,
          (SELECT COUNT(*) FROM BOOK_ISSUE bi WHERE bi.Book_ID = b.Book_ID AND bi.Return_Date IS NULL) AS Active_Issued
        FROM BOOK b
        JOIN AUTHOR a ON b.Author_ID = a.Author_ID
        ${whereClause}
        ORDER BY ${sortCol} ${sortDir}
      `;
      const res = await conn.execute(sql, binds);
      return res.rows.map((r) => ({
        bookId: r.BOOK_ID,
        bookName: r.BOOK_NAME,
        authorId: r.AUTHOR_ID,
        authorName: r.AUTHOR_NAME,
        publisher: r.PUBLISHER,
        price: Number(r.PRICE),
        availableQuantity: Number(r.AVAILABLE_QUANTITY),
        activeIssuedCount: Number(r.ACTIVE_ISSUED || 0),
      }));
    });
  }

  async createBook({ bookName, authorId, publisher, price, availableQuantity }) {
    const name = String(bookName || "").trim();
    const pub = String(publisher || "").trim();
    const aId = Number(authorId);
    const pr = Number(price);
    const qty = Number(availableQuantity);
    if (!name || !pub) throw new AppError("Book name and publisher are required.", 400);
    if (!Number.isFinite(pr) || pr < 0) throw new AppError("Price must be >= 0.", 400);
    if (!Number.isInteger(qty) || qty < 0) throw new AppError("Quantity must be integer >= 0.", 400);

    return this.withConnection(async (conn) => {
      try {
        const res = await conn.execute(
          `INSERT INTO BOOK (Book_Name, Author_ID, Publisher, Price, Available_Quantity)
           VALUES (:name, :aId, :pub, :pr, :qty)
           RETURNING Book_ID INTO :id`,
          { name, aId, pub, pr, qty, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
          { autoCommit: true }
        );
        const books = await this.getBooks();
        return books.find((b) => b.bookId === res.outBinds.id[0]);
      } catch (err) {
        if (err.errorNum === 2291) throw new AppError("Selected author does not exist.", 400);
        throw err;
      }
    });
  }

  async updateBook(id, payload) {
    const bookId = Number(id);
    return this.withConnection(async (conn) => {
      const existing = await conn.execute(`SELECT * FROM BOOK WHERE Book_ID = :id`, { id: bookId });
      if (!existing.rows.length) throw new AppError("Book not found.", 404);
      const row = existing.rows[0];

      const name = payload.bookName !== undefined ? String(payload.bookName).trim() : row.BOOK_NAME;
      const aId = payload.authorId !== undefined ? Number(payload.authorId) : row.AUTHOR_ID;
      const pub = payload.publisher !== undefined ? String(payload.publisher).trim() : row.PUBLISHER;
      const pr = payload.price !== undefined ? Number(payload.price) : Number(row.PRICE);
      const qty =
        payload.availableQuantity !== undefined
          ? Number(payload.availableQuantity)
          : Number(row.AVAILABLE_QUANTITY);

      if (!name || !pub) throw new AppError("Book name and publisher cannot be empty.", 400);
      if (!Number.isFinite(pr) || pr < 0) throw new AppError("Price must be a non-negative number.", 400);
      if (!Number.isInteger(qty) || qty < 0) {
        throw new AppError("Available quantity must be a non-negative integer.", 400);
      }

      try {
        await conn.execute(
          `UPDATE BOOK
           SET Book_Name = :name, Author_ID = :aId, Publisher = :pub, Price = :pr, Available_Quantity = :qty
           WHERE Book_ID = :id`,
          { id: bookId, name, aId, pub, pr: Number(pr.toFixed(2)), qty },
          { autoCommit: true }
        );
      } catch (err) {
        if (err.errorNum === 2291) throw new AppError("Selected author does not exist.", 400);
        throw err;
      }
      const books = await this.getBooks();
      return books.find((b) => b.bookId === bookId);
    });
  }

  async deleteBook(id) {
    const bookId = Number(id);
    return this.withConnection(async (conn) => {
      try {
        const res = await conn.execute(`DELETE FROM BOOK WHERE Book_ID = :id`, { id: bookId }, { autoCommit: true });
        if (res.rowsAffected === 0) throw new AppError("Book not found.", 404);
        return { deleted: true, bookId };
      } catch (err) {
        if (err.errorNum === 2292) throw new AppError("Cannot delete book with issue records.", 409);
        throw err;
      }
    });
  }

  async getMembers(search = "") {
    return this.withConnection(async (conn) => {
      const q = search.trim().toLowerCase();
      const sql = `
        SELECT
          m.Member_ID, m.Member_Name, m.Phone, m.Email,
          (SELECT COUNT(*) FROM BOOK_ISSUE bi WHERE bi.Member_ID = m.Member_ID) AS Total_Issues,
          (SELECT COUNT(*) FROM BOOK_ISSUE bi WHERE bi.Member_ID = m.Member_ID AND bi.Return_Date IS NULL) AS Pending_Issues
        FROM MEMBER m
        ${q ? "WHERE LOWER(m.Member_Name) LIKE :q OR LOWER(m.Email) LIKE :q OR LOWER(m.Phone) LIKE :q" : ""}
        ORDER BY m.Member_Name
      `;
      const res = await conn.execute(sql, q ? { q: `%${q}%` } : {});
      return res.rows.map((r) => ({
        memberId: r.MEMBER_ID,
        memberName: r.MEMBER_NAME,
        phone: r.PHONE,
        email: r.EMAIL,
        totalIssuesCount: Number(r.TOTAL_ISSUES || 0),
        pendingIssuesCount: Number(r.PENDING_ISSUES || 0),
      }));
    });
  }

  async createMember({ memberName, phone, email }) {
    const name = String(memberName || "").trim();
    const ph = String(phone || "").trim();
    const em = String(email || "").trim().toLowerCase();
    if (!name || !ph) throw new AppError("Name and phone are required.", 400);
    if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      throw new AppError("A valid email address is required.", 400);
    }
    return this.withConnection(async (conn) => {
      try {
        const res = await conn.execute(
          `INSERT INTO MEMBER (Member_Name, Phone, Email) VALUES (:name, :ph, :em) RETURNING Member_ID INTO :id`,
          { name, ph, em, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
          { autoCommit: true }
        );
        return { memberId: res.outBinds.id[0], memberName: name, phone: ph, email: em, totalIssuesCount: 0, pendingIssuesCount: 0 };
      } catch (err) {
        if (err.errorNum === 1) throw new AppError("Email or phone already registered.", 409);
        throw err;
      }
    });
  }

  async updateMember(id, payload) {
    const memberId = Number(id);
    return this.withConnection(async (conn) => {
      const existing = await conn.execute(`SELECT * FROM MEMBER WHERE Member_ID = :id`, { id: memberId });
      if (!existing.rows.length) throw new AppError("Member not found.", 404);
      const row = existing.rows[0];
      const name = payload.memberName !== undefined ? String(payload.memberName).trim() : row.MEMBER_NAME;
      const ph = payload.phone !== undefined ? String(payload.phone).trim() : row.PHONE;
      const em = payload.email !== undefined ? String(payload.email).trim().toLowerCase() : row.EMAIL;

      if (!name || !ph) throw new AppError("Member name and phone cannot be empty.", 400);
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        throw new AppError("A valid email address is required.", 400);
      }

      try {
        await conn.execute(
          `UPDATE MEMBER SET Member_Name = :name, Phone = :ph, Email = :em WHERE Member_ID = :id`,
          { id: memberId, name, ph, em },
          { autoCommit: true }
        );
        const members = await this.getMembers();
        return members.find((m) => m.memberId === memberId);
      } catch (err) {
        if (err.errorNum === 1) throw new AppError("Email or phone already registered.", 409);
        throw err;
      }
    });
  }

  async deleteMember(id) {
    const memberId = Number(id);
    return this.withConnection(async (conn) => {
      try {
        const res = await conn.execute(`DELETE FROM MEMBER WHERE Member_ID = :id`, { id: memberId }, { autoCommit: true });
        if (res.rowsAffected === 0) throw new AppError("Member not found.", 404);
        return { deleted: true, memberId };
      } catch (err) {
        if (err.errorNum === 2292) throw new AppError("Cannot delete member with issue records.", 409);
        throw err;
      }
    });
  }

  async getIssues({ status = "all", memberId = null, search = "" } = {}) {
    return this.withConnection(async (conn) => {
      const binds = {};
      const clauses = [];
      if (status === "pending") clauses.push("Return_Date IS NULL");
      if (status === "returned") clauses.push("Return_Date IS NOT NULL");
      if (memberId) {
        binds.memberId = Number(memberId);
        clauses.push("Member_ID = :memberId");
      }
      if (search.trim()) {
        binds.q = `%${search.trim().toLowerCase()}%`;
        clauses.push("(LOWER(Book_Name) LIKE :q OR LOWER(Member_Name) LIKE :q OR LOWER(Author_Name) LIKE :q)");
      }
      const whereClause = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const res = await conn.execute(
        `SELECT v.*, f.Fine_ID FROM VW_BOOK_ISSUE_DETAILS v LEFT JOIN FINE f ON v.Issue_ID = f.Issue_ID ${whereClause} ORDER BY v.Issue_Date DESC`,
        binds
      );
      let rows = res.rows.map((r) => {
        const issueIso = new Date(r.ISSUE_DATE).toISOString();
        const returnIso = r.RETURN_DATE ? new Date(r.RETURN_DATE).toISOString() : null;
        const daysHeld = daysBetween(issueIso, returnIso || new Date().toISOString());
        const overdueDays = Math.max(0, daysHeld - env.policy.loanPeriodDays);
        return {
          issueId: r.ISSUE_ID,
          bookId: r.BOOK_ID,
          bookName: r.BOOK_NAME,
          authorName: r.AUTHOR_NAME,
          publisher: r.PUBLISHER,
          availableQuantity: Number(r.AVAILABLE_QUANTITY),
          memberId: r.MEMBER_ID,
          memberName: r.MEMBER_NAME,
          memberPhone: r.PHONE,
          memberEmail: r.EMAIL,
          issueDate: issueIso,
          returnDate: returnIso,
          status: returnIso ? "Returned" : overdueDays > 0 ? "Overdue" : "Issued",
          daysHeld,
          overdueDays,
          estimatedFine: Number((overdueDays * env.policy.dailyFineAmount).toFixed(2)),
          fineAmount: Number(r.FINE_AMOUNT || 0),
          fineId: r.FINE_ID || null,
        };
      });
      if (status === "overdue") rows = rows.filter((r) => !r.returnDate && r.overdueDays > 0);
      return rows;
    });
  }

  async issueBook({ bookId, memberId }) {
    return this.withConnection(async (conn) => {
      try {
        const res = await conn.execute(
          `BEGIN ISSUE_BOOK(:p_book_id, :p_member_id, :p_issue_id); END;`,
          {
            p_book_id: Number(bookId),
            p_member_id: Number(memberId),
            p_issue_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        const issues = await this.getIssues();
        return issues.find((i) => i.issueId === res.outBinds.p_issue_id);
      } catch (err) {
        if (err.errorNum >= 20001 && err.errorNum <= 20010) {
          throw new AppError(err.message.split("\n")[0], 409);
        }
        throw err;
      }
    });
  }

  async returnBook(id, { customFineAmount = null } = {}) {
    const issueId = Number(id);
    const hasCustom =
      customFineAmount !== null && customFineAmount !== undefined && customFineAmount !== "";
    const parsedCustom = hasCustom ? Number(customFineAmount) : null;
    if (hasCustom && (!Number.isFinite(parsedCustom) || parsedCustom < 0)) {
      throw new AppError("Fine amount must be non-negative.", 400);
    }

    return this.withConnection(async (conn) => {
      try {
        await conn.execute(
          `BEGIN RETURN_BOOK(:p_issue_id, :p_loan_days, :p_daily_fine, :p_fine_assessed); END;`,
          {
            p_issue_id: issueId,
            p_loan_days: env.policy.loanPeriodDays,
            p_daily_fine: env.policy.dailyFineAmount,
            p_fine_assessed: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );

        if (hasCustom) {
          if (parsedCustom === 0) {
            await conn.execute(`DELETE FROM FINE WHERE Issue_ID = :issueId`, { issueId }, { autoCommit: true });
          } else {
            await conn.execute(
              `MERGE INTO FINE f
               USING (SELECT :issueId AS Issue_ID, :amount AS Fine_Amount FROM DUAL) src
               ON (f.Issue_ID = src.Issue_ID)
               WHEN MATCHED THEN UPDATE SET f.Fine_Amount = src.Fine_Amount
               WHEN NOT MATCHED THEN INSERT (Issue_ID, Fine_Amount) VALUES (src.Issue_ID, src.Fine_Amount)`,
              { issueId, amount: Number(parsedCustom.toFixed(2)) },
              { autoCommit: true }
            );
          }
        }

        const issues = await this.getIssues();
        return issues.find((i) => i.issueId === issueId);
      } catch (err) {
        if (err.errorNum >= 20001 && err.errorNum <= 20010) {
          throw new AppError(err.message.split("\n")[0], 409);
        }
        throw err;
      }
    });
  }

  async getFines() {
    return this.withConnection(async (conn) => {
      const res = await conn.execute(`
        SELECT f.Fine_ID, f.Issue_ID, f.Fine_Amount,
               v.Book_ID, v.Book_Name, v.Member_ID, v.Member_Name, v.Email,
               v.Issue_Date, v.Return_Date, v.Issue_Status
        FROM FINE f
        JOIN VW_BOOK_ISSUE_DETAILS v ON f.Issue_ID = v.Issue_ID
        ORDER BY f.Fine_ID DESC
      `);
      const fines = res.rows.map((r) => ({
        fineId: r.FINE_ID,
        issueId: r.ISSUE_ID,
        fineAmount: Number(r.FINE_AMOUNT),
        bookId: r.BOOK_ID,
        bookName: r.BOOK_NAME,
        memberId: r.MEMBER_ID,
        memberName: r.MEMBER_NAME,
        memberEmail: r.EMAIL || "",
        issueDate: new Date(r.ISSUE_DATE).toISOString(),
        returnDate: r.RETURN_DATE ? new Date(r.RETURN_DATE).toISOString() : null,
        status: r.ISSUE_STATUS,
      }));
      const totalFinesCollected = Number(fines.reduce((s, f) => s + f.fineAmount, 0).toFixed(2));
      const allIssues = await this.getIssues();
      const finedIds = new Set(fines.map((f) => f.issueId));
      return {
        fines,
        totalFinesCollected,
        totalFineRecords: fines.length,
        eligibleIssues: allIssues.filter((i) => !finedIds.has(i.issueId)),
      };
    });
  }

  async createFine({ issueId, fineAmount }) {
    const iId = Number(issueId);
    const amount = Number(fineAmount);
    if (!Number.isFinite(amount) || amount <= 0) throw new AppError("Fine amount must be > 0.", 400);
    return this.withConnection(async (conn) => {
      const issueExists = await conn.execute(`SELECT Issue_ID FROM BOOK_ISSUE WHERE Issue_ID = :id`, { id: iId });
      if (!issueExists.rows.length) {
        throw new AppError(`Invalid Issue_ID: Issue ${iId} does not exist.`, 404);
      }
      await conn.execute(
        `MERGE INTO FINE f
         USING (SELECT :issueId AS Issue_ID, :amount AS Fine_Amount FROM DUAL) src
         ON (f.Issue_ID = src.Issue_ID)
         WHEN MATCHED THEN UPDATE SET f.Fine_Amount = src.Fine_Amount
         WHEN NOT MATCHED THEN INSERT (Issue_ID, Fine_Amount) VALUES (src.Issue_ID, src.Fine_Amount)`,
        { issueId: iId, amount: Number(amount.toFixed(2)) },
        { autoCommit: true }
      );
      const finesData = await this.getFines();
      return finesData.fines.find((f) => f.issueId === iId);
    });
  }

  async getDashboard() {
    const books = await this.getBooks();
    const members = await this.getMembers();
    const issues = await this.getIssues();
    const finesData = await this.getFines();

    const pendingIssues = issues.filter((i) => !i.returnDate);
    const authorGroups = new Map();
    for (const b of books) {
      const cur = authorGroups.get(b.authorName) || { author: b.authorName, available: 0, issued: 0 };
      cur.available += b.availableQuantity;
      cur.issued += b.activeIssuedCount;
      authorGroups.set(b.authorName, cur);
    }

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
      bookInventoryChart: Array.from(authorGroups.values()).slice(0, 8),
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
