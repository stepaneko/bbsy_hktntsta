"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const appServer = require("uu_appg01_server");

appServer.start();
