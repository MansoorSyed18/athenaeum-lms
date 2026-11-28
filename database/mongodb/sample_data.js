/**
 * ============================================================================
 * LIBRARY MANAGEMENT SYSTEM - MONGODB SAMPLE DATA
 * File: database/mongodb/sample_data.js
 * Database: LibraryDB
 * Collections: authors, books, members, book_issues
 *
 * Execution (mongosh):
 *   mongosh "mongodb://127.0.0.1:27017/LibraryDB" database/mongodb/sample_data.js
 * ============================================================================
 */

use("LibraryDB");

// Clear collections for an idempotent seed
db.book_issues.drop();
db.books.drop();
db.members.drop();
db.authors.drop();

// Pre-generate deterministic ObjectIds for relational consistency
const authorIds = {
  martin: new ObjectId(),
  kleppmann: new ObjectId(),
  cormen: new ObjectId(),
  silberschatz: new ObjectId(),
  evans: new ObjectId(),
  hunt: new ObjectId(),
  bloch: new ObjectId(),
  simpson: new ObjectId(),
  gamma: new ObjectId(),
  elmasri: new ObjectId(),
};

const bookIds = {
  cleanCode: new ObjectId(),
  cleanArch: new ObjectId(),
  ddia: new ObjectId(),
  clrs: new ObjectId(),
  dbConcepts: new ObjectId(),
  ddd: new ObjectId(),
  pragmatic: new ObjectId(),
  effectiveJava: new ObjectId(),
  ydkjs: new ObjectId(),
  designPatterns: new ObjectId(),
  fundamentalsDb: new ObjectId(),
  osConcepts: new ObjectId(),
};

const memberIds = {
  aarav: new ObjectId(),
  elena: new ObjectId(),
  marcus: new ObjectId(),
  priya: new ObjectId(),
  daniel: new ObjectId(),
  sophia: new ObjectId(),
  liam: new ObjectId(),
  mei: new ObjectId(),
  noah: new ObjectId(),
  claire: new ObjectId(),
};

// 1. Seed Authors (10 documents)
const authorsResult = db.authors.insertMany([
  { _id: authorIds.martin, author_id: 1, author_name: "Robert C. Martin", created_at: new Date() },
  { _id: authorIds.kleppmann, author_id: 2, author_name: "Martin Kleppmann", created_at: new Date() },
  { _id: authorIds.cormen, author_id: 3, author_name: "Thomas H. Cormen", created_at: new Date() },
  { _id: authorIds.silberschatz, author_id: 4, author_name: "Abraham Silberschatz", created_at: new Date() },
  { _id: authorIds.evans, author_id: 5, author_name: "Eric Evans", created_at: new Date() },
  { _id: authorIds.hunt, author_id: 6, author_name: "Andrew Hunt", created_at: new Date() },
  { _id: authorIds.bloch, author_id: 7, author_name: "Joshua Bloch", created_at: new Date() },
  { _id: authorIds.simpson, author_id: 8, author_name: "Kyle Simpson", created_at: new Date() },
  { _id: authorIds.gamma, author_id: 9, author_name: "Erich Gamma", created_at: new Date() },
  { _id: authorIds.elmasri, author_id: 10, author_name: "Ramez Elmasri", created_at: new Date() },
]);

// 2. Seed Books (12 documents with ObjectId references to authors)
const booksResult = db.books.insertMany([
  {
    _id: bookIds.cleanCode,
    book_id: 1,
    book_name: "Clean Code",
    author_id: authorIds.martin,
    author_name: "Robert C. Martin",
    publisher: "Prentice Hall",
    price: 42.5,
    available_quantity: 5,
    created_at: new Date(),
  },
  {
    _id: bookIds.cleanArch,
    book_id: 2,
    book_name: "Clean Architecture",
    author_id: authorIds.martin,
    author_name: "Robert C. Martin",
    publisher: "Pearson",
    price: 39.99,
    available_quantity: 4,
    created_at: new Date(),
  },
  {
    _id: bookIds.ddia,
    book_id: 3,
    book_name: "Designing Data-Intensive Applications",
    author_id: authorIds.kleppmann,
    author_name: "Martin Kleppmann",
    publisher: "O'Reilly Media",
    price: 54.0,
    available_quantity: 3,
    created_at: new Date(),
  },
  {
    _id: bookIds.clrs,
    book_id: 4,
    book_name: "Introduction to Algorithms",
    author_id: authorIds.cormen,
    author_name: "Thomas H. Cormen",
    publisher: "MIT Press",
    price: 89.5,
    available_quantity: 6,
    created_at: new Date(),
  },
  {
    _id: bookIds.dbConcepts,
    book_id: 5,
    book_name: "Database System Concepts",
    author_id: authorIds.silberschatz,
    author_name: "Abraham Silberschatz",
    publisher: "McGraw-Hill",
    price: 76.0,
    available_quantity: 4,
    created_at: new Date(),
  },
  {
    _id: bookIds.ddd,
    book_id: 6,
    book_name: "Domain-Driven Design",
    author_id: authorIds.evans,
    author_name: "Eric Evans",
    publisher: "Addison-Wesley",
    price: 58.0,
    available_quantity: 2,
    created_at: new Date(),
  },
  {
    _id: bookIds.pragmatic,
    book_id: 7,
    book_name: "The Pragmatic Programmer",
    author_id: authorIds.hunt,
    author_name: "Andrew Hunt",
    publisher: "Addison-Wesley",
    price: 47.0,
    available_quantity: 7,
    created_at: new Date(),
  },
  {
    _id: bookIds.effectiveJava,
    book_id: 8,
    book_name: "Effective Java",
    author_id: authorIds.bloch,
    author_name: "Joshua Bloch",
    publisher: "Addison-Wesley",
    price: 49.95,
    available_quantity: 5,
    created_at: new Date(),
  },
  {
    _id: bookIds.ydkjs,
    book_id: 9,
    book_name: "You Don't Know JS Yet",
    author_id: authorIds.simpson,
    author_name: "Kyle Simpson",
    publisher: "Independently Published",
    price: 29.99,
    available_quantity: 8,
    created_at: new Date(),
  },
  {
    _id: bookIds.designPatterns,
    book_id: 10,
    book_name: "Design Patterns",
    author_id: authorIds.gamma,
    author_name: "Erich Gamma",
    publisher: "Addison-Wesley",
    price: 54.99,
    available_quantity: 3,
    created_at: new Date(),
  },
  {
    _id: bookIds.fundamentalsDb,
    book_id: 11,
    book_name: "Fundamentals of Database Systems",
    author_id: authorIds.elmasri,
    author_name: "Ramez Elmasri",
    publisher: "Pearson",
    price: 72.0,
    available_quantity: 0,
    created_at: new Date(),
  },
  {
    _id: bookIds.osConcepts,
    book_id: 12,
    book_name: "Operating System Concepts",
    author_id: authorIds.silberschatz,
    author_name: "Abraham Silberschatz",
    publisher: "Wiley",
    price: 68.5,
    available_quantity: 4,
    created_at: new Date(),
  },
]);

