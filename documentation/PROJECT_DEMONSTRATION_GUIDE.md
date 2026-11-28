# Athenaeum LMS — Project Demonstration Guide

## 1. Project Introduction

**Athenaeum LMS** is a full-stack **Library Management System** designed for academic and institutional library operations. It integrates a modern React analytics dashboard and RESTful Node.js/Express API with complete **Oracle SQL / PL-SQL** relational database scripts and **MongoDB (`LibraryDB`)** NoSQL operations.

The system handles catalog management, author directories, member registries, book circulation (issue and return workflows), automated overdue fine calculations, operational reporting, and live database script inspection.

---

## 2. Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Lucide React Icons, Recharts |
| **Backend** | Node.js (v20+), Express.js, `cors`, `dotenv` |
| **Relational DB** | Oracle Database (`oracledb` Thin Mode), SQL, PL/SQL Procedures & Triggers |
| **NoSQL DB** | MongoDB (`mongodb` Node driver, `LibraryDB` collections & Aggregation Pipeline) |
| **Runtime Fallback** | Persistent JSON file store (`LocalRepository`) when local DB servers are offline |

---

## 3. Database Schema Explanation

### Oracle Relational Schema (`database/oracle/schema.sql`)
1. **`AUTHOR`**: `Author_ID` (Identity PK), `Author_Name` (`NOT NULL`, `UNIQUE`).
2. **`BOOK`**: `Book_ID` (Identity PK), `Book_Name`, `Author_ID` (`FK -> AUTHOR`), `Publisher`, `Price` (`CHECK >= 0`), `Available_Quantity` (`CHECK >= 0`).
3. **`MEMBER`**: `Member_ID` (Identity PK), `Member_Name`, `Phone` (`UNIQUE`), `Email` (`UNIQUE`).
4. **`BOOK_ISSUE`**: `Issue_ID` (Identity PK), `Book_ID` (`FK -> BOOK`), `Member_ID` (`FK -> MEMBER`), `Issue_Date`, `Return_Date` (nullable until returned), plus `UQ_ACTIVE_MEMBER_BOOK_ISSUE` unique function-based index preventing duplicate unreturned issues of the same book by the same member.
5. **`FINE`**: `Fine_ID` (Identity PK), `Issue_ID` (`FK -> BOOK_ISSUE`, `UNIQUE`), `Fine_Amount` (`CHECK >= 0`).
6. **`VW_BOOK_ISSUE_DETAILS`**: Joins `BOOK_ISSUE`, `BOOK`, `AUTHOR`, `MEMBER`, and `FINE` to present complete circulation status and fine amounts.

### MongoDB Schema (`database/mongodb/sample_data.js`)
Database **`LibraryDB`** contains 4 collections:
- `authors` (`_id`, `author_id`, `author_name`)
- `books` (`_id`, `book_id`, `book_name`, `author_id` `ObjectId` ref, `author_name`, `publisher`, `price`, `available_quantity`)
- `members` (`_id`, `member_id`, `member_name`, `phone`, `email`)
- `book_issues` (`issue_id`, `book_id` `ObjectId` ref, `member_id` `ObjectId` ref, `issue_date`, `return_date`, `fine_amount`)

---

## 4. Important SQL Queries (`database/oracle/queries.sql`)

- **Available Books**: `SELECT ... FROM BOOK b JOIN AUTHOR a ON ... WHERE b.Available_Quantity > 0;`
- **Search by Author Name**: `WHERE LOWER(a.Author_Name) LIKE LOWER('%Martin%')`
- **Books Issued by a Member**: Joins `BOOK_ISSUE`, `BOOK`, `AUTHOR`, `MEMBER` filtered by `Member_ID`.
- **Total Available Copies**: `SELECT COUNT(*), NVL(SUM(Available_Quantity), 0) FROM BOOK WHERE Available_Quantity > 0;`
- **Members With Pending Returns**: `JOIN BOOK_ISSUE` where `Return_Date IS NULL` with analytic `COUNT(bi.Issue_ID) OVER (PARTITION BY m.Member_ID)`.
- **Total Fines Collected**: `SELECT COUNT(*), NVL(SUM(Fine_Amount), 0) FROM FINE;`
- **Pending Returns & Overdue Report**: Uses `VW_BOOK_ISSUE_DETAILS` and calculates `TRUNC(NVL(bi.Return_Date, SYSDATE)) - TRUNC(bi.Issue_Date)` to flag loans held beyond 14 days.

---

## 5. PL/SQL Procedure and Trigger Explanation

### Trigger: `TRG_PREVENT_ZERO_ISSUE` (`database/oracle/triggers.sql`)
- Fires `BEFORE INSERT ON BOOK_ISSUE FOR EACH ROW` when `:NEW.Return_Date IS NULL`.
- Queries `Available_Quantity` for `:NEW.Book_ID`. If `<= 0`, raises `ORA-20001` (`Trigger Blocked Issue`).
- **Crucial Design**: The trigger *only validates* and does **not** decrement `BOOK.Available_Quantity`, preventing double-decrementing when called via `ISSUE_BOOK`.

