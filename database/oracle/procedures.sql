-- ============================================================================
-- LIBRARY MANAGEMENT SYSTEM - ORACLE PL/SQL STORED PROCEDURES
-- File: database/oracle/procedures.sql
-- Tasks Covered:
--   Task 11: PL/SQL procedure to issue a book (ISSUE_BOOK)
--   Bonus/Completeness: PL/SQL procedure to return a book (RETURN_BOOK)
--
-- Inventory Integrity Design:
--   - ISSUE_BOOK validates Book_ID, Member_ID, duplicate active issues, and locks
--     the BOOK row (FOR UPDATE) to prevent race conditions.
--   - TRG_PREVENT_ZERO_ISSUE (in triggers.sql) fires BEFORE INSERT ON BOOK_ISSUE
--     to guarantee Available_Quantity > 0 even for direct SQL inserts.
--   - Only ISSUE_BOOK decrements Available_Quantity, preventing double-decrement.
-- ============================================================================

CREATE OR REPLACE PROCEDURE ISSUE_BOOK (
    p_book_id   IN  BOOK.Book_ID%TYPE,
    p_member_id IN  MEMBER.Member_ID%TYPE,
    p_issue_id  OUT BOOK_ISSUE.Issue_ID%TYPE
) AS
    v_avail_qty    BOOK.Available_Quantity%TYPE;
    v_member_count NUMBER;
    v_active_count NUMBER;
BEGIN
    SAVEPOINT sp_before_issue;

    -- 1. Validate Member_ID exists
    SELECT COUNT(*)
    INTO v_member_count
    FROM MEMBER
    WHERE Member_ID = p_member_id;

    IF v_member_count = 0 THEN
        RAISE_APPLICATION_ERROR(-20003, 'Invalid Member_ID: Member ' || p_member_id || ' does not exist.');
    END IF;

    -- 2. Lock Book row and check availability
    BEGIN
        SELECT Available_Quantity
        INTO v_avail_qty
        FROM BOOK
        WHERE Book_ID = p_book_id
        FOR UPDATE;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20002, 'Invalid Book_ID: Book ' || p_book_id || ' does not exist.');
    END;

    IF v_avail_qty <= 0 THEN
        RAISE_APPLICATION_ERROR(-20001, 'Book ' || p_book_id || ' is currently unavailable (Available_Quantity = 0).');
    END IF;

    -- 3. Prevent duplicate active issue of the same book by the same member
    SELECT COUNT(*)
    INTO v_active_count
    FROM BOOK_ISSUE
    WHERE Book_ID = p_book_id
      AND Member_ID = p_member_id
      AND Return_Date IS NULL;

    IF v_active_count > 0 THEN
        RAISE_APPLICATION_ERROR(-20004, 'Member ' || p_member_id || ' already has an active unreturned issue for Book ' || p_book_id || '.');
    END IF;

    -- 4. Insert issue record (TRG_PREVENT_ZERO_ISSUE validates Available_Quantity > 0)
    INSERT INTO BOOK_ISSUE (Book_ID, Member_ID, Issue_Date, Return_Date)
    VALUES (p_book_id, p_member_id, SYSDATE, NULL)
    RETURNING Issue_ID INTO p_issue_id;

    -- 5. Decrement Available_Quantity exactly once
    UPDATE BOOK
    SET Available_Quantity = Available_Quantity - 1
    WHERE Book_ID = p_book_id;

    COMMIT;
    DBMS_OUTPUT.PUT_LINE('Book issued successfully. Issue_ID = ' || p_issue_id);

EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK TO sp_before_issue;
        DBMS_OUTPUT.PUT_LINE('ISSUE_BOOK failed: ' || SQLERRM);
        RAISE;
END ISSUE_BOOK;
/

-- ============================================================================
-- PROCEDURE: RETURN_BOOK
-- Processes return, restores Available_Quantity, and assesses late fine if overdue
-- ============================================================================
CREATE OR REPLACE PROCEDURE RETURN_BOOK (
    p_issue_id       IN  BOOK_ISSUE.Issue_ID%TYPE,
    p_loan_days      IN  NUMBER DEFAULT 14,
    p_daily_fine     IN  NUMBER DEFAULT 2,
    p_fine_assessed  OUT FINE.Fine_Amount%TYPE
) AS
    v_book_id     BOOK_ISSUE.Book_ID%TYPE;
    v_issue_date  BOOK_ISSUE.Issue_Date%TYPE;
    v_return_date BOOK_ISSUE.Return_Date%TYPE;
    v_days_held   NUMBER;
