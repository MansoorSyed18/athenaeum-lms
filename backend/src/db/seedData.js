const daysAgo = (days) => {
  const date = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return date.toISOString();
};

export function createInitialSeedData() {
  return {
    counters: {
      author: 11,
      book: 13,
      member: 11,
      issue: 8,
      fine: 4,
    },
    authors: [
      { authorId: 1, authorName: "Robert C. Martin" },
      { authorId: 2, authorName: "Martin Kleppmann" },
      { authorId: 3, authorName: "Thomas H. Cormen" },
      { authorId: 4, authorName: "Abraham Silberschatz" },
      { authorId: 5, authorName: "Eric Evans" },
      { authorId: 6, authorName: "Andrew Hunt" },
      { authorId: 7, authorName: "Joshua Bloch" },
      { authorId: 8, authorName: "Kyle Simpson" },
      { authorId: 9, authorName: "Erich Gamma" },
      { authorId: 10, authorName: "Ramez Elmasri" },
    ],
    books: [
      { bookId: 1, bookName: "Clean Code", authorId: 1, publisher: "Prentice Hall", price: 42.5, availableQuantity: 5 },
      { bookId: 2, bookName: "Clean Architecture", authorId: 1, publisher: "Pearson", price: 39.99, availableQuantity: 4 },
      { bookId: 3, bookName: "Designing Data-Intensive Applications", authorId: 2, publisher: "O'Reilly Media", price: 54.0, availableQuantity: 3 },
      { bookId: 4, bookName: "Introduction to Algorithms", authorId: 3, publisher: "MIT Press", price: 89.5, availableQuantity: 6 },
      { bookId: 5, bookName: "Database System Concepts", authorId: 4, publisher: "McGraw-Hill", price: 76.0, availableQuantity: 4 },
      { bookId: 6, bookName: "Domain-Driven Design", authorId: 5, publisher: "Addison-Wesley", price: 58.0, availableQuantity: 2 },
      { bookId: 7, bookName: "The Pragmatic Programmer", authorId: 6, publisher: "Addison-Wesley", price: 47.0, availableQuantity: 7 },
      { bookId: 8, bookName: "Effective Java", authorId: 7, publisher: "Addison-Wesley", price: 49.95, availableQuantity: 5 },
      { bookId: 9, bookName: "You Don't Know JS Yet", authorId: 8, publisher: "Independently Published", price: 29.99, availableQuantity: 8 },
      { bookId: 10, bookName: "Design Patterns", authorId: 9, publisher: "Addison-Wesley", price: 54.99, availableQuantity: 3 },
      { bookId: 11, bookName: "Fundamentals of Database Systems", authorId: 10, publisher: "Pearson", price: 72.0, availableQuantity: 0 },
      { bookId: 12, bookName: "Operating System Concepts", authorId: 4, publisher: "Wiley", price: 68.5, availableQuantity: 4 },
    ],
    members: [
      { memberId: 1, memberName: "Aarav Sharma", phone: "555-0101", email: "aarav.sharma@library.edu" },
      { memberId: 2, memberName: "Elena Rostova", phone: "555-0102", email: "elena.rostova@library.edu" },
      { memberId: 3, memberName: "Marcus Vance", phone: "555-0103", email: "marcus.vance@library.edu" },
      { memberId: 4, memberName: "Priya Nair", phone: "555-0104", email: "priya.nair@library.edu" },
      { memberId: 5, memberName: "Daniel Kim", phone: "555-0105", email: "daniel.kim@library.edu" },
      { memberId: 6, memberName: "Sophia Alverez", phone: "555-0106", email: "sophia.alverez@library.edu" },
      { memberId: 7, memberName: "Liam O'Connor", phone: "555-0107", email: "liam.oconnor@library.edu" },
      { memberId: 8, memberName: "Mei Lin", phone: "555-0108", email: "mei.lin@library.edu" },
      { memberId: 9, memberName: "Noah Takahashi", phone: "555-0109", email: "noah.takahashi@library.edu" },
      { memberId: 10, memberName: "Claire Bennett", phone: "555-0110", email: "claire.bennett@library.edu" },
    ],
    issues: [
      { issueId: 1, bookId: 1, memberId: 1, issueDate: daysAgo(25), returnDate: daysAgo(8) },
      { issueId: 2, bookId: 4, memberId: 2, issueDate: daysAgo(30), returnDate: daysAgo(10) },
      { issueId: 3, bookId: 7, memberId: 3, issueDate: daysAgo(22), returnDate: daysAgo(4) },
      { issueId: 4, bookId: 3, memberId: 1, issueDate: daysAgo(18), returnDate: null },
      { issueId: 5, bookId: 5, memberId: 4, issueDate: daysAgo(6), returnDate: null },
      { issueId: 6, bookId: 8, memberId: 5, issueDate: daysAgo(20), returnDate: null },
      { issueId: 7, bookId: 10, memberId: 6, issueDate: daysAgo(3), returnDate: null },
    ],
    fines: [
      { fineId: 1, issueId: 1, fineAmount: 6.0 },
      { fineId: 2, issueId: 2, fineAmount: 12.0 },
      { fineId: 3, issueId: 3, fineAmount: 8.0 },
    ],
  };
}
