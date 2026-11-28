-- ============================================================================
-- LIBRARY MANAGEMENT SYSTEM - ORACLE SAMPLE DATA
-- File: database/oracle/sample_data.sql
-- Tasks Covered:
--   Task 2: Insert at least 10 books and 10 members.
--   Task 3: Insert author records and book issue details (+ fine records).
-- ============================================================================

-- 1. INSERT AUTHORS (10 Authors)
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (1,  'Robert C. Martin');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (2,  'Martin Kleppmann');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (3,  'Thomas H. Cormen');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (4,  'Abraham Silberschatz');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (5,  'Eric Evans');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (6,  'Andrew Hunt');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (7,  'Joshua Bloch');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (8,  'Kyle Simpson');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (9,  'Erich Gamma');
INSERT INTO AUTHOR (Author_ID, Author_Name) VALUES (10, 'Ramez Elmasri');

-- 2. INSERT BOOKS (12 Books)
-- Note: Book 11 has Available_Quantity = 0 to demonstrate zero-availability trigger protection.
INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (1,  'Clean Code', 1, 'Prentice Hall', 42.50, 5);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (2,  'Clean Architecture', 1, 'Pearson', 39.99, 4);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (3,  'Designing Data-Intensive Applications', 2, 'O''Reilly Media', 54.00, 3);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (4,  'Introduction to Algorithms', 3, 'MIT Press', 89.50, 6);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (5,  'Database System Concepts', 4, 'McGraw-Hill', 76.00, 4);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (6,  'Domain-Driven Design', 5, 'Addison-Wesley', 58.00, 2);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (7,  'The Pragmatic Programmer', 6, 'Addison-Wesley', 47.00, 7);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (8,  'Effective Java', 7, 'Addison-Wesley', 49.95, 5);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (9,  'You Don''t Know JS Yet', 8, 'Independently Published', 29.99, 8);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (10, 'Design Patterns', 9, 'Addison-Wesley', 54.99, 3);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (11, 'Fundamentals of Database Systems', 10, 'Pearson', 72.00, 0);

INSERT INTO BOOK (Book_ID, Book_Name, Author_ID, Publisher, Price, Available_Quantity)
VALUES (12, 'Operating System Concepts', 4, 'Wiley', 68.50, 4);

-- 3. INSERT MEMBERS (10 Members)
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (1,  'Aarav Sharma',    '555-0101', 'aarav.sharma@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (2,  'Elena Rostova',   '555-0102', 'elena.rostova@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (3,  'Marcus Vance',    '555-0103', 'marcus.vance@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (4,  'Priya Nair',      '555-0104', 'priya.nair@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (5,  'Daniel Kim',      '555-0105', 'daniel.kim@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (6,  'Sophia Alverez',  '555-0106', 'sophia.alverez@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (7,  'Liam O''Connor',  '555-0107', 'liam.oconnor@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (8,  'Mei Lin',         '555-0108', 'mei.lin@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (9,  'Noah Takahashi',  '555-0109', 'noah.takahashi@library.edu');
INSERT INTO MEMBER (Member_ID, Member_Name, Phone, Email) VALUES (10, 'Claire Bennett',  '555-0110', 'claire.bennett@library.edu');

-- 4. INSERT BOOK ISSUES (Mix of returned and active pending returns)
-- Returned issues
INSERT INTO BOOK_ISSUE (Issue_ID, Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (1, 1, 1, SYSDATE - 25, SYSDATE - 8);

INSERT INTO BOOK_ISSUE (Issue_ID, Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (2, 4, 2, SYSDATE - 30, SYSDATE - 10);

INSERT INTO BOOK_ISSUE (Issue_ID, Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (3, 7, 3, SYSDATE - 22, SYSDATE - 4);

-- Active (pending return) issues
INSERT INTO BOOK_ISSUE (Issue_ID, Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (4, 3, 1, SYSDATE - 18, NULL);

INSERT INTO BOOK_ISSUE (Issue_ID, Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (5, 5, 4, SYSDATE - 6, NULL);

INSERT INTO BOOK_ISSUE (Issue_ID, Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (6, 8, 5, SYSDATE - 20, NULL);

INSERT INTO BOOK_ISSUE (Issue_ID, Book_ID, Member_ID, Issue_Date, Return_Date)
VALUES (7, 10, 6, SYSDATE - 3, NULL);

-- 5. INSERT FINES (Collected on returned overdue issues)
INSERT INTO FINE (Fine_ID, Issue_ID, Fine_Amount) VALUES (1, 1, 6.00);
INSERT INTO FINE (Fine_ID, Issue_ID, Fine_Amount) VALUES (2, 2, 12.00);
INSERT INTO FINE (Fine_ID, Issue_ID, Fine_Amount) VALUES (3, 3, 8.00);

-- Reset identity sequences past seeded max IDs so future inserts never collide
ALTER TABLE AUTHOR     MODIFY Author_ID GENERATED BY DEFAULT AS IDENTITY (START WITH 11);
ALTER TABLE BOOK       MODIFY Book_ID   GENERATED BY DEFAULT AS IDENTITY (START WITH 13);
ALTER TABLE MEMBER     MODIFY Member_ID GENERATED BY DEFAULT AS IDENTITY (START WITH 11);
ALTER TABLE BOOK_ISSUE MODIFY Issue_ID  GENERATED BY DEFAULT AS IDENTITY (START WITH 8);
ALTER TABLE FINE       MODIFY Fine_ID   GENERATED BY DEFAULT AS IDENTITY (START WITH 4);

COMMIT;
