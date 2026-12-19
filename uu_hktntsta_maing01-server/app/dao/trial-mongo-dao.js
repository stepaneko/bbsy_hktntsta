"use strict";
const { getMongoDb } = require("./db/mongo-client.js");

const COLLECTION_NAME = "trial_loans";

class TrialMongoDao {
  async _getCollection() {
    const db = await getMongoDb();
    return db.collection(COLLECTION_NAME);
  }

  async ping() {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    return true;
  }

  async countLoansByItemId(itemId) {
    const collection = await this._getCollection();
    return collection.countDocuments({ itemId });
  }

  async countLoansGroupedByItemId() {
    const collection = await this._getCollection();
    const rows = await collection
      .aggregate([{ $group: { _id: "$itemId", count: { $sum: 1 } } }])
      .toArray();

    const counts = {};
    for (const row of rows) {
      counts[row._id] = row.count;
    }
    return counts;
  }

  async createLoan({ id, userId, itemId, createdAt }) {
    const collection = await this._getCollection();
    const doc = { id, userId, itemId, createdAt };
    await collection.insertOne({ ...doc });
    return doc;
  }

  async listLoansByUserId(userId) {
    const collection = await this._getCollection();
    return collection
      .find(
        { userId },
        { projection: { _id: 0, id: 1, userId: 1, itemId: 1, createdAt: 1 } }
      )
      .sort({ createdAt: -1 })
      .toArray();
  }
}

module.exports = new TrialMongoDao();
module.exports.TrialMongoDao = TrialMongoDao;
