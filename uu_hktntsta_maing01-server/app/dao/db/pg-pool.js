"use strict";
const { Pool } = require("pg");

let pool = null;

function getPgPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("Missing DATABASE_URL environment variable.");
    }
    pool = new Pool({ connectionString });
  }
  return pool;
}

async function closePgPool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { getPgPool, closePgPool };
