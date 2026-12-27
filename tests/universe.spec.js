const { test, expect } = require("@playwright/test");
test("fullscreen atlas, remote flight, manual override and return from the horizon", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (m) => {
    if (/Shader Error|WebGLProgram/.test(m.text())) errors.push(m.text());
  });
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  const map = page.getByRole("region", { name: "Universe map" });
  const search = page.getByRole("textbox", { name: "Search universe" });
  const find = async (name) => {
    await search.fill(name);
    await search.press("Enter");
    await expect(map.locator(".ua-target")).toContainText(name);
  };
  await button("Open astronomical map").click();
  await expect(button("Fly here")).toBeVisible({ timeout: 20000 });
  await expect(map).toHaveCSS("height", "740px");
  await button("Minimize map").click();
  await button("Expand map").click();
  await button("Milky Way").click();
  await expect(map.locator(".ua-target")).toContainText("Sagittarius A*");
  await find("Andromeda");
  await expect(map.locator(".ua-target")).toContainText("Mly");
  await button("Fly here").click();
  await expect(page.locator(".orbit-autopilot")).toContainText("Jump", { timeout: 8000 });
  await page.keyboard.press("w");
  await expect(page.locator(".orbit-autopilot")).toHaveCount(0);
  for (const name of ["Observable horizon", "TRAPPIST-1 e", "Earth"]) {
    await page.keyboard.press("m");
    await find(name);
    await page.getByLabel("Travel drive").selectOption("Jump");
    await button("Fly here").click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible({ timeout: 39000 });
    await expect(page.locator(".flight-status")).toContainText("km");
  }
  expect(errors).toEqual([]);
});
test("catalog keeps a local frame across scales", () => {
  const { entries, LY, horizon, names } = require("../src/components/universeCatalog");
  const { coordinate, sector } = require("../src/components/deepSpace");
  const { systems } = require("../src/components/orbits");
  const { formatDistance, LY_KM } = require("../src/components/spaceDistance");
  const { Vector3 } = require("three");
  expect(Object.keys(systems)).toEqual(names);
  expect(formatDistance(46.5e9 * LY_KM)).toBe("46.5 Gly");
  for (const { name } of entries) {
    const v = coordinate(name, 0, new Vector3(), new Vector3());
    expect(v.length()).toBeLessThanOrEqual(horizon * 1.000001);
    const local = coordinate(name, 0, new Vector3().fromArray(sector(name)), new Vector3());
    expect(local.length()).toBeLessThan(LY);
  }
});
