# Architecture & Database Implementation Guide

## 1. Oracle Database Design (`database/oracle/`)

### Relational Schema & Constraints (`schema.sql`)
1. **AUTHOR** (`Author_ID` PK, `Author_Name` NOT NULL UNIQUE)
2. **BOOK** (`Book_ID` PK, `Book_Name` NOT NULL, `Author_ID` FK -> `AUTHOR`, `Publisher` NOT NULL, `Price` CHECK >= 0, `Available_Quantity` CHECK >= 0)
3. **MEMBER** (`Member_ID` PK, `Member_Name` NOT NULL, `Phone` NOT NULL UNIQUE, `Email` NOT NULL UNIQUE)
4. **BOOK_ISSUE** (`Issue_ID` PK, `Book_ID` FK -> `BOOK`, `Member_ID` FK -> `MEMBER`, `Issue_Date` DEFAULT SYSDATE, `Return_Date` nullable)
   - Function-based unique index `UQ_ACTIVE_MEMBER_BOOK_ISSUE` prevents the same member from checking out two unreturned copies of the same book simultaneously.
5. **FINE** (`Fine_ID` PK, `Issue_ID` FK -> `BOOK_ISSUE` UNIQUE, `Fine_Amount` CHECK >= 0)
6. **VW_BOOK_ISSUE_DETAILS**: Joins `BOOK_ISSUE`, `BOOK`, `AUTHOR`, `MEMBER`, and `FINE` to provide unified circulation reporting.

### Trigger & Procedure Inventory Integrity (`procedures.sql` & `triggers.sql`)
- `TRG_PREVENT_ZERO_ISSUE` (`BEFORE INSERT ON BOOK_ISSUE FOR EACH ROW`) checks `BOOK.Available_Quantity > 0` before any active issue is inserted, blocking direct SQL inserts into `BOOK_ISSUE` when stock is zero (`ORA-20001`).
- `ISSUE_BOOK` (`p_book_id`, `p_member_id`, `p_issue_id OUT`) validates member existence, locks the `BOOK` row with `FOR UPDATE`, prevents duplicate active issues, inserts into `BOOK_ISSUE`, and decrements `Available_Quantity` **exactly once**. Because the trigger only validates and does not modify `BOOK`, there is zero double-decrementing.
- `RETURN_BOOK` (`p_issue_id`, `p_loan_days`, `p_daily_fine`, `p_fine_assessed OUT`) locks `BOOK_ISSUE`, prevents duplicate returns, sets `Return_Date = SYSDATE`, restores `Available_Quantity + 1`, and merges an overdue fine into `FINE` if held beyond `p_loan_days`.

---

## 2. MongoDB Design (`database/mongodb/`)

- Database: **`LibraryDB`**
- Collections: **`authors`**, **`books`**, **`members`**, **`book_issues`**
- `books.author_id` references `authors._id` (`ObjectId`).
- `book_issues.book_id` and `book_issues.member_id` reference `books._id` and `members._id` (`ObjectId`).
- `operations.js` implements all 11 required tasks: `insertOne()`, `insertMany()`, `find()`, author filter, `$gt: 0` availability filter, `updateOne()` & `updateMany()`, `deleteOne()` & `deleteMany()`, `sort({ price: -1 })`, field projection, `limit(5)`, and `aggregate()` with `$group`.
