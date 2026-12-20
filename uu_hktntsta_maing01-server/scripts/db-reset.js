"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { getPgPool, closePgPool } = require("../app/dao/db/pg-pool.js");
const { getMongoDb, closeMongoClient } = require("../app/dao/db/mongo-client.js");
const { seed } = require("./db-seed.js");

const COLLECTION_NAME = "trial_loans";

async function reset() {
  const db = await getMongoDb();
  const deleteResult = await db.collection(COLLECTION_NAME).deleteMany({});
  console.log(`Cleared ${deleteResult.deletedCount} documents from MongoDB collection ${COLLECTION_NAME}.`);

  await seed();

  const pool = getPgPool();
  const updateResult = await pool.query("UPDATE trial_items SET reserved_count = 0");
  console.log(`Reset reserved_count = 0 for ${updateResult.rowCount} items in PostgreSQL.`);
}

if (require.main === module) {
  reset()
    .catch((err) => {
      console.error("Failed to reset databases:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await Promise.all([closePgPool(), closeMongoClient()]);
    });
}

module.exports = { reset };
