import Joi from "joi";
import pool from "../config/mysql.js";
import { nanoid } from "nanoid";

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

    let sql = "SELECT id, name, publisher FROM books";
    const params = [];
    const conditions = [];

    if (name) {
      conditions.push("LOWER(name) LIKE LOWER(?)");
      params.push(`%${name}%`);
    }

    if (reading !== undefined) {
      const readingValue = reading === "1" || reading === 1 ? 1 : 0;
      conditions.push("reading = ?");
      params.push(readingValue);
    }

    if (finished !== undefined) {
      const finishedValue = finished === "1" || finished === 1 ? 1 : 0;
      if (finishedValue === 1) {
        conditions.push("readPage = pageCount AND readPage > 0");
      } else {
        conditions.push("(readPage < pageCount OR readPage = 0)");
      }
    }

    if (conditions.length > 0) {
      sql += " WHERE " + conditions.join(" AND ");
    }

    try {
      const [rows] = await pool.query(sql, params);

      return h.response({
        status: "success",
        data: {
          books: rows
        }
      }).code(200);
    } catch (error) {
      console.error("DB Error:", error);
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
      const [rows] = await pool.query("SELECT * FROM books WHERE id = ?", [id]);
      if (rows.length === 0) {
        return h
          .response({
            status: "fail",
            message: "Buku tidak ditemukan"
          })
          .code(404);
      }
      return h.response({
        status: "success",
        data: {
          book: {
            id: rows[0].id,
            name: rows[0].name,
            author: rows[0].author,
            summary: rows[0].summary,
            publisher: rows[0].publisher,
            year: rows[0].year,
            pageCount: rows[0].pageCount,
            readPage: rows[0].readPage,
            reading: Boolean(rows[0].reading),
            finished: Boolean(rows[0].finished),
            insertedAt: rows[0].insertedAt,
            updatedAt: rows[0].updatedAt,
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

    const finished = readPage === pageCount;

    try {
      const id = nanoid();
      const [result] = await pool.query(
        "INSERT INTO books (id, name, year, author, summary, publisher, pageCount, readPage, reading, finished) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [id, name, year, author, summary, publisher, pageCount, readPage, reading, finished]
      );

      return h.response({
        status: "success",
        message: "Buku berhasil ditambahkan",
        data: {
          bookId: id
        }
      }).code(201);
    } catch (error) {
      console.error("Create book error:", error);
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
      const [check] = await pool.query("SELECT * FROM books WHERE id = ?", [id]);
      if (check.length === 0) {
        return h
          .response({
            status: "fail",
            message: "Gagal memperbarui buku. Id tidak ditemukan",
          })
          .code(404);
      }

      const finished = readPage === pageCount ? 1 : 0;
      // const updatedAt = new Date().toISOString();

      await pool.query(
        `UPDATE books SET name=?, year=?, author=?, summary=?, publisher=?, 
         pageCount=?, readPage=?, reading=?, finished=? WHERE id=?`,
        [
          name,
          year,
          author,
          summary,
          publisher,
          pageCount,
          readPage,
          reading,
          finished,
          // updatedAt,
          id,
        ]
      );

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
      const [rows] = await pool.query("SELECT * FROM books WHERE id = ?", [id]);
      if (rows.length === 0) {
        return h.response({
          status: "fail",
          message: "Buku gagal dihapus. Id tidak ditemukan"
        }).code(404);
      }

      await pool.query("DELETE FROM books WHERE id = ?", [id]);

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
