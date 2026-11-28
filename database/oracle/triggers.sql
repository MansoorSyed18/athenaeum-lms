-- ============================================================================
-- LIBRARY MANAGEMENT SYSTEM - ORACLE PL/SQL TRIGGER
-- File: database/oracle/triggers.sql
-- Task Covered:
--   Task 12: Trigger to prevent issuing a book when Available_Quantity is zero.
--
-- Note on Trigger + Procedure Coordination:
--   This trigger ONLY validates that Available_Quantity > 0 BEFORE INSERT.
--   It does NOT decrement BOOK.Available_Quantity itself, ensuring that when
--   ISSUE_BOOK executes INSERT INTO BOOK_ISSUE followed by UPDATE BOOK, the
--   inventory is decremented exactly once (no double-decrementing).
-- ============================================================================

CREATE OR REPLACE TRIGGER TRG_PREVENT_ZERO_ISSUE
BEFORE INSERT ON BOOK_ISSUE
FOR EACH ROW
DECLARE
    v_avail_qty BOOK.Available_Quantity%TYPE;
BEGIN
    -- Only enforce stock check for new active issues (Return_Date IS NULL)
    IF :NEW.Return_Date IS NULL THEN
        SELECT Available_Quantity
        INTO v_avail_qty
        FROM BOOK
        WHERE Book_ID = :NEW.Book_ID;

        IF v_avail_qty <= 0 THEN
            RAISE_APPLICATION_ERROR(
                -20001,
                'Trigger Blocked Issue: Book_ID ' || :NEW.Book_ID || ' has Available_Quantity = 0.'
            );
        END IF;
    END IF;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        RAISE_APPLICATION_ERROR(
            -20002,
            'Trigger Blocked Issue: Book_ID ' || :NEW.Book_ID || ' does not exist.'
        );
END TRG_PREVENT_ZERO_ISSUE;
/

-- ============================================================================
-- SAMPLE EXECUTION & EXPECTED OUTPUT
-- ============================================================================
/*
-- Direct INSERT test on Book_ID = 11 (Available_Quantity = 0)
INSERT INTO BOOK_ISSUE (Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (11, 1, SYSDATE, NULL);

-- Expected Output:
--   ORA-20001: Trigger Blocked Issue: Book_ID 11 has Available_Quantity = 0.
--   ORA-06512: at "TRG_PREVENT_ZERO_ISSUE", line 12
--   ORA-04088: error during execution of trigger 'TRG_PREVENT_ZERO_ISSUE'
*/
