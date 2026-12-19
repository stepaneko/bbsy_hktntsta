"use strict";
const { MongoClient } = require("mongodb");

let client = null;
let connectPromise = null;

async function getMongoDb() {
  if (!client) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error("Missing MONGODB_URI environment variable.");
    }
    client = new MongoClient(uri);
    connectPromise = client.connect();
  }
  await connectPromise;
  return client.db();
}

async function closeMongoClient() {
  if (client) {
    await client.close();
    client = null;
    connectPromise = null;
  }
}

module.exports = { getMongoDb, closeMongoClient };
