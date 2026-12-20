const { TestHelper } = require("uu_appg01_server-test");

beforeAll(async () => {
  await TestHelper.setup();
  await TestHelper.initUuSubAppInstance();
  await TestHelper.createUuAppWorkspace();
  await TestHelper.initUuAppWorkspace({ uuAppProfileAuthorities: "urn:uu:GGALL" });
});

afterAll(async () => {
  await TestHelper.teardown();
});

describe("Testing the load uuCmd...", () => {
  test("HDS", async () => {
    const session = await TestHelper.login("AwidLicenseOwner", false, false);

    const dtoIn = {};
    const result = await TestHelper.executeGetCommand("sys/uuAppWorkspace/load", dtoIn, session);

    expect(result.status).toEqual(200);
    expect(result.data.uuAppErrorMap).toBeDefined();
  });
});
