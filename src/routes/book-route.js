import { createBook, deleteBook, getAllBooks, getBookByID, updateBook } from "../handlers/book-handler.js";

export default [
  { method: "GET", path: "/books", options: getAllBooks },
  { method: "GET", path: "/books/{id}", options: getBookByID },
  { method: "POST", path: "/books", options: createBook },
  { method: "PUT", path: "/books/{id}", options: updateBook },
  { method: "DELETE", path: "/books/{id}", options: deleteBook },
];