BEGIN
    SAVEPOINT sp_before_return;
    p_fine_assessed := 0;

    -- 1. Lock the issue row and validate state
    BEGIN
        SELECT Book_ID, Issue_Date, Return_Date
        INTO v_book_id, v_issue_date, v_return_date
        FROM BOOK_ISSUE
        WHERE Issue_ID = p_issue_id
        FOR UPDATE;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20005, 'Invalid Issue_ID: Issue ' || p_issue_id || ' does not exist.');
    END;

    IF v_return_date IS NOT NULL THEN
        RAISE_APPLICATION_ERROR(-20006, 'Book issue ' || p_issue_id || ' has already been returned on ' || TO_CHAR(v_return_date, 'YYYY-MM-DD') || '.');
    END IF;

    -- 2. Mark issue as returned
    UPDATE BOOK_ISSUE
    SET Return_Date = SYSDATE
    WHERE Issue_ID = p_issue_id;

    -- 3. Restore available inventory
    UPDATE BOOK
    SET Available_Quantity = Available_Quantity + 1
    WHERE Book_ID = v_book_id;

    -- 4. Calculate and record overdue fine if beyond loan period
    v_days_held := TRUNC(SYSDATE) - TRUNC(v_issue_date);
    IF v_days_held > p_loan_days THEN
        p_fine_assessed := ROUND((v_days_held - p_loan_days) * p_daily_fine, 2);
        MERGE INTO FINE f
        USING (SELECT p_issue_id AS Issue_ID, p_fine_assessed AS Fine_Amount FROM DUAL) src
        ON (f.Issue_ID = src.Issue_ID)
        WHEN MATCHED THEN
            UPDATE SET f.Fine_Amount = src.Fine_Amount
        WHEN NOT MATCHED THEN
            INSERT (Issue_ID, Fine_Amount) VALUES (src.Issue_ID, src.Fine_Amount);
    END IF;

    COMMIT;
    DBMS_OUTPUT.PUT_LINE('Book returned successfully. Issue_ID = ' || p_issue_id || ', Fine = ' || p_fine_assessed);

EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK TO sp_before_return;
        DBMS_OUTPUT.PUT_LINE('RETURN_BOOK failed: ' || SQLERRM);
        RAISE;
END RETURN_BOOK;
/

-- ============================================================================
-- SAMPLE EXECUTION COMMANDS & EXPECTED OUTPUTS
-- ============================================================================
/*
SET SERVEROUTPUT ON;

-- 1) Valid Issue (Book_ID = 1 has qty 5, Member_ID = 2)
DECLARE
    v_new_issue_id NUMBER;
BEGIN
    ISSUE_BOOK(p_book_id => 1, p_member_id => 2, p_issue_id => v_new_issue_id);
    DBMS_OUTPUT.PUT_LINE('Created Issue ID: ' || v_new_issue_id);
END;
/
-- Expected Output:
--   Book issued successfully. Issue_ID = 8
--   Created Issue ID: 8
--   (BOOK.Available_Quantity for Book_ID 1 changes from 5 to 4)

-- 2) Attempt to Issue Out-of-Stock Book (Book_ID = 11 has qty 0)
DECLARE
    v_new_issue_id NUMBER;
BEGIN
    ISSUE_BOOK(p_book_id => 11, p_member_id => 2, p_issue_id => v_new_issue_id);
END;
/
-- Expected Output:
--   ORA-20001: Book 11 is currently unavailable (Available_Quantity = 0).

-- 3) Return a Book (Issue_ID = 4)
DECLARE
    v_fine NUMBER;
BEGIN
    RETURN_BOOK(p_issue_id => 4, p_loan_days => 14, p_daily_fine => 2, p_fine_assessed => v_fine);
    DBMS_OUTPUT.PUT_LINE('Assessed Fine: ' || v_fine);
END;
/
-- Expected Output:
--   Book returned successfully. Issue_ID = 4, Fine = 8
--   (BOOK.Available_Quantity for Book_ID 3 increments by 1)
*/
