/**
 * ============================================================================
 * LIBRARY MANAGEMENT SYSTEM - MONGODB OPERATIONS
 * File: database/mongodb/operations.js
 * Database: LibraryDB
 *
 * Covers all 11 required MongoDB CRUD, projection, sorting, limit, and
 * aggregation tasks with comments and expected outputs.
 *
 * Execution (mongosh):
 *   mongosh "mongodb://127.0.0.1:27017/LibraryDB" database/mongodb/operations.js
 * ============================================================================
 */

use("LibraryDB");

// Look up an existing author ObjectId so new inserts maintain valid references
const martinAuthor = db.authors.findOne({ author_name: "Robert C. Martin" });
const evansAuthor = db.authors.findOne({ author_name: "Eric Evans" });

// ----------------------------------------------------------------------------
// TASK 1: Insert one book using insertOne()
// ----------------------------------------------------------------------------
const insertOneRes = db.books.insertOne({
  book_id: 101,
  book_name: "Refactoring",
  author_id: martinAuthor ? martinAuthor._id : new ObjectId(),
  author_name: "Robert C. Martin",
  publisher: "Addison-Wesley",
  price: 49.0,
  available_quantity: 4,
  created_at: new Date(),
});
print("=== Task 1: insertOne() ===");
printjson(insertOneRes);
// Expected Output: { acknowledged: true, insertedId: ObjectId("...") }

// ----------------------------------------------------------------------------
// TASK 2: Insert multiple books using insertMany()
// ----------------------------------------------------------------------------
const insertManyRes = db.books.insertMany([
  {
    book_id: 102,
    book_name: "Working Effectively with Legacy Code",
    author_id: martinAuthor ? martinAuthor._id : new ObjectId(),
    author_name: "Robert C. Martin",
    publisher: "Prentice Hall",
    price: 44.5,
    available_quantity: 3,
    created_at: new Date(),
  },
  {
    book_id: 103,
    book_name: "Implementing Domain-Driven Design",
    author_id: evansAuthor ? evansAuthor._id : new ObjectId(),
    author_name: "Eric Evans",
    publisher: "Addison-Wesley",
    price: 52.0,
    available_quantity: 0,
    created_at: new Date(),
  },
]);
print("=== Task 2: insertMany() ===");
printjson(insertManyRes);
// Expected Output: { acknowledged: true, insertedIds: { '0': ObjectId("..."), '1': ObjectId("...") } }

// ----------------------------------------------------------------------------
// TASK 3: Retrieve all books using find()
// ----------------------------------------------------------------------------
print("=== Task 3: find() all books ===");
const allBooks = db.books.find({}).toArray();
print("Total books found: " + allBooks.length);
printjson(allBooks.slice(0, 3));

// ----------------------------------------------------------------------------
// TASK 4: Find books by a particular author
// ----------------------------------------------------------------------------
print("=== Task 4: Find books by author 'Robert C. Martin' ===");
const booksByAuthor = db.books
  .find({ author_name: "Robert C. Martin" })
  .toArray();
printjson(booksByAuthor);

// ----------------------------------------------------------------------------
// TASK 5: Retrieve books with available quantity greater than zero
// ----------------------------------------------------------------------------
print("=== Task 5: Available books (available_quantity > 0) ===");
const availableBooks = db.books
  .find({ available_quantity: { $gt: 0 } })
  .toArray();
print("Available book count: " + availableBooks.length);

// ----------------------------------------------------------------------------
// TASK 6: Update book details using updateOne() and updateMany()
// ----------------------------------------------------------------------------
print("=== Task 6a: updateOne() price & quantity ===");
const updateOneRes = db.books.updateOne(
  { book_name: "Refactoring" },
  { $set: { price: 46.0 }, $inc: { available_quantity: 2 } }
);
printjson(updateOneRes);
// Expected Output: { acknowledged: true, matchedCount: 1, modifiedCount: 1 }

print("=== Task 6b: updateMany() apply 5% discount to Addison-Wesley titles ===");
const updateManyRes = db.books.updateMany(
  { publisher: "Addison-Wesley" },
  { $mul: { price: 0.95 } }
);
printjson(updateManyRes);

// ----------------------------------------------------------------------------
// TASK 7: Delete book records using deleteOne() and deleteMany()
// ----------------------------------------------------------------------------
print("=== Task 7a: deleteOne() temporary book ===");
const deleteOneRes = db.books.deleteOne({ book_id: 101 });
printjson(deleteOneRes);
// Expected Output: { acknowledged: true, deletedCount: 1 }

print("=== Task 7b: deleteMany() remaining demo books (book_id >= 102) ===");
const deleteManyRes = db.books.deleteMany({ book_id: { $gte: 102 } });
printjson(deleteManyRes);
// Expected Output: { acknowledged: true, deletedCount: 2 }

// ----------------------------------------------------------------------------
// TASK 8: Sort books based on price using sort() (descending & ascending)
// ----------------------------------------------------------------------------
print("=== Task 8: Sort books by price descending ===");
const sortedByPrice = db.books
  .find({}, { _id: 0, book_name: 1, price: 1 })
  .sort({ price: -1 })
  .toArray();
printjson(sortedByPrice);

// ----------------------------------------------------------------------------
// TASK 9: Display selected book details using projection
// ----------------------------------------------------------------------------
print("=== Task 9: Projection (book_name, author_name, price, available_quantity) ===");
const projectedBooks = db.books
  .find(
    {},
    {
      _id: 0,
      book_name: 1,
      author_name: 1,
      price: 1,
      available_quantity: 1,
    }
  )
  .toArray();
printjson(projectedBooks);

// ----------------------------------------------------------------------------
// TASK 10: Retrieve the first five books using limit()
// ----------------------------------------------------------------------------
print("=== Task 10: First 5 books using limit(5) ===");
const firstFiveBooks = db.books
  .find({}, { _id: 0, book_id: 1, book_name: 1, publisher: 1 })
  .sort({ book_id: 1 })
  .limit(5)
  .toArray();
printjson(firstFiveBooks);

// ----------------------------------------------------------------------------
// TASK 11: Author-wise book counting using aggregate() and $group
// ----------------------------------------------------------------------------
print("=== Task 11: Author-wise book count using aggregate() and $group ===");
const authorStats = db.books
  .aggregate([
    {
      $group: {
        _id: "$author_name",
        total_titles: { $sum: 1 },
        total_available_copies: { $sum: "$available_quantity" },
        avg_price: { $avg: "$price" },
      },
    },
    {
      $project: {
        _id: 0,
        author_name: "$_id",
        total_titles: 1,
        total_available_copies: 1,
        avg_price: { $round: ["$avg_price", 2] },
      },
    },
    { $sort: { total_titles: -1, author_name: 1 } },
  ])
  .toArray();
printjson(authorStats);

/*
 * Expected Output (for Task 11):
 * [
 *   { "total_titles": 2, "total_available_copies": 8, "avg_price": 72.25, "author_name": "Abraham Silberschatz" },
 *   { "total_titles": 2, "total_available_copies": 9, "avg_price": 41.25, "author_name": "Robert C. Martin" },
 *   ...
 * ]
 */
