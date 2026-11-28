import assert from "node:assert/strict";
import test from "node:test";
import "../src/config/env.js";
import { createApp } from "../src/app.js";
import { closeMongo, getMongoDb } from "../src/db/mongoClient.js";
import { closeOracle } from "../src/db/oracleClient.js";
import { initializeRepositories } from "../src/repositories/index.js";

test.after(async () => {
  await Promise.all([closeOracle(), closeMongo()]);
});

test("Live MongoDB Integration: CRUD, Issue/Return, Inventory, Fines, Reports & No Silent Fallback", async () => {
  process.env.DB_MODE = "mongodb";
  process.env.MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
  process.env.MONGODB_DB = process.env.MONGODB_DB || "LibraryDB";

  const status = await initializeRepositories();
  assert.equal(status.mongodb.connected, true, status.mongodb.message);
  assert.equal(status.activeProvider, "mongodb");

  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Dashboard KPIs & X-Database-Provider header
    const dashRes = await fetch(`${base}/dashboard`);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.headers.get("x-database-provider"), "mongodb");
    const dash = await dashRes.json();
    assert.equal(dash.kpis.totalBooks, 12);
    assert.equal(dash.kpis.availableBooks, 51);
    assert.equal(dash.kpis.totalMembers, 10);
    assert.equal(dash.kpis.pendingReturns, 4);
    assert.equal(dash.kpis.totalFinesCollected, 26);

    // 2. Author + Book + Member CRUD
    const aRes = await fetch(`${base}/authors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ authorName: "Live Mongo Audit Author" }),
    });
    assert.equal(aRes.status, 201);
    const author = await aRes.json();

    const bRes = await fetch(`${base}/books`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookName: "Live Mongo Audit Book",
        authorId: author.authorId,
        publisher: "Audit Press",
        price: 45.0,
        availableQuantity: 2,
      }),
    });
    assert.equal(bRes.status, 201);
    const book = await bRes.json();

    const mRes = await fetch(`${base}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberName: "Live Mongo Audit Member",
        phone: "555-9876",
        email: "mongo.audit@library.edu",
      }),
    });
    assert.equal(mRes.status, 201);
    const member = await mRes.json();

    // Duplicate email rejected with 409
    const dupMemberRes = await fetch(`${base}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberName: "Duplicate Email",
        phone: "555-9877",
        email: "mongo.audit@library.edu",
      }),
    });
    assert.equal(dupMemberRes.status, 409);

    // 3. Issue book (qty 2 -> 1), duplicate issue blocked (409), zero-stock book #11 blocked (409)
    const issRes = await fetch(`${base}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookId: book.bookId,
        memberId: member.memberId,
        issueDate: new Date(Date.now() - 19 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    });
    assert.equal(issRes.status, 201);
    const issue = await issRes.json();
    assert.equal((await (await fetch(`${base}/books/${book.bookId}`)).json()).availableQuantity, 1);

    const dupIssueRes = await fetch(`${base}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: book.bookId, memberId: member.memberId }),
    });
    assert.equal(dupIssueRes.status, 409);

    const zeroRes = await fetch(`${base}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: 11, memberId: member.memberId }),
    });
    assert.equal(zeroRes.status, 409);

    // 4. Return book (19 days -> 5 overdue days -> $10 fine, qty 1 -> 2)
    const retRes = await fetch(`${base}/issues/${issue.issueId}/return`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(retRes.status, 200);
    const returned = await retRes.json();
    assert.equal(returned.fineAmount, 10);
    assert.equal((await (await fetch(`${base}/books/${book.bookId}`)).json()).availableQuantity, 2);

    // 5. All 5 reports work against MongoDB
    for (const r of ["issued", "pending", "inventory", "member-issues", "fines"]) {
      const rRes = await fetch(`${base}/reports/${r}`);
      assert.equal(rRes.status, 200);
      assert.equal(rRes.headers.get("x-database-provider"), "mongodb");
    }

    // 6. Clean up isolated test records from MongoDB collections so demo dataset stays untouched
    const db = getMongoDb();
    await db.collection("book_issues").deleteOne({ issue_id: issue.issueId });
    await db.collection("members").deleteOne({ member_id: member.memberId });
    await db.collection("books").deleteOne({ book_id: book.bookId });
    await db.collection("authors").deleteOne({ author_id: author.authorId });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await closeMongo();
  }
});
