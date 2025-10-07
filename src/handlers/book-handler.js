import Joi from "joi";
import { nanoid } from "nanoid";
import { books } from "../config/book-data.js";

const now = () => new Date().toISOString();

export const getAllBooks = {
  validate: {
    query: Joi.object({
      name: Joi.string().optional(),
      reading: Joi.alternatives()
        .try(Joi.number().valid(0, 1), Joi.string().valid("0", "1"))
        .optional(),
      finished: Joi.alternatives()
        .try(Joi.number().valid(0, 1), Joi.string().valid("0", "1"))
        .optional()
    })
  },
  handler: async (req, h) => {
    const { name, reading, finished } = req.query;
    try {
      let filtered = [...books];

      if (name) {
        const searchTerm = name.toLowerCase();
        filtered = filtered.filter(book => book.name.toLowerCase().includes(searchTerm));
      }

      if (reading !== undefined) {
        const readingValue = reading === "1" || reading === 1 ? 1 : 0;
        filtered = filtered.filter(book => book.reading === readingValue);
      }

      if (finished !== undefined) {
        const finishedValue = finished === "1" || finished === 1 ? 1 : 0;
        if (finishedValue === 1) {
          filtered = filtered.filter(book => book.readPage === book.pageCount && book.readPage > 0);
        } else {
          filtered = filtered.filter(book => book.readPage < book.pageCount || book.readPage === 0);
        }
      }


      const result = filtered.map(({ id, name, publisher }) => ({ id, name, publisher }));

      return h.response({
        status: "success",
        data: {
          books: result
        }
      }).code(200);
    } catch (error) {
      return h.response({
        status: "fail",
        message: "Internal Server Error"
      }).code(500);
    }
  }
};


export const getBookByID = {
  validate: {
    params: Joi.object({
      id: Joi.string().required(),
    }),
  },
  handler: async (req, h) => {
    const { id } = req.params;
    try {

      const book = books.find(b => b.id === id);

      if (!book) {
        return h.response({
          status: "fail",
          message: "Buku tidak ditemukan"
        }).code(404);
      }
      return h.response({
        status: "success",
        data: {
          book: {
            id: book.id,
            name: book.name,
            author: book.author,
            summary: book.summary,
            publisher: book.publisher,
            year: book.year,
            pageCount: book.pageCount,
            readPage: book.readPage,
            reading: Boolean(book.reading),
            finished: Boolean(book.finished),
            insertedAt: book.insertedAt,
            updatedAt: book.updatedAt,
          }
        }
      })
        .code(200);
    } catch (error) {
      return h
        .response({
          status: "fail",
          message: "Internal Server Error"
        })
        .code(500);
    }
  }
}

export const createBook = {
  validate: {
    payload: Joi.object({
      name: Joi.string().min(3).max(255).required().messages({
        "any.required": "Gagal menambahkan buku. Mohon isi nama buku",
        "string.empty": "Gagal menambahkan buku. Mohon isi nama buku",
      }),
      year: Joi.number().integer().min(0).max(new Date().getFullYear()).required().messages({
        "any.required": "Gagal menambahkan buku. Mohon isi tahun terbit buku",
        "number.base": "Gagal menambahkan buku. Tahun harus berupa angka",
      }),
      author: Joi.string().min(3).max(100).required().messages({
        "any.required": "Gagal menambahkan buku. Mohon isi nama penulis",
        "string.empty": "Gagal menambahkan buku. Mohon isi nama penulis",
      }),
      summary: Joi.string().optional(),
      publisher: Joi.string().min(3).max(100).required().messages({
        "any.required": "Gagal menambahkan buku. Mohon isi nama publisher",
        "string.empty": "Gagal menambahkan buku. Mohon isi nama publisher",
      }),
      pageCount: Joi.number().integer().min(0).required().messages({
        "any.required": "Gagal menambahkan buku. Mohon isi jumlah halaman buku",
      }),
      readPage: Joi.number().integer().min(0).required().messages({
        "any.required": "Gagal menambahkan buku. Mohon isi jumlah halaman yang telah dibaca",
      }),
      reading: Joi.boolean().default(false).optional(),
    }).custom((value, helpers) => {
      if (value.readPage > value.pageCount) {
        return helpers.error("any.invalidReadPage");
      }
      return value;
    }).messages({
      "any.invalidReadPage": "Gagal menambahkan buku. readPage tidak boleh lebih besar dari pageCount",
    }),
    failAction: (req, h, err) => {
      const message = err?.details?.[0]?.message || "Gagal menambahkan buku";
      return h.response({
        status: "fail",
        message,
      }).code(400).takeover();
    },
  },
  handler: async (req, h) => {
    const { name, year, author, summary, publisher, pageCount, readPage, reading } = req.payload;

    const finished = readPage === pageCount ? 1 : 0;
    const id = nanoid();
    const nowStr = now();

    try {
      const newBook = {
        id,
        name,
        year,
        author,
        summary,
        publisher,
        pageCount,
        readPage,
        reading: reading ? 1 : 0,
        finished,
        insertedAt: nowStr,
        updatedAt: nowStr,
      };

      books.push(newBook);

      return h.response({
        status: "success",
        message: "Buku berhasil ditambahkan",
        data: {
          bookId: id
        }
      }).code(201);
    } catch (error) {
      return h.response({
        status: "fail",
        message: "Internal Server Error"
      }).code(500);
    }
  }
}

