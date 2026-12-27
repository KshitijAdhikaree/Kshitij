const { test, expect } = require("@playwright/test");
test("astronomical map selects a target and tracks the active route", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  await expect(page.locator(".chart-field button")).toHaveCount(10);
  await expect(button("Black hole")).toHaveCount(0);
  await button("Neptune").click();
  await expect(button("Neptune")).toHaveAttribute("aria-pressed", "true");
  await button("Fly here").click();
  await expect(page.locator(".orbit-autopilot")).toContainText("Neptune");
  await page.keyboard.press("m");
  await expect(page.locator(".chart-field polyline")).toHaveAttribute("points", /.+/);
  const arrow = page.getByRole("img", { name: "Flight direction" });
  await expect(arrow).toBeVisible();
  await button("Cancel autopilot").click();
  await expect(arrow).toHaveCount(0);
  await page.keyboard.down("d");
  await expect(arrow).toBeVisible();
  await page.keyboard.up("d");
  await expect(arrow).toHaveCount(0);
  await button("Close").click();
  await expect(page.locator(".orbit-autopilot")).toHaveCount(0);
});
test("settings apply to the scene, survive reload and reset", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Shader Error|WebGLProgram/.test(msg.text()))
      errors.push(msg.text());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  const toggle = (name) => page.getByRole("switch", { name });
  const select = (name, value) =>
    page.getByRole("combobox", { name }).selectOption({ label: value });
  await button("Settings").click();
  await expect(page.locator(".pref-group")).toHaveCount(6);
  await select("Flight speed", "Custom");
  await page.getByRole("slider", { name: "Custom speed" }).press("ArrowRight");
  await toggle("Invert horizontal look").click();
  await button("Graphics").click();
  await select("Graphics quality", "Low");
  await select("Planet textures", "1K");
  await select("Frame limit", "30 FPS");
  await toggle("Bloom & glow").click();
  await toggle("Motion blur").click();
  await toggle("Sun lens flare").click();
  await button("Simulation").click();
  await toggle("Planet labels").click();
  await toggle("Orbit paths").click();
  await toggle("Constellations").click();
  await select("Time scale", "Paused");
  await select("Planet scale", "Realistic");
  await select("Distance units", "ly");
  await expect(page.locator(".orbit-labels").getByText("Saturn")).toBeVisible();
  await button("Audio").click();
  await page.getByRole("slider", { name: "Master volume" }).press("ArrowRight");
  await button("General").click();
  await toggle("Fullscreen").click();
  await expect(toggle("Fullscreen")).toBeChecked();
  await toggle("Fullscreen").click();
  await expect(toggle("Fullscreen")).not.toBeChecked();
  await toggle("Reduced motion").click();
  await toggle("Show FPS").click();
  await toggle("Resume exploration").click();
  await expect(page.locator(".orbit-fps")).toContainText("FPS");
  await button("Open vehicles").click();
  await page.getByRole("button", { name: /Rocket/ }).click();
  await page.reload();
  await button("Open destinations").click();
  await expect(button("Earth")).toContainText(" ly");
  await button("Open vehicles").click();
  await expect(page.getByRole("button", { name: /Rocket/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button("Settings").click();
  await expect(toggle("Invert horizontal look")).toBeChecked();
  await button("Graphics").click();
  await expect(toggle("Motion blur")).toBeDisabled();
  await button("Controls").click();
  await button("Reset to defaults").click();
  await expect(toggle("Invert horizontal look")).not.toBeChecked();
  await expect(page.locator(".orbit-fps")).toBeHidden();
  expect(errors).toEqual([]);
});
test("distance labels adapt to local, planetary and interstellar scales", () => {
  const { formatDistance } = require("../src/components/spaceDistance");
  expect(formatDistance(384400)).toBe("384,400 km");
  expect(formatDistance(149597870.7)).toBe("1 AU");
  expect(formatDistance(9460730472580.8)).toBe("1 ly");
});
test("mean orbit radii use one kilometer scale", () => {
  const { orbit, kmPerUnit } = require("../src/components/orbits");
  for (const [body, km] of [
    ["Earth", 149600000],
    ["The Moon", 384400],
    ["Neptune", 4515000000],
  ]) {
    expect(Math.hypot(...orbit(body, 321)) * kmPerUnit).toBeCloseTo(km);
  }
});

test("change vehicles and return to a suited spacewalk", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name });
  await button("Settings").click();
  await expect(button("First person")).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "Camera sensitivity" })).toBeVisible();
  await button("Settings").click();
  await button("TPP").click();
  await expect(page.locator("aside")).toHaveCount(0);
  await expect(button("FPP")).toBeVisible();
  await button("FPP").click();
  await expect(button("TPP")).toBeVisible();
  await page.keyboard.press("c");
  await expect(button("FPP")).toBeVisible();
  await page.keyboard.press("c");
  await button("Open destinations").click();
  await expect(page.locator("aside")).not.toContainText(/Vehicles|Suits|Lunar white/);
  const { entries } = require("../src/components/universeCatalog");
  await expect(page.locator("aside button")).toHaveCount(entries.length);
  await expect(page.locator(".destinations .model-preview")).toHaveCount(entries.length);
  await expect(page.locator("aside")).not.toContainText("Distance conversions");
  const search = page.getByRole("searchbox", { name: "Search destinations" });
  await search.fill("black hole");
  await expect(page.locator(".destinations button")).toHaveCount(2);
  await expect(button("Sagittarius A*")).toBeVisible();
  await search.fill("Andromeda");
  await expect(button("Andromeda")).toContainText("Mly");
  await button("Andromeda").click();
  await expect(page.locator(".orbit-autopilot")).toContainText("Andromeda");
  await button("Cancel autopilot").click();
  await button("Open destinations").click();
  await expect(page.locator("aside")).not.toContainText(/Switch camera|WASD|Drag/);
  await button("Open vehicles").click();
  await expect(page.locator(".model-preview")).toHaveCount(4);
  await expect(page.locator("aside")).not.toContainText("Spacewalk");
  await expect(button("Switch camera")).toHaveCount(0);
  await expect(button("Rocket")).toBeVisible();
  await button("Open suits").click();
  await expect(page.locator(".model-preview")).toHaveCount(4);
  await expect(button("Glacier")).toBeVisible();
  await button("Close suits").click();
  await expect(page.locator("aside")).toHaveCount(0);
  for (const name of [
    "Tesla Roadster",
    "Rocket",
    "Orbital shuttle",
    "Deep-space cruiser",
    "Solar orange",
  ]) {
    const menu = name === "Solar orange" ? "suits" : "vehicles";
    await button("Open " + menu).click();
    if (menu === "vehicles") await expect(page.locator(".flight-status")).toContainText(/\d km\/s/);
    await button(name).click();
    await expect(page.locator("aside")).toHaveCount(0);
    await button("Open " + menu).click();
    await expect(button(name)).toHaveAttribute("aria-pressed", "true");
    await button("Close " + menu).click();
  }
  expect(errors).toEqual([]);
});
test("explore all eight planets and fly without a permanent overlay", async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 760 });
  const res = await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  expect(res.status()).toBe(404);
  const sky = page.locator(".orbit > canvas");
  await expect(page.locator("aside")).toHaveCount(0);
  await expect(async () => {
    await page.keyboard.press("n");
    await expect(page.getByRole("heading", { name: "Destinations" })).toBeVisible({
      timeout: 700,
    });
  }).toPass({ timeout: 15000 });
  const emptySky = { position: { x: 175, y: 38 } };
  await sky.click(emptySky);
  await expect(page.locator("aside")).toHaveCount(0);
  await sky.click(emptySky);
  await expect(page.locator("aside")).toHaveCount(0);
  await sky.click({ position: { x: 210, y: 320 } });
  await expect(page.locator("aside")).toHaveCount(0);
  await page.getByRole("button", { name: "Open destinations" }).click();
  const cancel = page.getByRole("button", { name: "Cancel autopilot" });
  for (const name of [
    "Mercury",
    "Venus",
    "Earth",
    "Mars",
    "Jupiter",
    "Saturn",
    "Uranus",
    "Neptune",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("aside")).toHaveCount(0);
    await expect(cancel).toBeVisible();
    if (name === "Mercury") {
      await page.keyboard.press("ArrowRight");
      await expect(cancel).toBeVisible();
      await page.keyboard.press("w");
    } else if (name === "Venus") {
      const touch = { pointerId: 1, pointerType: "touch", clientX: 75, clientY: 380, button: 0 };
      await sky.dispatchEvent("pointerdown", touch);
      await sky.dispatchEvent("pointermove", { ...touch, clientY: 310 });
      await sky.dispatchEvent("pointerup", { ...touch, clientY: 310 });
    } else {
      if (name === "Neptune") {
        await expect(page.locator(".orbit-stats")).toContainText(/ETA \d+m \d+s/);
        const progress = page.getByRole("progressbar", { name: "Flight progress" });
        await expect(progress).toHaveAttribute("aria-valuetext", /covered · .* left/);
        await expect(page.locator(".orbit-stats")).toContainText(/Left [\d.]+ AU/);
        const stats = await page.locator(".orbit-stats").boundingBox();
        const close = await cancel.boundingBox();
        expect(stats.x + stats.width).toBeLessThanOrEqual(close.x);
      }
      await cancel.click();
    }
    await expect(cancel).toHaveCount(0);
    await page.getByRole("button", { name: "Open destinations" }).click();
  }
  await page.getByRole("button", { name: "Saturn" }).click();
  await expect(page.locator("aside")).toHaveCount(0);
  await expect(cancel).toBeVisible();
  await expect(page.locator(".orbit-stats")).toContainText(/Speed [\d,]+ km\/s/);
  await expect(page.locator(".orbit-stats")).toContainText(/ETA \d+s/);
  await expect(page.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow", "0");
  await expect(page.locator(".orbit-stats")).toContainText(/Covered [\d,.]+ (km|AU)/);
  await expect(page.getByRole("heading", { name: "Saturn", exact: true })).toBeVisible({
    timeout: 25000,
  });
  await expect(cancel).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(page.locator("aside a")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Destinations", exact: true })).toHaveCount(0);
  await page.keyboard.down("s");
  await expect(page.locator("aside")).toHaveCount(0, { timeout: 8000 });
  await page.keyboard.up("s");
  await page.keyboard.press("c");
  await expect(sky).toBeVisible();
});

test("all eight planets travel around the Sun in separate orbits", () => {
  const { orbit, systems } = require("../src/components/orbits");
  let previous = 0;
  for (const name of [
    "Mercury",
    "Venus",
    "Earth",
    "Mars",
    "Jupiter",
    "Saturn",
    "Uranus",
    "Neptune",
  ]) {
    const period = systems[name][3];
    const start = orbit(name, 0);
    const radius = Math.hypot(...start);
    expect(radius).toBeGreaterThan(previous);
    previous = radius;
    const opposite = orbit(name, period / 2);
    const end = orbit(name, period);
    for (const axis of [0, 2]) {
      expect(opposite[axis]).toBeCloseTo(-start[axis]);
      expect(end[axis]).toBeCloseTo(start[axis]);
    }
  }
});
