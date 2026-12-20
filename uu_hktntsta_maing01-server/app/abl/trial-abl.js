"use strict";
const crypto = require("crypto");
const defaultPgDao = require("../dao/trial-pg-dao.js");
const defaultMongoDao = require("../dao/trial-mongo-dao.js");

const ERROR_CODES = {
  USER_NOT_FOUND: "USER_NOT_FOUND",
  ITEM_NOT_FOUND: "ITEM_NOT_FOUND",
  ITEM_NOT_AVAILABLE: "ITEM_NOT_AVAILABLE",
};

class DomainError extends Error {
  constructor(code, message, params = {}) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.params = params;
  }
}

class TrialAbl {
  constructor({
    pgDao = defaultPgDao,
    mongoDao = defaultMongoDao,
    idGenerator = () => crypto.randomUUID(),
    now = () => new Date(),
  } = {}) {
    this.pgDao = pgDao;
    this.mongoDao = mongoDao;
    this.idGenerator = idGenerator;
    this.now = now;
  }

  async health() {
    let postgres = "ok";
    let mongodb = "ok";

    try {
      await this.pgDao.ping();
    } catch {
      postgres = "error";
    }

    try {
      await this.mongoDao.ping();
    } catch {
      mongodb = "error";
    }

    const ok = postgres === "ok" && mongodb === "ok";
    return {
      status: ok ? "ok" : "error",
      postgres,
      mongodb,
      timestamp: this.now().toISOString(),
    };
  }

  async listItems() {
    // hds 1 - load items including reserved_count from PostgreSQL
    const items = await this.pgDao.listItems();

    // hds 2 - compute available count from PG source of truth
    const itemList = items.map((item) => ({
      id: item.id,
      name: item.name,
      total: item.total,
      available: Math.max(0, item.total - item.reservedCount),
    }));

    return { itemList };
  }

  async createLoan({ userId, itemId }) {
    // hds 1 - verify user exists in PostgreSQL
    const user = await this.pgDao.findUserById(userId);
    if (!user) {
      throw new DomainError(ERROR_CODES.USER_NOT_FOUND, `User '${userId}' does not exist.`, { userId });
    }

    // hds 2 - verify item exists in PostgreSQL
    const item = await this.pgDao.findItemById(itemId);
    if (!item) {
      throw new DomainError(ERROR_CODES.ITEM_NOT_FOUND, `Item '${itemId}' does not exist.`, { itemId });
    }

    // hds 3 - atomically reserve 1 unit in PostgreSQL (prevents race condition on last unit)
    const reserved = await this.pgDao.reserveItemUnit(itemId);
    if (!reserved) {
      throw new DomainError(
        ERROR_CODES.ITEM_NOT_AVAILABLE,
        `Item '${itemId}' has no available copies.`,
        { itemId, total: item.total, reservedCount: item.reservedCount }
      );
    }

    // hds 4 - persist loan in MongoDB; compensate in PG if Mongo write fails
    const loan = {
      id: this.idGenerator(),
      userId,
      itemId,
      createdAt: this.now().toISOString(),
    };

    try {
      return await this.mongoDao.createLoan(loan);
    } catch (err) {
      await this.pgDao.releaseItemUnit(itemId);
      throw err;
    }
  }

  async listLoansByUser({ userId }) {
    // hds 1 - verify user exists in PostgreSQL
    const user = await this.pgDao.findUserById(userId);
    if (!user) {
      throw new DomainError(ERROR_CODES.USER_NOT_FOUND, `User '${userId}' does not exist.`, { userId });
    }

    // hds 2 - fetch user's loans from MongoDB
    const itemList = await this.mongoDao.listLoansByUserId(userId);
    return { userId, itemList };
  }
}

module.exports = new TrialAbl();
module.exports.TrialAbl = TrialAbl;
module.exports.DomainError = DomainError;
module.exports.ERROR_CODES = ERROR_CODES;
