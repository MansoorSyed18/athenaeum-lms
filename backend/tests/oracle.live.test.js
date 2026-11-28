import assert from "node:assert/strict";
import test from "node:test";
import "../src/config/env.js";
import { createApp } from "../src/app.js";
import { closeMongo } from "../src/db/mongoClient.js";
import { closeOracle, getOraclePool } from "../src/db/oracleClient.js";
import { initializeRepositories } from "../src/repositories/index.js";

test.after(async () => {
  await Promise.all([closeOracle(), closeMongo()]);
});

test("Live Oracle Integration: Connection, Constraints, Trigger, Procedures, CRUD, Fines & Reports", async () => {
  assert.ok(process.env.ORACLE_USER, "ORACLE_USER must be set in .env");
  assert.ok(process.env.ORACLE_PASSWORD, "ORACLE_PASSWORD must be set in .env");
  assert.ok(process.env.ORACLE_CONNECT_STRING, "ORACLE_CONNECT_STRING must be set in .env");

  process.env.DB_MODE = "oracle";
  const status = await initializeRepositories();
  assert.equal(status.oracle.connected, true, status.oracle.message);
  assert.equal(status.activeProvider, "oracle");

  const pool = getOraclePool();
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/api`;

  let createdIssueId = null;
  let createdBookId = null;
  let createdAuthorId = null;
  let createdMemberId = null;

  try {
    // 1. Direct SQL: SELECT 1 FROM DUAL, 5 tables, PK/FK constraints, view, and direct trigger test
    const conn = await pool.getConnection();
    try {
      const dualRes = await conn.execute(`SELECT 1 AS OK FROM DUAL`);
      assert.equal(dualRes.rows[0].OK, 1);

      const tblRes = await conn.execute(
        `SELECT table_name FROM user_tables WHERE table_name IN ('AUTHOR','BOOK','MEMBER','BOOK_ISSUE','FINE')`
      );
      assert.equal(tblRes.rows.length, 5);

      const consRes = await conn.execute(
        `SELECT constraint_type, COUNT(*) AS CNT FROM user_constraints
         WHERE table_name IN ('AUTHOR','BOOK','MEMBER','BOOK_ISSUE','FINE')
           AND constraint_type IN ('P','R')
         GROUP BY constraint_type`
      );
      const pkCount = consRes.rows.find((r) => r.CONSTRAINT_TYPE === "P")?.CNT || 0;
      const fkCount = consRes.rows.find((r) => r.CONSTRAINT_TYPE === "R")?.CNT || 0;
      assert.equal(pkCount, 5);
      assert.equal(fkCount, 4);

      const vwRes = await conn.execute(`SELECT COUNT(*) AS CNT FROM VW_BOOK_ISSUE_DETAILS`);
      assert.ok(vwRes.rows[0].CNT >= 7);

      // Direct INSERT into BOOK_ISSUE on zero-stock Book_ID = 11 must be blocked by TRG_PREVENT_ZERO_ISSUE
      await assert.rejects(
        () =>
          conn.execute(
            `INSERT INTO BOOK_ISSUE (Book_ID, Member_ID, Issue_Date, Return_Date) VALUES (11, 1, SYSDATE, NULL)`
          ),
        /ORA-20001/
      );
    } finally {
      await conn.close();
    }

    // 2. Dashboard & X-Database-Provider header
    const dashRes = await fetch(`${base}/dashboard`);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.headers.get("x-database-provider"), "oracle");
    const dash = await dashRes.json();
    assert.equal(dash.kpis.totalBooks, 12);
    assert.equal(dash.kpis.availableBooks, 51);
    assert.equal(dash.kpis.totalMembers, 10);
    assert.equal(dash.kpis.pendingReturns, 4);
    assert.equal(dash.kpis.totalFinesCollected, 26);

    // 3. Author, Book, Member CRUD via REST API -> Oracle
    const aRes = await fetch(`${base}/authors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ authorName: "Live Oracle Audit Author" }),
    });
    assert.equal(aRes.status, 201);
    createdAuthorId = (await aRes.json()).authorId;

    const bRes = await fetch(`${base}/books`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookName: "Live Oracle Audit Book",
        authorId: createdAuthorId,
        publisher: "Oracle Press",
        price: 65.0,
        availableQuantity: 3,
      }),
    });
    assert.equal(bRes.status, 201);
    createdBookId = (await bRes.json()).bookId;

    const mRes = await fetch(`${base}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberName: "Live Oracle Audit Member",
        phone: "555-8899",
        email: "oracle.audit@library.edu",
      }),
    });
    assert.equal(mRes.status, 201);
    createdMemberId = (await mRes.json()).memberId;

    // Duplicate email rejected (ORA-00001 -> 409)
    const dupMemberRes = await fetch(`${base}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberName: "Dup Member",
        phone: "555-8898",
        email: "oracle.audit@library.edu",
      }),
    });
    assert.equal(dupMemberRes.status, 409);

    // 4. Issue book via ISSUE_BOOK procedure -> verify qty decrements by EXACTLY 1 (3 -> 2, no double decrement!)
    const issRes = await fetch(`${base}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: createdBookId, memberId: createdMemberId }),
    });
    assert.equal(issRes.status, 201);
    createdIssueId = (await issRes.json()).issueId;

    const bookAfterIssue = await (await fetch(`${base}/books/${createdBookId}`)).json();
    assert.equal(bookAfterIssue.availableQuantity, 2);

    // Duplicate active issue rejected (409)
    const dupIssRes = await fetch(`${base}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: createdBookId, memberId: createdMemberId }),
    });
    assert.equal(dupIssRes.status, 409);

    // Zero-stock book #11 rejected (409)
    const zeroRes = await fetch(`${base}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: 11, memberId: createdMemberId }),
    });
    assert.equal(zeroRes.status, 409);

    // 5. Return book via RETURN_BOOK procedure with fine -> verify qty restores (2 -> 3) & fine recorded
    const retRes = await fetch(`${base}/issues/${createdIssueId}/return`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customFineAmount: 4.0 }),
    });
    assert.equal(retRes.status, 200);
    const returned = await retRes.json();
    assert.equal(returned.fineAmount, 4);

    const bookAfterReturn = await (await fetch(`${base}/books/${createdBookId}`)).json();
    assert.equal(bookAfterReturn.availableQuantity, 3);

    // 6. All 5 reports against live Oracle
    for (const r of ["issued", "pending", "inventory", "member-issues", "fines"]) {
      const rRes = await fetch(`${base}/reports/${r}`);
      assert.equal(rRes.status, 200);
      assert.equal(rRes.headers.get("x-database-provider"), "oracle");
    }
  } finally {
    // Clean up transient test records in FK order so seeded demo dataset stays spotless
    const conn = await pool.getConnection().catch(() => null);
    if (conn) {
      try {
        if (createdIssueId) {
          await conn.execute(`DELETE FROM FINE WHERE Issue_ID = :id`, { id: createdIssueId });
          await conn.execute(`DELETE FROM BOOK_ISSUE WHERE Issue_ID = :id`, { id: createdIssueId });
        }
        if (createdMemberId) {
          await conn.execute(`DELETE FROM MEMBER WHERE Member_ID = :id`, { id: createdMemberId });
        }
        if (createdBookId) {
          await conn.execute(`DELETE FROM BOOK WHERE Book_ID = :id`, { id: createdBookId });
        }
        if (createdAuthorId) {
          await conn.execute(`DELETE FROM AUTHOR WHERE Author_ID = :id`, { id: createdAuthorId });
        }
        await conn.commit();
      } finally {
        await conn.close();
      }
    }
    await new Promise((resolve) => server.close(resolve));
  }
});
