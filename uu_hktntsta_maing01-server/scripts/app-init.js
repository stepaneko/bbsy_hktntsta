"use strict";
const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

const DEFAULT_AWID = "00000000000000000000000000000000";

async function initAppWorkspace() {
  const devConfigPath = path.join(__dirname, "..", "env", "development.json");
  const devConfig = JSON.parse(fs.readFileSync(devConfigPath, "utf8"));

  const primaryUri = devConfig.uuSubAppDataStoreMap && devConfig.uuSubAppDataStoreMap.primary;
  const asid = devConfig.asid;
  const awid = process.env.APP_AWID || DEFAULT_AWID;

  if (!primaryUri || !asid) {
    throw new Error("Missing uuSubAppDataStoreMap.primary or asid in env/development.json");
  }

  const client = new MongoClient(primaryUri);
  try {
    await client.connect();
    const db = client.db();
    const now = new Date();

    await db.collection("sysUuSubAppInstance").updateOne(
      { asid },
      {
        $set: {
          asid,
          awid: asid,
          sysState: "active",
          authorizationStrategy: "roleGroupInterface",
          "sys.mts": now,
        },
        $setOnInsert: {
          "sys.cts": now,
          "sys.rev": 0,
        },
      },
      { upsert: true }
    );

    await db.collection("sysUuAppWorkspace").updateOne(
      { awid },
      {
        $set: {
          asid,
          awid,
          name: "BBSY Trial Workspace",
          sysState: "active",
          "sys.mts": now,
        },
        $setOnInsert: {
          "sys.cts": now,
          "sys.rev": 0,
        },
      },
      { upsert: true }
    );

    console.log(`uuAppServer workspace initialized: asid=${asid}, awid=${awid}, sysState=active`);
  } finally {
    await client.close();
  }
}

initAppWorkspace().catch((err) => {
  console.error("Failed to initialize uuAppServer workspace:", err);
  process.exitCode = 1;
});
