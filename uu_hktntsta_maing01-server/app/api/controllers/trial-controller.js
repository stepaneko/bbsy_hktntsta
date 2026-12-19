"use strict";
const { Validator } = require("uu_appg01_server").Validation;
const { ValidationHelper } = require("uu_appg01_server").AppServer;
const TrialAbl = require("../../abl/trial-abl.js");
const { DomainError, ERROR_CODES } = require("../../abl/trial-abl.js");
const Errors = require("../errors/trial-error.js");

class TrialController {
  constructor() {
    this.validator = Validator.load();
  }

  async health() {
    const result = await TrialAbl.health();
    const uuAppErrorMap = {};

    if (result.status !== "ok") {
      throw new Errors.Health.ServiceUnavailable(
        { ...result, uuAppErrorMap },
        { postgres: result.postgres, mongodb: result.mongodb }
      );
    }

    return {
      ...result,
      uuAppErrorMap,
    };
  }

  async listItems() {
    const result = await TrialAbl.listItems();
    return {
      ...result,
      uuAppErrorMap: {},
    };
  }

  async createLoan(ucEnv) {
    const dtoIn = ucEnv.getDtoIn() || {};
    const validationResult = this.validator.validate("loanCreateDtoInType", dtoIn);
    const uuAppErrorMap = ValidationHelper.processValidationResult(
      dtoIn,
      validationResult,
      `${Errors.LoanCreate.UC_CODE}unsupportedKeys`,
      Errors.LoanCreate.InvalidDtoIn
    );

    try {
      const loan = await TrialAbl.createLoan({
        userId: dtoIn.userId.trim(),
        itemId: dtoIn.itemId.trim(),
      });
      return {
        ...loan,
        uuAppErrorMap,
      };
    } catch (err) {
      if (err instanceof DomainError) {
        if (err.code === ERROR_CODES.USER_NOT_FOUND) {
          throw new Errors.LoanCreate.UserNotFound({ uuAppErrorMap }, err.params, err);
        }
        if (err.code === ERROR_CODES.ITEM_NOT_FOUND) {
          throw new Errors.LoanCreate.ItemNotFound({ uuAppErrorMap }, err.params, err);
        }
        if (err.code === ERROR_CODES.ITEM_NOT_AVAILABLE) {
          throw new Errors.LoanCreate.ItemNotAvailable({ uuAppErrorMap }, err.params, err);
        }
      }
      throw err;
    }
  }

  async listLoansByUser(ucEnv) {
    const dtoIn = ucEnv.getDtoIn() || {};
    const validationResult = this.validator.validate("loanListByUserDtoInType", dtoIn);
    const uuAppErrorMap = ValidationHelper.processValidationResult(
      dtoIn,
      validationResult,
      `${Errors.LoanListByUser.UC_CODE}unsupportedKeys`,
      Errors.LoanListByUser.InvalidDtoIn
    );

    try {
      const result = await TrialAbl.listLoansByUser({
        userId: dtoIn.userId.trim(),
      });
      return {
        ...result,
        uuAppErrorMap,
      };
    } catch (err) {
      if (err instanceof DomainError && err.code === ERROR_CODES.USER_NOT_FOUND) {
        throw new Errors.LoanListByUser.UserNotFound({ uuAppErrorMap }, err.params, err);
      }
      throw err;
    }
  }
}

module.exports = new TrialController();
