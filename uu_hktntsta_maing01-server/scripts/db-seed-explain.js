"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { getMongoDb, closeMongoClient } = require("../app/dao/db/mongo-client.js");

const COLLECTION_NAME = "trial_loans";
const INDEX_NAME = "trial_loans_user_id_idx";
const TOTAL_DOCS = 10000;
const REAL_USER_ID = "user-1";
const REAL_USER_DOCS = 10;

async function seedExplain() {
  const db = await getMongoDb();
  const collection = db.collection(COLLECTION_NAME);

  // Drop userId index if present so BEFORE measurement runs as COLLSCAN
  const indexes = await collection.indexes().catch(() => []);
  for (const idx of indexes) {
    if (idx.name === INDEX_NAME || (idx.key && idx.key.userId !== undefined && idx.name !== "_id_")) {
      await collection.dropIndex(idx.name);
      console.log(`Dropped existing index: ${idx.name}`);
    }
  }

  // Idempotent reset of previous explain seed documents
  const deleteResult = await collection.deleteMany({ id: /^explain-loan-/ });
  if (deleteResult.deletedCount > 0) {
    console.log(`Removed ${deleteResult.deletedCount} previous explain documents.`);
  }

  const baseTime = Date.parse("2026-12-01T00:00:00.000Z");
  const docs = new Array(TOTAL_DOCS);

  for (let i = 0; i < TOTAL_DOCS; i++) {
    const isRealUser = i < REAL_USER_DOCS;
    docs[i] = {
      id: `explain-loan-${String(i + 1).padStart(5, "0")}`,
      userId: isRealUser ? REAL_USER_ID : `explain-user-${String((i % 999) + 1).padStart(4, "0")}`,
      itemId: "item-explain",
      createdAt: new Date(baseTime + i * 1000).toISOString(),
    };
  }

  await collection.insertMany(docs, { ordered: false });
  const totalInCollection = await collection.countDocuments();
  console.log(
    `Inserted ${TOTAL_DOCS} explain loans (${REAL_USER_DOCS} for ${REAL_USER_ID}). Total docs in ${COLLECTION_NAME}: ${totalInCollection}.`
  );
}

seedExplain()
  .catch((err) => {
    console.error("Failed to seed explain data:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeMongoClient();
  });
