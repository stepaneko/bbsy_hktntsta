"use strict";
const { TrialAbl, DomainError, ERROR_CODES } = require("../../app/abl/trial-abl.js");

function createMocks() {
  const pgDao = {
    ping: jest.fn().mockResolvedValue(true),
    findUserById: jest.fn(),
    findItemById: jest.fn(),
    listItems: jest.fn(),
    reserveItemUnit: jest.fn(),
    releaseItemUnit: jest.fn(),
  };

  const mongoDao = {
    ping: jest.fn().mockResolvedValue(true),
    createLoan: jest.fn(),
    listLoansByUserId: jest.fn(),
  };

  const fixedNow = new Date("2026-12-20T10:00:00.000Z");
  const abl = new TrialAbl({
    pgDao,
    mongoDao,
    idGenerator: () => "loan-uuid-123",
    now: () => fixedNow,
  });

  return { abl, pgDao, mongoDao, fixedNow };
}

describe("TrialAbl (isolated unit tests)", () => {
  test("createLoan throws ITEM_NOT_AVAILABLE and does not persist when atomic reservation returns null", async () => {
    const { abl, pgDao, mongoDao } = createMocks();
    pgDao.findUserById.mockResolvedValue({ id: "user-1", displayName: "Alice Nováková" });
    pgDao.findItemById.mockResolvedValue({ id: "item-1", name: "Projektor Epson", total: 1, reservedCount: 1 });
    pgDao.reserveItemUnit.mockResolvedValue(null);

    await expect(abl.createLoan({ userId: "user-1", itemId: "item-1" })).rejects.toMatchObject({
      name: "DomainError",
      code: ERROR_CODES.ITEM_NOT_AVAILABLE,
    });

    expect(pgDao.reserveItemUnit).toHaveBeenCalledWith("item-1");
    expect(mongoDao.createLoan).not.toHaveBeenCalled();
    expect(pgDao.releaseItemUnit).not.toHaveBeenCalled();
  });

  test("createLoan reserves unit and persists loan with server-generated id and createdAt", async () => {
    const { abl, pgDao, mongoDao } = createMocks();
    pgDao.findUserById.mockResolvedValue({ id: "user-1", displayName: "Alice Nováková" });
    pgDao.findItemById.mockResolvedValue({ id: "item-2", name: "Notebook ThinkPad", total: 3, reservedCount: 1 });
    pgDao.reserveItemUnit.mockResolvedValue({ id: "item-2", name: "Notebook ThinkPad", total: 3, reservedCount: 2 });
    mongoDao.createLoan.mockImplementation(async (loan) => loan);

    const result = await abl.createLoan({ userId: "user-1", itemId: "item-2" });

    expect(result).toEqual({
      id: "loan-uuid-123",
      userId: "user-1",
      itemId: "item-2",
      createdAt: "2026-12-20T10:00:00.000Z",
    });
    expect(pgDao.reserveItemUnit).toHaveBeenCalledWith("item-2");
    expect(mongoDao.createLoan).toHaveBeenCalledTimes(1);
    expect(mongoDao.createLoan).toHaveBeenCalledWith({
      id: "loan-uuid-123",
      userId: "user-1",
      itemId: "item-2",
      createdAt: "2026-12-20T10:00:00.000Z",
    });
    expect(pgDao.releaseItemUnit).not.toHaveBeenCalled();
  });

  test("createLoan compensates PG reservation via releaseItemUnit if MongoDB write fails", async () => {
    const { abl, pgDao, mongoDao } = createMocks();
    pgDao.findUserById.mockResolvedValue({ id: "user-1", displayName: "Alice Nováková" });
    pgDao.findItemById.mockResolvedValue({ id: "item-1", name: "Projektor Epson", total: 1, reservedCount: 0 });
    pgDao.reserveItemUnit.mockResolvedValue({ id: "item-1", name: "Projektor Epson", total: 1, reservedCount: 1 });
    pgDao.releaseItemUnit.mockResolvedValue({ id: "item-1", name: "Projektor Epson", total: 1, reservedCount: 0 });
    const mongoFailure = new Error("MongoDB write timeout");
    mongoDao.createLoan.mockRejectedValue(mongoFailure);

    await expect(abl.createLoan({ userId: "user-1", itemId: "item-1" })).rejects.toThrow("MongoDB write timeout");

    expect(pgDao.reserveItemUnit).toHaveBeenCalledWith("item-1");
    expect(mongoDao.createLoan).toHaveBeenCalledTimes(1);
    expect(pgDao.releaseItemUnit).toHaveBeenCalledTimes(1);
    expect(pgDao.releaseItemUnit).toHaveBeenCalledWith("item-1");
  });

  test("createLoan throws USER_NOT_FOUND when user does not exist", async () => {
    const { abl, pgDao, mongoDao } = createMocks();
    pgDao.findUserById.mockResolvedValue(null);

    await expect(abl.createLoan({ userId: "missing-user", itemId: "item-1" })).rejects.toThrow(DomainError);
    await expect(abl.createLoan({ userId: "missing-user", itemId: "item-1" })).rejects.toMatchObject({
      code: ERROR_CODES.USER_NOT_FOUND,
    });

    expect(pgDao.findItemById).not.toHaveBeenCalled();
    expect(pgDao.reserveItemUnit).not.toHaveBeenCalled();
    expect(mongoDao.createLoan).not.toHaveBeenCalled();
  });

  test("createLoan throws ITEM_NOT_FOUND when item does not exist", async () => {
    const { abl, pgDao, mongoDao } = createMocks();
    pgDao.findUserById.mockResolvedValue({ id: "user-1", displayName: "Alice Nováková" });
    pgDao.findItemById.mockResolvedValue(null);

    await expect(abl.createLoan({ userId: "user-1", itemId: "missing-item" })).rejects.toMatchObject({
      code: ERROR_CODES.ITEM_NOT_FOUND,
    });

    expect(pgDao.reserveItemUnit).not.toHaveBeenCalled();
    expect(mongoDao.createLoan).not.toHaveBeenCalled();
  });

  test("listItems computes available counts from PG total and reservedCount", async () => {
    const { abl, pgDao } = createMocks();
    pgDao.listItems.mockResolvedValue([
      { id: "item-1", name: "Projektor Epson", total: 1, reservedCount: 1 },
      { id: "item-2", name: "Notebook ThinkPad", total: 3, reservedCount: 2 },
      { id: "item-3", name: "USB-C Dokovací stanice", total: 2, reservedCount: 0 },
    ]);

    const result = await abl.listItems();

    expect(result).toEqual({
      itemList: [
        { id: "item-1", name: "Projektor Epson", total: 1, available: 0 },
        { id: "item-2", name: "Notebook ThinkPad", total: 3, available: 1 },
        { id: "item-3", name: "USB-C Dokovací stanice", total: 2, available: 2 },
      ],
    });
  });

  test("listLoansByUser returns user loans and throws USER_NOT_FOUND for unknown user", async () => {
    const { abl, pgDao, mongoDao } = createMocks();
    pgDao.findUserById.mockResolvedValueOnce({ id: "user-1", displayName: "Alice Nováková" });
    mongoDao.listLoansByUserId.mockResolvedValue([
      { id: "loan-1", userId: "user-1", itemId: "item-2", createdAt: "2026-12-20T09:00:00.000Z" },
    ]);

    const result = await abl.listLoansByUser({ userId: "user-1" });
    expect(result).toEqual({
      userId: "user-1",
      itemList: [
        { id: "loan-1", userId: "user-1", itemId: "item-2", createdAt: "2026-12-20T09:00:00.000Z" },
      ],
    });

    pgDao.findUserById.mockResolvedValueOnce(null);
    await expect(abl.listLoansByUser({ userId: "unknown" })).rejects.toMatchObject({
      code: ERROR_CODES.USER_NOT_FOUND,
    });
  });

  test("health reports ok when both DBs respond and error when one fails", async () => {
    const { abl, mongoDao } = createMocks();

    const okResult = await abl.health();
    expect(okResult).toEqual({
      status: "ok",
      postgres: "ok",
      mongodb: "ok",
      timestamp: "2026-12-20T10:00:00.000Z",
    });

    mongoDao.ping.mockRejectedValueOnce(new Error("connection refused"));
    const failResult = await abl.health();
    expect(failResult).toEqual({
      status: "error",
      postgres: "ok",
      mongodb: "error",
      timestamp: "2026-12-20T10:00:00.000Z",
    });
  });
});