export const updateBook = {
  validate: {
    payload: Joi.object({
      name: Joi.string()
        .min(1)
        .required()
        .messages({
          "any.required": "Gagal memperbarui buku. Mohon isi nama buku",
          "string.empty": "Gagal memperbarui buku. Mohon isi nama buku",
        }),
      year: Joi.number().integer().min(0).max(new Date().getFullYear()).optional(),
      author: Joi.string().min(1).optional(),
      summary: Joi.string().optional(),
      publisher: Joi.string().min(1).optional(),
      pageCount: Joi.number().integer().min(0).optional(),
      readPage: Joi.number().integer().min(0).optional(),
      reading: Joi.boolean().optional(),
    })
      .custom((value, helpers) => {
        if (value.readPage > value.pageCount) {
          return helpers.error("any.invalidReadPage");
        }
        return value;
      })
      .messages({
        "any.invalidReadPage": "Gagal memperbarui buku. readPage tidak boleh lebih besar dari pageCount",
      }),
    failAction: (req, h, err) => {
      const message =
        err?.details?.[0]?.message ||
        "Gagal memperbarui buku. Mohon isi nama buku";
      return h
        .response({
          status: "fail",
          message,
        })
        .code(400)
        .takeover();
    },
  },
  handler: async (req, h) => {
    const { id } = req.params;
    const {
      name,
      year,
      author,
      summary,
      publisher,
      pageCount,
      readPage,
      reading,
    } = req.payload;

    try {
      const bookIndex = books.findIndex(b => b.id === id);

      if (bookIndex === -1) {
        return h.response({
          status: "fail",
          message: "Gagal memperbarui buku. Id tidak ditemukan"
        }).code(404);
      }

      const oldBook = books[bookIndex];
      const finished = readPage === pageCount ? 1 : 0;

      const updatedBook = {
        ...oldBook,
        name,
        year: year ?? oldBook.year,
        author: author ?? oldBook.author,
        summary: summary ?? oldBook.summary,
        publisher: publisher ?? oldBook.publisher,
        pageCount: pageCount ?? oldBook.pageCount,
        readPage: readPage ?? oldBook.readPage,
        reading: reading !== undefined ? (reading ? 1 : 0) : oldBook.reading,
        finished,
        updatedAt: now(),
      };

      books[bookIndex] = updatedBook;

      return h
        .response({
          status: "success",
          message: "Buku berhasil diperbarui",
        })
        .code(200);
    } catch (error) {
      console.error('UPDATE ERROR:', error.message);
      return h
        .response({
          status: "error",
          message: "Gagal memperbarui buku",
        })
        .code(500);
    }
  },
};


export const deleteBook = {
  validate: {
    params: Joi.object({
      id: Joi.string().required(),
    })
  },
  handler: async (req, h) => {
    const { id } = req.params;

    try {
      const bookIndex = books.findIndex(b => b.id === id);

      if (bookIndex === -1) {
        return h.response({
          status: "fail",
          message: "Buku gagal dihapus. Id tidak ditemukan"
        }).code(404);
      }

      books.splice(bookIndex, 1);

      return h.response({
        status: "success",
        message: "Buku berhasil dihapus"
      }).code(200);
    } catch (error) {
      console.error("Delete book error:", error);
      return h.response({
        status: "fail",
        message: "Internal Server Error"
      }).code(500);
    }
  }
}