### Stored Procedures (`database/oracle/procedures.sql`)
- **`ISSUE_BOOK(p_book_id, p_member_id, p_issue_id OUT)`**:
  1. Creates `SAVEPOINT sp_before_issue`.
  2. Validates `Member_ID` exists (`ORA-20003` if missing).
  3. Locks the `BOOK` row with `FOR UPDATE` (`ORA-20002` if missing; `ORA-20001` if `Available_Quantity <= 0`).
  4. Checks for duplicate unreturned issues (`ORA-20004`).
  5. Inserts into `BOOK_ISSUE` (trigger validates stock) and updates `Available_Quantity = Available_Quantity - 1` **once**, then commits (or rolls back to savepoint on any error).
- **`RETURN_BOOK(p_issue_id, p_loan_days, p_daily_fine, p_fine_assessed OUT)`**:
  1. Locks `BOOK_ISSUE` row and prevents duplicate returns (`ORA-20006`).
  2. Sets `Return_Date = SYSDATE` and restores `Available_Quantity = Available_Quantity + 1`.
  3. Computes overdue days beyond `p_loan_days` (default 14 days at `$2/day`) and upserts the penalty into `FINE` via `MERGE`.

---

## 6. MongoDB Operations (`database/mongodb/operations.js`)

Demonstrates all 11 required operations on `LibraryDB`:
1. `insertOne()` — insert a single book with valid `author_id` `ObjectId`.
2. `insertMany()` — batch insert multiple books.
3. `find({})` — retrieve all books.
4. Author filter — `db.books.find({ author_name: "Robert C. Martin" })`.
5. Stock filter — `db.books.find({ available_quantity: { $gt: 0 } })`.
6. `updateOne()` and `updateMany()` — update price/quantity and apply batch discount.
7. `deleteOne()` and `deleteMany()` — clean up test book documents.
8. `sort({ price: -1 })` — sort books by price descending.
9. Projection — return only `book_name`, `author_name`, `price`, `available_quantity` (`_id: 0`).
10. `limit(5)` — retrieve first 5 books sorted by `book_id`.
11. Aggregation pipeline — `aggregate([$group, $project, $sort])` for author-wise book count, total available copies, and rounded average price.

---

## 7. Application Workflow & How to Demonstrate Each Module

1. **Dashboard**: Show the 6 live KPI cards (12 books, 51 copies, 10 members, 4 pending returns, `$26.00` collected fines), the Recharts Bar and Area charts, and demonstrate a 1-click **Return** on Pending Returns.
2. **Books**: Search `"Martin"`, toggle **Available only** (hiding `Fundamentals of Database Systems` which has `0` stock), sort by price, and add/edit a book.
3. **Authors**: Expandable cards showing all books written by each author; try deleting an author with existing books to demonstrate the referential integrity guard (`409`).
4. **Members**: Search members, register a new member, click **Books** on Aarav Sharma to inspect borrowing history.
5. **Issue / Return**:
   - Click **Issue Book**, select `Fundamentals of Database Systems (0 available)` to show the **Zero Availability Guard** blocking checkout.
   - Select an available book (e.g., `Clean Code`, 5 available) and issue it to a member — verify stock immediately drops to `4`.
   - Process the return and verify stock immediately restores to `5`.
6. **Fine Management**: Show the `$26.00` total collected across 3 fine records (`$6.00`, `$12.00`, `$8.00`), and demonstrate assessing a fine on an un-fined issue.
7. **Reports**: Switch across all 5 report tabs (`Issued Books`, `Pending Returns`, `Available Inventory`, `Member-wise Issue`, `Total Fine`) and click **Export CSV**.
8. **Database Operations**: Show the live connection status banner (displaying **`Oracle: connected`** and **`MongoDB: connected`**), run **Live Query Preview** (`Author Book Count ($group)`), and browse/copy the **Oracle SQL / PL/SQL** and **MongoDB** tabs. You can also query `?db=mongodb` or switch providers via `POST /api/system/provider` to demonstrate both databases independently.

---

## 8. Known Limitations

- **Development Fallback**: Only if neither Oracle nor MongoDB is configured in `.env`, the backend uses the persistent JSON development fallback (`backend/data/library_store.json`). When Oracle or MongoDB is configured/selected and unreachable, the backend refuses silent JSON fallback and returns HTTP `503`.
- **WSL2 Lifecycle**: Because Oracle AI Database Free runs inside Docker Engine on Ubuntu WSL2 (`oracle-free`), WSL2 must remain active (or run `wsl -d Ubuntu -u root -- sleep infinity` / an open WSL terminal) while demonstrating Oracle connectivity from Windows.
- **Authentication**: Single-librarian administrative workspace without multi-user login/RBAC (focused on core DBMS & circulation workflows).