// 3. Seed Members (10 documents)
const membersResult = db.members.insertMany([
  { _id: memberIds.aarav, member_id: 1, member_name: "Aarav Sharma", phone: "555-0101", email: "aarav.sharma@library.edu" },
  { _id: memberIds.elena, member_id: 2, member_name: "Elena Rostova", phone: "555-0102", email: "elena.rostova@library.edu" },
  { _id: memberIds.marcus, member_id: 3, member_name: "Marcus Vance", phone: "555-0103", email: "marcus.vance@library.edu" },
  { _id: memberIds.priya, member_id: 4, member_name: "Priya Nair", phone: "555-0104", email: "priya.nair@library.edu" },
  { _id: memberIds.daniel, member_id: 5, member_name: "Daniel Kim", phone: "555-0105", email: "daniel.kim@library.edu" },
  { _id: memberIds.sophia, member_id: 6, member_name: "Sophia Alverez", phone: "555-0106", email: "sophia.alverez@library.edu" },
  { _id: memberIds.liam, member_id: 7, member_name: "Liam O'Connor", phone: "555-0107", email: "liam.oconnor@library.edu" },
  { _id: memberIds.mei, member_id: 8, member_name: "Mei Lin", phone: "555-0108", email: "mei.lin@library.edu" },
  { _id: memberIds.noah, member_id: 9, member_name: "Noah Takahashi", phone: "555-0109", email: "noah.takahashi@library.edu" },
  { _id: memberIds.claire, member_id: 10, member_name: "Claire Bennett", phone: "555-0110", email: "claire.bennett@library.edu" },
]);

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

// 4. Seed Book Issues (7 documents with ObjectId references + fine_amount)
const issuesResult = db.book_issues.insertMany([
  {
    issue_id: 1,
    book_id: bookIds.cleanCode,
    member_id: memberIds.aarav,
    issue_date: daysAgo(25),
    return_date: daysAgo(8),
    fine_amount: 6.0,
  },
  {
    issue_id: 2,
    book_id: bookIds.clrs,
    member_id: memberIds.elena,
    issue_date: daysAgo(30),
    return_date: daysAgo(10),
    fine_amount: 12.0,
  },
  {
    issue_id: 3,
    book_id: bookIds.pragmatic,
    member_id: memberIds.marcus,
    issue_date: daysAgo(22),
    return_date: daysAgo(4),
    fine_amount: 8.0,
  },
  {
    issue_id: 4,
    book_id: bookIds.ddia,
    member_id: memberIds.aarav,
    issue_date: daysAgo(18),
    return_date: null,
    fine_amount: 0,
  },
  {
    issue_id: 5,
    book_id: bookIds.dbConcepts,
    member_id: memberIds.priya,
    issue_date: daysAgo(6),
    return_date: null,
    fine_amount: 0,
  },
  {
    issue_id: 6,
    book_id: bookIds.effectiveJava,
    member_id: memberIds.daniel,
    issue_date: daysAgo(20),
    return_date: null,
    fine_amount: 0,
  },
  {
    issue_id: 7,
    book_id: bookIds.designPatterns,
    member_id: memberIds.sophia,
    issue_date: daysAgo(3),
    return_date: null,
    fine_amount: 0,
  },
]);

// Create indexes for fast search and integrity
db.authors.createIndex({ author_name: 1 }, { unique: true });
db.books.createIndex({ author_id: 1 });
db.books.createIndex({ book_name: 1 });
db.members.createIndex({ email: 1 }, { unique: true });
db.book_issues.createIndex({ book_id: 1, member_id: 1 });

printjson({
  authorsInserted: Object.keys(authorsResult.insertedIds).length,
  booksInserted: Object.keys(booksResult.insertedIds).length,
  membersInserted: Object.keys(membersResult.insertedIds).length,
  issuesInserted: Object.keys(issuesResult.insertedIds).length,
});

/*
 * Expected Output:
 * {
 *   "authorsInserted": 10,
 *   "booksInserted": 12,
 *   "membersInserted": 10,
 *   "issuesInserted": 7
 * }
 */
