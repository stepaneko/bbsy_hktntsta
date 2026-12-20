"use strict";
const { getPgPool } = require("./db/pg-pool.js");

class TrialPgDao {
  async ping() {
    await getPgPool().query("SELECT 1");
    return true;
  }

  async findUserById(userId) {
    const { rows } = await getPgPool().query(
      'SELECT id, display_name AS "displayName" FROM trial_users WHERE id = $1',
      [userId]
    );
    return rows[0] || null;
  }

  async findItemById(itemId) {
    const { rows } = await getPgPool().query(
      'SELECT id, name, total, reserved_count AS "reservedCount" FROM trial_items WHERE id = $1',
      [itemId]
    );
    return rows[0] || null;
  }

  async listItems() {
    const { rows } = await getPgPool().query(
      'SELECT id, name, total, reserved_count AS "reservedCount" FROM trial_items ORDER BY id ASC'
    );
    return rows;
  }

  async reserveItemUnit(itemId) {
    const { rows } = await getPgPool().query(
      `UPDATE trial_items
       SET reserved_count = reserved_count + 1
       WHERE id = $1 AND reserved_count < total
       RETURNING id, name, total, reserved_count AS "reservedCount"`,
      [itemId]
    );
    return rows[0] || null;
  }

  async releaseItemUnit(itemId) {
    const { rows } = await getPgPool().query(
      `UPDATE trial_items
       SET reserved_count = GREATEST(reserved_count - 1, 0)
       WHERE id = $1
       RETURNING id, name, total, reserved_count AS "reservedCount"`,
      [itemId]
    );
    return rows[0] || null;
  }
}

module.exports = new TrialPgDao();
module.exports.TrialPgDao = TrialPgDao;
