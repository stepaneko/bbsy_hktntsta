"use strict";
const HktntstaMainUseCaseError = require("./hktntsta-main-use-case-error.js");

const Health = {
  UC_CODE: `${HktntstaMainUseCaseError.ERROR_PREFIX}health/`,

  ServiceUnavailable: class extends HktntstaMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 503;
      this.code = `${Health.UC_CODE}serviceUnavailable`;
      this.message = "One or more database dependencies are unavailable.";
    }
  },
};

const LoanCreate = {
  UC_CODE: `${HktntstaMainUseCaseError.ERROR_PREFIX}loan/create/`,

  InvalidDtoIn: class extends HktntstaMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 400;
      this.code = `${LoanCreate.UC_CODE}invalidDtoIn`;
      this.message = "DtoIn is not valid.";
    }
  },

  UserNotFound: class extends HktntstaMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 404;
      this.code = `${LoanCreate.UC_CODE}userNotFound`;
      this.message = "User does not exist.";
    }
  },

  ItemNotFound: class extends HktntstaMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 404;
      this.code = `${LoanCreate.UC_CODE}itemNotFound`;
      this.message = "Item does not exist.";
    }
  },

  ItemNotAvailable: class extends HktntstaMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 409;
      this.code = `${LoanCreate.UC_CODE}itemNotAvailable`;
      this.message = "Item is not available.";
    }
  },
};

const LoanListByUser = {
  UC_CODE: `${HktntstaMainUseCaseError.ERROR_PREFIX}loan/listByUser/`,

  InvalidDtoIn: class extends HktntstaMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 400;
      this.code = `${LoanListByUser.UC_CODE}invalidDtoIn`;
      this.message = "DtoIn is not valid.";
    }
  },

  UserNotFound: class extends HktntstaMainUseCaseError {
    constructor() {
      super(...arguments);
      this.status = 404;
      this.code = `${LoanListByUser.UC_CODE}userNotFound`;
      this.message = "User does not exist.";
    }
  },
};

module.exports = {
  Health,
  LoanCreate,
  LoanListByUser,
};
