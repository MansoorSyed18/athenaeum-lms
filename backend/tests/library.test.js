import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { closeMongo } from "../src/db/mongoClient.js";
import { closeOracle } from "../src/db/oracleClient.js";
import { initializeRepositories } from "../src/repositories/index.js";
import { LocalRepository } from "../src/repositories/localRepository.js";

test.after(async () => {
  await Promise.all([closeOracle(), closeMongo()]);
});

test("1. Issue/Return & Inventory Consistency (zero-stock, duplicate, invalid IDs)", async () => {
  const repo = new LocalRepository(":memory:");

  const booksBefore = await repo.getBooks();
  const book1 = booksBefore.find((b) => b.bookId === 1);
  assert.equal(book1.availableQuantity, 5);

  const issued = await repo.issueBook({ bookId: 1, memberId: 2 });
  assert.equal(issued.bookId, 1);
  assert.equal(issued.memberId, 2);
  assert.equal(issued.returnDate, null);

  const booksAfterIssue = await repo.getBooks();
  assert.equal(booksAfterIssue.find((b) => b.bookId === 1).availableQuantity, 4);

  // Duplicate active issue blocked
  await assert.rejects(() => repo.issueBook({ bookId: 1, memberId: 2 }), /already has an active/);

  // Zero-availability book (bookId 11) blocked
  await assert.rejects(() => repo.issueBook({ bookId: 11, memberId: 2 }), /Available quantity is 0/);

  // Invalid IDs rejected
  await assert.rejects(() => repo.issueBook({ bookId: 9999, memberId: 1 }), /Invalid Book_ID/);
  await assert.rejects(() => repo.issueBook({ bookId: 1, memberId: 9999 }), /Invalid Member_ID/);

  // Return restores inventory to 5
  const returned = await repo.returnBook(issued.issueId);
  assert.ok(returned.returnDate);
  const booksAfterReturn = await repo.getBooks();
  assert.equal(booksAfterReturn.find((b) => b.bookId === 1).availableQuantity, 5);

  // Duplicate return blocked
  await assert.rejects(() => repo.returnBook(issued.issueId), /already been returned/);
});

test("2. Overdue Fine Calculation Accuracy (14-day loan period, $2/day)", async () => {
  const repo = new LocalRepository(":memory:");

  // On-time return (5 days ago -> 0 overdue days -> $0 fine)
  const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
  const onTimeIssue = await repo.issueBook({ bookId: 2, memberId: 7, issueDate: fiveDaysAgo });
  const onTimeReturn = await repo.returnBook(onTimeIssue.issueId);
  assert.equal(onTimeReturn.overdueDays, 0);
  assert.equal(onTimeReturn.fineAmount, 0);

  // Overdue return (19 days ago -> 5 overdue days -> $10.00 fine)
  const nineteenDaysAgo = new Date(Date.now() - 19 * 24 * 60 * 60 * 1000).toISOString();
  const lateIssue = await repo.issueBook({ bookId: 2, memberId: 8, issueDate: nineteenDaysAgo });
  assert.equal(lateIssue.overdueDays, 5);
  assert.equal(lateIssue.estimatedFine, 10);
  const lateReturn = await repo.returnBook(lateIssue.issueId);
  assert.equal(lateReturn.fineAmount, 10);

  // Custom fine override ($0 waiver)
  const lateIssue2 = await repo.issueBook({ bookId: 2, memberId: 9, issueDate: nineteenDaysAgo });
  const waivedReturn = await repo.returnBook(lateIssue2.issueId, { customFineAmount: 0 });
  assert.equal(waivedReturn.fineAmount, 0);
});

test("3. Referential Integrity & Report Accuracy", async () => {
  const repo = new LocalRepository(":memory:");

  // Cannot create book with nonexistent author
  await assert.rejects(
    () =>
      repo.createBook({
        bookName: "Orphan Book",
        authorId: 9999,
        publisher: "Test Pub",
        price: 25,
        availableQuantity: 2,
      }),
    /does not exist/
  );

  // Cannot delete author with existing books
  await assert.rejects(() => repo.deleteAuthor(1), /existing books/);

  // Cannot delete book with historical/active issues
  await assert.rejects(() => repo.deleteBook(1), /issue records/);

  // Cannot delete member with active unreturned book
  await assert.rejects(() => repo.deleteMember(1), /unreturned books/);

  // Verify exact report calculations on canonical seed data
  const inventoryReport = await repo.getReport("inventory");
  assert.equal(inventoryReport.summary.totalTitles, 12);
  assert.equal(inventoryReport.summary.inStockTitles, 11);
  assert.equal(inventoryReport.summary.outOfStockTitles, 1);
  assert.equal(inventoryReport.summary.totalCopiesAvailable, 51);

  const pendingReport = await repo.getReport("pending");
  assert.equal(pendingReport.summary.pendingCount, 4);
  assert.equal(pendingReport.rows.length, 4);

  const finesReport = await repo.getReport("fines");
  assert.equal(finesReport.summary.totalFineRecords, 3);
  assert.equal(finesReport.summary.totalFinesCollected, 26);

  const memberReport = await repo.getReport("member-issues");
  assert.equal(memberReport.summary.totalMembers, 10);
  assert.equal(memberReport.summary.membersWithPendingBooks, 4);
});

