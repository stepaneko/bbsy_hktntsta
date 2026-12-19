"use strict";
const HktntstaMainAbl = require("../../abl/hktntsta-main-abl.js");

class HktntstaMainController {
  init(ucEnv) {
    return HktntstaMainAbl.init(ucEnv.getUri(), ucEnv.getDtoIn(), ucEnv.getSession());
  }

  load(ucEnv) {
    return HktntstaMainAbl.load(ucEnv.getUri(), ucEnv.getSession());
  }

  loadBasicData(ucEnv) {
    return HktntstaMainAbl.loadBasicData(ucEnv.getUri(), ucEnv.getSession());
  }
}

module.exports = new HktntstaMainController();
