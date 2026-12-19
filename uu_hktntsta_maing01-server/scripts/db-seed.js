"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { getPgPool, closePgPool } = require("../app/dao/db/pg-pool.js");

const SEED_USERS = [
  { id: "user-1", displayName: "Alice Nováková" },
  { id: "user-2", displayName: "Bob Dvořák" },
];

const SEED_ITEMS = [
  { id: "item-1", name: "Projektor Epson", total: 1 },
  { id: "item-2", name: "Notebook ThinkPad", total: 3 },
  { id: "item-3", name: "USB-C Dokovací stanice", total: 2 },
];

async function seed() {
  const pool = getPgPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS trial_users (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL CHECK (char_length(btrim(display_name)) > 0)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS trial_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
      total INTEGER NOT NULL CHECK (total > 0)
    );
  `);

  for (const user of SEED_USERS) {
    await pool.query(
      `INSERT INTO trial_users (id, display_name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`,
      [user.id, user.displayName]
    );
  }

  for (const item of SEED_ITEMS) {
    await pool.query(
      `INSERT INTO trial_items (id, name, total) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`,
      [item.id, item.name, item.total]
    );
  }

  console.log("PostgreSQL init & seed completed successfully.");
}

seed()
  .catch((err) => {
    console.error("Failed to seed PostgreSQL:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePgPool();
  });