test("4. Full Express API Integration & CRUD Lifecycle (Authors, Books, Members, Issues, Fines, Reports)", async () => {
  const tempFile = path.join(os.tmpdir(), `lms-test-${Date.now()}.json`);
  const originalStoreFile = env.paths.localStoreFile;
  env.paths.localStoreFile = tempFile;
  process.env.DB_MODE = "local";

  await initializeRepositories();
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // Health & System status must honestly report local-fallback
    const health = await (await fetch(`${baseUrl}/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.activeProvider, "local-fallback");

    // Author CRUD
    const createdAuthor = await (
      await fetch(`${baseUrl}/authors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorName: "Martin Fowler" }),
      })
    ).json();
    assert.equal(createdAuthor.authorName, "Martin Fowler");

    const getAuthorRes = await fetch(`${baseUrl}/authors/${createdAuthor.authorId}`);
    assert.equal(getAuthorRes.status, 200);

    // Book CRUD
    const createdBook = await (
      await fetch(`${baseUrl}/books`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookName: "Patterns of Enterprise Architecture",
          authorId: createdAuthor.authorId,
          publisher: "Addison-Wesley",
          price: 59.99,
          availableQuantity: 2,
        }),
      })
    ).json();
    assert.equal(createdBook.availableQuantity, 2);

    const updatedBookRes = await fetch(`${baseUrl}/books/${createdBook.bookId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ price: 54.99 }),
    });
    assert.equal(updatedBookRes.status, 200);
    assert.equal((await updatedBookRes.json()).price, 54.99);

    // Member CRUD
    const createdMemberRes = await fetch(`${baseUrl}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberName: "Ada Lovelace",
        phone: "555-0199",
        email: "ada@library.edu",
      }),
    });
    assert.equal(createdMemberRes.status, 201);
    const createdMember = await createdMemberRes.json();

    // Clean up newly created member, book, author (no issues attached -> deletes succeed)
    assert.equal((await fetch(`${baseUrl}/members/${createdMember.memberId}`, { method: "DELETE" })).status, 200);
    assert.equal((await fetch(`${baseUrl}/books/${createdBook.bookId}`, { method: "DELETE" })).status, 200);
    assert.equal((await fetch(`${baseUrl}/authors/${createdAuthor.authorId}`, { method: "DELETE" })).status, 200);

    // Issue + Return over HTTP
    const issueRes = await fetch(`${baseUrl}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: 1, memberId: 2 }),
    });
    assert.equal(issueRes.status, 201);
    const issue = await issueRes.json();
    const bookAfterIssue = await (await fetch(`${baseUrl}/books/1`)).json();
    assert.equal(bookAfterIssue.availableQuantity, 4);

    // Zero-stock book rejected with 409
    const zeroIssueRes = await fetch(`${baseUrl}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: 11, memberId: 2 }),
    });
    assert.equal(zeroIssueRes.status, 409);

    // Return over HTTP
    const returnRes = await fetch(`${baseUrl}/issues/${issue.issueId}/return`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(returnRes.status, 200);
    const bookAfterReturn = await (await fetch(`${baseUrl}/books/1`)).json();
    assert.equal(bookAfterReturn.availableQuantity, 5);

    // DB Ops Scripts & Previews
    const scripts = await (await fetch(`${baseUrl}/db-ops/scripts`)).json();
    assert.match(scripts.oracle.schema, /CREATE TABLE BOOK_ISSUE/);
    assert.match(scripts.mongodb.operations, /aggregate\(/);
  } finally {
    env.paths.localStoreFile = originalStoreFile;
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
  }
});

