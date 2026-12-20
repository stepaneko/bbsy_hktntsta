"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { getPgPool, closePgPool } = require("../app/dao/db/pg-pool.js");
const { getMongoDb, closeMongoClient } = require("../app/dao/db/mongo-client.js");
const { reset } = require("./db-reset.js");

const DEFAULT_BASE_URL =
  "http://127.0.0.1:8080/uu-hktntsta-maing01/11111111111111111111111111111111-00000000000000000000000000000000";
const CONCURRENCY = 5;
const TARGET_ITEM_ID = "item-1";

async function sendCreateLoan(baseUrl, userId, itemId) {
  const response = await fetch(`${baseUrl}/loan/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, itemId }),
  });
  const body = await response.json();
  return { status: response.status, body };
}

async function verifyConcurrency() {
  const baseUrl = process.env.BASE_URL || DEFAULT_BASE_URL;

  await reset();

  console.log(`Sending ${CONCURRENCY} concurrent POST loan/create requests for ${TARGET_ITEM_ID} (total=1)...`);
  const requests = Array.from({ length: CONCURRENCY }, (_, idx) => {
    const userId = idx % 2 === 0 ? "user-1" : "user-2";
    return sendCreateLoan(baseUrl, userId, TARGET_ITEM_ID);
  });

  const results = await Promise.all(requests);

  const okResponses = results.filter((r) => r.status === 200);
  const conflictResponses = results.filter(
    (r) =>
      r.status === 409 &&
      r.body &&
      r.body.uuAppErrorMap &&
      Boolean(r.body.uuAppErrorMap["uu-hktntsta-main/loan/create/itemNotAvailable"])
  );

  const pgRes = await getPgPool().query(
    "SELECT id, total, reserved_count FROM trial_items WHERE id = $1",
    [TARGET_ITEM_ID]
  );
  const pgItem = pgRes.rows[0];

  const db = await getMongoDb();
  const mongoLoanCount = await db.collection("trial_loans").countDocuments({ itemId: TARGET_ITEM_ID });

  console.log("HTTP status breakdown:", results.map((r) => r.status));
  console.log(`  200 OK: ${okResponses.length} (expected 1)`);
  console.log(`  409 itemNotAvailable: ${conflictResponses.length} (expected ${CONCURRENCY - 1})`);
  console.log(`PostgreSQL trial_items (${TARGET_ITEM_ID}): total=${pgItem.total}, reserved_count=${pgItem.reserved_count} (expected 1)`);
  console.log(`MongoDB trial_loans (${TARGET_ITEM_ID}): count=${mongoLoanCount} (expected 1)`);

  const passed =
    okResponses.length === 1 &&
    conflictResponses.length === CONCURRENCY - 1 &&
    pgItem.reserved_count === 1 &&
    mongoLoanCount === 1;

  if (!passed) {
    throw new Error("Concurrency verification failed — invariant violated!");
  }

  console.log("Concurrency verification PASSED!");
}

verifyConcurrency()
  .catch((err) => {
    console.error(err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([closePgPool(), closeMongoClient()]);
  });
