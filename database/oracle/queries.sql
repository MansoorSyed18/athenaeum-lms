-- ============================================================================
-- LIBRARY MANAGEMENT SYSTEM - ORACLE SQL QUERIES & REPORTS
-- File: database/oracle/queries.sql
-- Tasks Covered: Tasks 4, 5, 6, 7, 8, 9, 10 (view usage), and 13
-- ============================================================================

-- ----------------------------------------------------------------------------
-- TASK 4: Display all available books (Available_Quantity > 0)
-- ----------------------------------------------------------------------------
SELECT
    b.Book_ID,
    b.Book_Name,
    a.Author_Name,
    b.Publisher,
    b.Price,
    b.Available_Quantity
FROM BOOK b
JOIN AUTHOR a ON b.Author_ID = a.Author_ID
WHERE b.Available_Quantity > 0
ORDER BY b.Book_Name;

-- Expected Output: 11 rows (excludes 'Fundamentals of Database Systems' which has qty 0).

-- ----------------------------------------------------------------------------
-- TASK 5: Search books by author name (case-insensitive partial match)
-- ----------------------------------------------------------------------------
SELECT
    b.Book_ID,
    b.Book_Name,
    a.Author_Name,
    b.Publisher,
    b.Price,
    b.Available_Quantity
FROM BOOK b
JOIN AUTHOR a ON b.Author_ID = a.Author_ID
WHERE LOWER(a.Author_Name) LIKE LOWER('%Martin%')
ORDER BY b.Book_Name;

-- Expected Output:
--   Clean Architecture (Robert C. Martin)
--   Clean Code (Robert C. Martin)
--   Designing Data-Intensive Applications (Martin Kleppmann)

-- ----------------------------------------------------------------------------
-- TASK 6: Display books issued by a particular member (e.g., Member_ID = 1)
-- ----------------------------------------------------------------------------
SELECT
    bi.Issue_ID,
    m.Member_Name,
    b.Book_Name,
    a.Author_Name,
    bi.Issue_Date,
    bi.Return_Date,
    CASE WHEN bi.Return_Date IS NULL THEN 'Pending' ELSE 'Returned' END AS Status
FROM BOOK_ISSUE bi
JOIN BOOK b   ON bi.Book_ID = b.Book_ID
JOIN AUTHOR a ON b.Author_ID = a.Author_ID
JOIN MEMBER m ON bi.Member_ID = m.Member_ID
WHERE m.Member_ID = 1
ORDER BY bi.Issue_Date DESC;

-- Expected Output: 2 rows for Aarav Sharma (Clean Code [Returned], Designing Data-Intensive Applications [Pending]).

-- ----------------------------------------------------------------------------
-- TASK 7: Count the total number of books available
-- ----------------------------------------------------------------------------
SELECT
    COUNT(*) AS Distinct_Available_Titles,
    NVL(SUM(Available_Quantity), 0) AS Total_Available_Copies
FROM BOOK
WHERE Available_Quantity > 0;

-- Expected Output: Distinct_Available_Titles = 11, Total_Available_Copies = 51.

-- ----------------------------------------------------------------------------
-- TASK 8: Display members who have not returned books
-- ----------------------------------------------------------------------------
SELECT DISTINCT
    m.Member_ID,
    m.Member_Name,
    m.Phone,
    m.Email,
    COUNT(bi.Issue_ID) OVER (PARTITION BY m.Member_ID) AS Pending_Books_Count
FROM MEMBER m
JOIN BOOK_ISSUE bi ON m.Member_ID = bi.Member_ID
WHERE bi.Return_Date IS NULL
ORDER BY m.Member_Name;

-- Expected Output: 4 members (Aarav Sharma, Daniel Kim, Priya Nair, Sophia Alverez).

-- ----------------------------------------------------------------------------
-- TASK 9: Calculate the total fine collected
-- ----------------------------------------------------------------------------
SELECT
    COUNT(*) AS Total_Fine_Records,
    NVL(SUM(Fine_Amount), 0) AS Total_Fine_Collected
FROM FINE;

-- Expected Output: Total_Fine_Records = 3, Total_Fine_Collected = 26.00.

-- ----------------------------------------------------------------------------
-- TASK 10: Query the Book Issue Details View (defined in schema.sql)
-- ----------------------------------------------------------------------------
SELECT
    Issue_ID,
    Book_Name,
    Author_Name,
    Member_Name,
    Issue_Date,
    Return_Date,
    Issue_Status,
    Fine_Amount
FROM VW_BOOK_ISSUE_DETAILS
ORDER BY Issue_Date DESC;

-- ----------------------------------------------------------------------------
-- TASK 13: Generate a report showing issued books and pending returns
-- ----------------------------------------------------------------------------
SELECT
    bi.Issue_ID,
    b.Book_ID,
    b.Book_Name,
    a.Author_Name,
    m.Member_ID,
    m.Member_Name,
    m.Email,
    TO_CHAR(bi.Issue_Date, 'YYYY-MM-DD') AS Issue_Date,
    NVL(TO_CHAR(bi.Return_Date, 'YYYY-MM-DD'), 'PENDING') AS Return_Date,
    TRUNC(NVL(bi.Return_Date, SYSDATE)) - TRUNC(bi.Issue_Date) AS Days_Held,
    CASE
        WHEN bi.Return_Date IS NOT NULL THEN 'Returned'
        WHEN TRUNC(SYSDATE) - TRUNC(bi.Issue_Date) > 14 THEN 'Overdue - Pending Return'
        ELSE 'Active - Pending Return'
    END AS Return_Status,
    NVL(f.Fine_Amount, 0) AS Fine_Amount
FROM BOOK_ISSUE bi
JOIN BOOK b   ON bi.Book_ID = b.Book_ID
JOIN AUTHOR a ON b.Author_ID = a.Author_ID
JOIN MEMBER m ON bi.Member_ID = m.Member_ID
LEFT JOIN FINE f ON bi.Issue_ID = f.Issue_ID
ORDER BY
    CASE WHEN bi.Return_Date IS NULL THEN 0 ELSE 1 END,
    bi.Issue_Date ASC;