test("5. Static Validation: Oracle SQL/PL-SQL and MongoDB Scripts Cover All Required Constructs", () => {
  const read = (dir, file) => fs.readFileSync(path.join(dir, file), "utf8");

  const schema = read(env.paths.oracleDir, "schema.sql");
  for (const tbl of ["AUTHOR", "BOOK", "MEMBER", "BOOK_ISSUE", "FINE"]) {
    assert.match(schema, new RegExp(`CREATE TABLE ${tbl}\\b`));
  }
  assert.match(schema, /CREATE OR REPLACE VIEW VW_BOOK_ISSUE_DETAILS/);
  assert.match(schema, /PRIMARY KEY/);
  assert.match(schema, /FOREIGN KEY/);

  const sampleSql = read(env.paths.oracleDir, "sample_data.sql");
  assert.ok((sampleSql.match(/INSERT INTO BOOK \(/g) || []).length >= 10);
  assert.ok((sampleSql.match(/INSERT INTO MEMBER \(/g) || []).length >= 10);

  const procs = read(env.paths.oracleDir, "procedures.sql");
  assert.match(procs, /CREATE OR REPLACE PROCEDURE ISSUE_BOOK/);
  assert.match(procs, /CREATE OR REPLACE PROCEDURE RETURN_BOOK/);
  assert.match(procs, /SAVEPOINT/);
  assert.match(procs, /ROLLBACK TO/);
  assert.match(procs, /EXCEPTION/);

  const trig = read(env.paths.oracleDir, "triggers.sql");
  const trigNoComments = trig.replace(/--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(trigNoComments, /CREATE OR REPLACE TRIGGER TRG_PREVENT_ZERO_ISSUE/);
  assert.match(trigNoComments, /BEFORE INSERT ON BOOK_ISSUE/);
  // Confirm trigger executable body does NOT mutate BOOK (preventing double decrement with ISSUE_BOOK)
  assert.doesNotMatch(trigNoComments, /UPDATE\s+BOOK\b/i);

  const queries = read(env.paths.oracleDir, "queries.sql");
  assert.match(queries, /Available_Quantity > 0/);
  assert.match(queries, /VW_BOOK_ISSUE_DETAILS/);
  assert.match(queries, /SUM\(Fine_Amount\)/);

  const mongoSeed = read(env.paths.mongoDir, "sample_data.js");
  for (const col of ["authors", "books", "members", "book_issues"]) {
    assert.match(mongoSeed, new RegExp(`db\\.${col}\\.`));
  }

  const mongoOps = read(env.paths.mongoDir, "operations.js");
  for (const op of [
    "insertOne(",
    "insertMany(",
    "find(",
    "updateOne(",
    "updateMany(",
    "deleteOne(",
    "deleteMany(",
    "sort(",
    "limit(5)",
    "aggregate(",
    "$group",
  ]) {
    assert.ok(mongoOps.includes(op), `MongoDB operations.js missing ${op}`);
  }
});

test("6. Connection Architecture: Independent Status Checks & No Silent JSON Fallback", async () => {
  const prevMode = process.env.DB_MODE;
  const prevOracleUser = process.env.ORACLE_USER;
  const prevOraclePass = process.env.ORACLE_PASSWORD;
  const prevOracleStr = process.env.ORACLE_CONNECT_STRING;
  const prevMongoUri = process.env.MONGODB_URI;

  try {
    // When DB_MODE=oracle and Oracle is not configured/available, activeProvider must be "unavailable" (not local-fallback)
    process.env.DB_MODE = "oracle";
    delete process.env.ORACLE_USER;
    delete process.env.ORACLE_PASSWORD;
    delete process.env.ORACLE_CONNECT_STRING;
    delete process.env.MONGODB_URI;

    const oracleMissingStatus = await initializeRepositories();
    assert.equal(oracleMissingStatus.activeProvider, "unavailable");
    assert.equal(oracleMissingStatus.oracle.state, "not_configured");
    assert.equal(oracleMissingStatus.mongodb.state, "not_configured");

    const app = createApp();
    const server = app.listen(0);
    const { port } = server.address();
    try {
      const booksRes = await fetch(`http://127.0.0.1:${port}/api/books`);
      assert.equal(booksRes.status, 503);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    if (prevMode === undefined) delete process.env.DB_MODE;
    else process.env.DB_MODE = prevMode;
    if (prevOracleUser !== undefined) process.env.ORACLE_USER = prevOracleUser;
    if (prevOraclePass !== undefined) process.env.ORACLE_PASSWORD = prevOraclePass;
    if (prevOracleStr !== undefined) process.env.ORACLE_CONNECT_STRING = prevOracleStr;
    if (prevMongoUri !== undefined) process.env.MONGODB_URI = prevMongoUri;
  }
});
