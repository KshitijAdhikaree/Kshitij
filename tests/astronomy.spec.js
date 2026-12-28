const { test, expect } = require("@playwright/test");
test("vehicle approaches keep small moons large without losing the ship", () => {
  const { Vector3 } = require("three");
  const { systems } = require("../src/components/orbits");
  const { cameraRange, vehicleFraming, stoppingRange } = require("../src/components/flightFraming");
  for (const [aspect, fov] of [[16 / 9, 60], [390 / 844, 83]]) {
    const tan = Math.tan((fov * Math.PI) / 360);
    for (const name of ["Deimos", "Phobos", "Charon", "Pluto", "Earth"]) {
      const radius = systems[name][0];
      const body = { name, position: new Vector3(), scale: { x: radius } };
      const fit = cameraRange(name, radius, aspect, tan);
      const approach = (z) => vehicleFraming([body], new Vector3(0, 0, z), aspect, tan, 6);
      expect(approach(1000).scale).toBe(1);
      let previous = 1;
      for (let z = 100; z > fit; z *= 0.95) {
        const { scale } = approach(z);
        expect(scale).toBeLessThanOrEqual(previous);
        expect(scale).toBeGreaterThan(previous * 0.75);
        previous = scale;
      }
      const stop = stoppingRange(fit, false, true);
      const { scale, chase } = approach(stop);
      expect(stop + chase).toBeCloseTo(fit, 8);
      const hull = 3 * 0.91 * scale;
      expect(hull).toBeLessThan(radius * 0.1);
      const fraction = hull / (2 * chase * tan * Math.min(1, aspect));
      expect(fraction).toBeGreaterThan(0.14);
      expect(fraction).toBeLessThan(0.17);
    }
  }
});
test("arrival framing fits the globe and rings across camera views and screen shapes", () => {
  const { cameraRange, chaseOffset, stoppingRange } = require("../src/components/flightFraming");
  for (const [aspect, fov] of [
    [390 / 844, 83],
    [1, 60],
    [16 / 9, 60],
  ]) {
    const tan = Math.tan((fov * Math.PI) / 360);
    for (const radius of [0.00055, 0.087, 1, 3.2, 7, 35]) {
      const range = cameraRange("Earth", radius, aspect, tan);
      for (const first of [true, false]) {
        const stop = stoppingRange(range, first);
        expect(stop).toBeGreaterThan(radius);
        const eye = stop + (first ? 0 : chaseOffset(range));
        const fraction =
          radius / Math.sqrt(eye * eye - radius * radius) / (tan * Math.min(1, aspect));
        expect(fraction).toBeCloseTo(0.68);
      }
    }
    const saturn = cameraRange("Saturn", 6, aspect, tan);
    expect((2.29 * 6) / (saturn * aspect * tan)).toBeLessThan(0.92);
  }
});
test("the shutter works during manual flight and autopilot away from destinations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  await page.getByRole("button", { name: "Skip to flight" }).click({ timeout: 30000 });
  await expect(page.locator(".flight-loader")).toHaveCount(0, { timeout: 10000 });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const shutter = button("Take photo");
  const preview = page.getByRole("dialog", { name: "Photo preview" });
  await expect(shutter).toBeVisible();
  await page.keyboard.down("d");
  await shutter.click();
  await page.keyboard.up("d");
  await expect(preview.getByRole("img", { name: "Solar System from space" })).toBeVisible({
    timeout: 15000,
  });
  await button("Retake").click();
  await button("Open destinations").click();
  await button("Neptune").click();
  const progress = page.getByRole("progressbar", { name: "Flight progress" });
  await expect
    .poll(async () => Number(await progress.getAttribute("aria-valuenow")), { timeout: 25000 })
    .toBeGreaterThan(35);
  await shutter.click();
  await expect(preview.getByRole("img", { name: "En route to Neptune from space" })).toBeVisible({
    timeout: 15000,
  });
  await preview.screenshot({ path: test.info().outputPath("in-flight.png") });
  await button("Retake").click();
  await expect(button("Cancel autopilot")).toBeVisible();
  await expect(progress).not.toHaveAttribute(
    "aria-valuenow",
    await progress.getAttribute("aria-valuenow"),
  );
  await button("Cancel autopilot").click();
  await expect(shutter).toBeVisible();
});
test("Jump keeps moving until the planetary viewing distance", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  const search = page.getByRole("textbox", { name: "Search universe" });
  await search.fill("Neptune");
  await search.press("Enter");
  await page.getByLabel("Travel drive").selectOption("Jump");
  await button("Jump").click();
  const hud = page.locator(".orbit-autopilot");
  await expect(hud).toContainText("Neptune");
  const samples = await hud.evaluate(async (el) => {
    const readings = [];
    while (el.isConnected && readings.length < 300) {
      readings.push([
        ...Array.from(el.querySelectorAll(".orbit-stats b"), (b) => b.textContent),
        Number(el.querySelector(".orbit-progress").getAttribute("aria-valuenow")),
      ]);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return readings;
  });
  await expect(hud).toHaveCount(0);
  await expect(page.locator(".orbit-arrival")).toContainText("Neptune");
  const shutter = button("Take photo");
  await expect(shutter).toBeVisible();
  await expect(page.locator(".orbit-arrival")).toHaveCSS("opacity", "1");
  const size = await page.locator(".orbit > canvas").evaluate((el) => [el.width, el.height]);
  const downloads = [];
  page.on("download", (file) => downloads.push(file));
  await shutter.click();
  const preview = page.getByRole("dialog", { name: "Photo preview" });
  await expect(preview.getByRole("img", { name: "Neptune from space" })).toBeVisible();
  expect(downloads).toHaveLength(0);
  await page.keyboard.press("m");
  await expect(preview).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async ({ files }) => {
        window.sharedFile = [files[0].name, files[0].type, files[0].size];
      },
    });
  });
  await button("Share").click();
  const download = page.waitForEvent("download", { timeout: 15000 });
  await preview.getByRole("link", { name: "Download" }).click();
  const photo = await download;
  expect(photo.suggestedFilename()).toMatch(/^Neptune-\d+\.png$/);
  const file = test.info().outputPath("Neptune.png");
  await photo.saveAs(file);
  const png = require("node:fs").readFileSync(file);
  expect(await page.evaluate(() => window.sharedFile)).toEqual([
    photo.suggestedFilename(),
    "image/png",
    png.length,
  ]);
  await button("Retake").click();
  await expect(preview).toHaveCount(0);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1920, 1080]);
  expect(await page.locator(".orbit > canvas").evaluate((el) => [el.width, el.height])).toEqual(
    size,
  );
  await expect(page.locator(".orbit-arrival")).toBeHidden({ timeout: 20000 });
  await expect(shutter).toBeVisible();
  await page.keyboard.down("s");
  await expect(shutter).toBeVisible();
  await page.keyboard.up("s");
  expect(samples.filter(([, left, speed]) => left !== "0 km" && speed === "0 km/s")).toEqual([]);
  // From Saturn, Neptune is 20–41 AU away, a 9–10 second Jump.
  const approach = samples.filter((row) => row[3] === "2s");
  expect(approach.length).toBeGreaterThan(0);
  expect(Math.min(...approach.map((row) => row[4]))).toBeGreaterThan(77);
  expect(Math.max(...approach.map((row) => row[4]))).toBeLessThan(90);
  const progress = samples.map((row) => row[4]);
  expect(progress).toEqual([...progress].sort((a, b) => a - b));
  expect(Math.max(...progress)).toBeGreaterThan(90);
});
test("autopilot frames a small moon with a vehicle in third person", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open vehicles").click();
  await page.getByRole("button", { name: /Orbital shuttle/ }).click();
  await button("Open astronomical map").click();
  const search = page.getByRole("textbox", { name: "Search universe" });
  await search.fill("Phobos");
  await search.press("Enter");
  await page.getByLabel("Travel drive").selectOption("Jump");
  await button("Jump").click();
  await expect(page.locator(".orbit-arrival strong")).toHaveText("Phobos", { timeout: 40000 });
  await expect(page.locator(".orbit-autopilot")).toHaveCount(0);
});
test("astronomical map selects a target and tracks the active route", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  await button("About this map").click();
  const guide = await button("About this map").boundingBox();
  expect(guide.x).toBeGreaterThan(310);
  expect(guide.y).toBeGreaterThan(764);
  await expect(button("Minimize map")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Universe map" })).toHaveCSS("height", "844px");
  await button("Close map guide").click();
  await page.getByLabel("Map region").selectOption({ label: "Observable universe" });
  await expect(page.locator(".ua-card")).toHaveCount(0);
  await expect(page.locator(".ua-field [aria-pressed=true]")).toHaveCount(0);
  await page.getByLabel("Map region").selectOption({ label: "Solar System" });
  await expect(page.locator(".chart-field button")).toHaveCount(10);
  await expect(button("Black hole")).toHaveCount(0);
  await button("Neptune").click();
  await expect(button("Neptune")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".ua-card")).toBeInViewport({ ratio: 0.99 });
  const drive = page.getByLabel("Travel drive");
  if (await page.evaluate(() => CSS.supports("appearance: base-select"))) {
    await drive.click();
    await expect(page.getByRole("option", { name: "Hyperdrive" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drive).toBeVisible();
    await expect(drive).toHaveValue("Auto");
  }
  await button("Jump").click();
  await expect(page.locator(".orbit-autopilot")).toContainText("Neptune");
  await page.keyboard.press("m");
  await expect(page.locator(".chart-field polyline")).toHaveAttribute("points", /.+/);
  await expect(page.locator(".ua-card")).toHaveCount(0);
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
test("help switches control guides and preserves credits on small screens", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Help").click();
  const panel = page.locator(".flight-help");
  for (const [device, label] of [
    ["Keyboard", "Scroll wheel"],
    ["Touch", "Hold double arrow"],
    ["Controller", "D-pad"],
  ]) {
    await button(device).click();
    await expect(button(device)).toHaveAttribute("aria-pressed", "true");
    await expect(panel).toContainText(label);
    expect(
      await panel.evaluate((p) =>
        [p, ...p.querySelectorAll(".pref-nav,.pref-body")].every(
          (n) => n.scrollWidth <= n.clientWidth,
        ),
      ),
    ).toBe(true);
  }
  await button("Flight guide and credits").click();
  await expect(panel).toContainText("Autopilot");
  await expect(panel.getByRole("link", { name: "License" })).toBeVisible();
  await button("Back to controls").click();
  await expect(panel).toContainText("D-pad");
  await button("Close").click();
  await expect(panel).toHaveCount(0);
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
  await expect(
    page.getByRole("group", { name: "Settings sections" }).getByRole("button"),
  ).toHaveCount(3);
  await expect(page.getByText("Show FPS")).toHaveCount(0);
  await expect(page.locator(".pref-body")).toBeVisible();
  await select("Flight speed", "Custom");
  await page.getByRole("slider", { name: "Custom speed" }).press("ArrowRight");
  await select("Graphics quality", "Low");
  await button("Flight").click();
  await toggle("Invert horizontal look").click();
  await button("Explore").click();
  await toggle("Planet labels").click();
  await toggle("Orbit paths").click();
  await toggle("Constellations").click();
  await select("Time scale", "Paused");
  await select("Planet scale", "Realistic");
  await select("Distance units", "ly");
  await expect(page.locator(".orbit-labels").getByText("Saturn")).toBeVisible();
  await button("General").click();
  await page.getByRole("slider", { name: "Master volume" }).press("ArrowRight");
  await toggle("Fullscreen").click();
  await expect(toggle("Fullscreen")).toBeChecked();
  await toggle("Fullscreen").click();
  await expect(toggle("Fullscreen")).not.toBeChecked();
  await toggle("Reduced motion").click();

  await toggle("Resume exploration").click();

  await button("Open vehicles").click();
  await page.getByRole("button", { name: /Rocket/ }).click();
  await page.reload();
  await button("Open destinations").click();
  await expect(button("Earth")).toContainText(" ly", { timeout: 15000 });
  await button("Open vehicles").click();
  await expect(page.getByRole("button", { name: /Rocket/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button("Settings").click();
  await expect(page.getByRole("combobox", { name: "Graphics quality" })).toHaveValue("Low");
  await expect(toggle("Reduced motion")).toBeChecked();
  await button("Flight").click();
  await expect(toggle("Invert horizontal look")).toBeChecked();
  await button("Reset to defaults").click();
  await button("Cancel").click();
  await expect(toggle("Invert horizontal look")).toBeChecked();
  await button("Reset to defaults").click();
  await button("Reset").click();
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
test("J2000 planet positions use ecliptic coordinates in scene units", () => {
  const { orbit, kmPerUnit } = require("../src/components/orbits");
  const { AU } = require("../src/components/universeCatalog");
  const { minutesSinceJ2000 } = require("../src/components/planetOrbits");
  expect(minutesSinceJ2000(Date.UTC(2000, 0, 1, 12))).toBe(0);
  const [y, z, x] = orbit("Earth", 0).map((a) => a / AU);
  expect(x).toBeCloseTo(-0.17717, 3);
  expect(y).toBeCloseTo(0.96721, 3);
  expect(z).toBeCloseTo(0, 4);
  expect(orbit("Mercury", 0)[1] / AU).toBeCloseTo(-0.0246, 3);
  expect(Math.hypot(...orbit("The Moon", 321)) * kmPerUnit).toBeCloseTo(384400);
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
  const pilot = button("Switch to pilot view");
  const chase = button("Switch to chase view");
  const notice = page.locator(".orbit-camera-notice");
  await pilot.hover();
  await expect(pilot.locator("span")).toHaveText("Switch to pilot view (C)");
  await expect(pilot.locator("span")).toBeVisible();
  await pilot.click();
  await expect(page.locator("aside")).toHaveCount(0);
  await expect(notice).toHaveText("Pilot view");
  await chase.click();
  await expect(notice).toHaveText("Chase view");
  await expect(pilot).toBeVisible();
  await page.keyboard.press("c");
  await expect(chase).toBeVisible();
  await expect(notice).toHaveText("Pilot view");
  await page.keyboard.press("c");
  await expect(notice).toHaveText("Chase view");
  await expect(notice).toBeEmpty();
  await button("Open destinations").click();
  await expect(page.locator("aside")).not.toContainText(/Vehicles|Suits|Lunar white/);
  const { entries } = require("../src/components/universeCatalog");
  await expect(page.locator(".destinations button")).toHaveCount(entries.length);
  await expect(
    page.locator("aside").getByRole("button", { name: "Close", exact: true }),
  ).toBeVisible();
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
  await page.locator("aside").getByRole("button", { name: "Close", exact: true }).click();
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
  for (const name of ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Uranus", "Neptune"]) {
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
        await expect(page.locator(".orbit-stats")).toContainText(/ETA \d+s/);
        const progress = page.getByRole("progressbar", { name: "Flight progress" });
        await expect(progress).toHaveAttribute("aria-valuetext", /covered · .* left/);
        await expect(progress).not.toHaveAttribute("aria-valuenow", "0");
        await expect(page.locator(".orbit-stats")).toContainText(/Covered [\d,.]+ (km|AU)/);
        await expect(page.locator(".orbit-stats")).toContainText(/Speed [\d,]+ km\/s/);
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
  await expect(page.locator(".orbit-stats")).toContainText(/ETA \d+s/);
  await expect(page.locator(".orbit-arrival strong")).toHaveText("Saturn", {
    timeout: 25000,
  });
  await expect(page.locator(".orbit-arrival")).toBeHidden({ timeout: 25000 });
  await expect(page.getByRole("button", { name: "Show object details" })).toHaveCount(0);
  await expect(page.locator("aside")).toHaveCount(0);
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
    const { elements, planetPath } = require("../src/components/planetOrbits");
    const { coordinate } = require("../src/components/deepSpace");
    const { Vector3 } = require("three");
    const e = elements[name][0][1];
    const a = systems[name][1];
    const path = planetPath(name, 0);
    expect(Math.hypot(...path[0]) / a).toBeCloseTo(1 - e, 6);
    expect(Math.hypot(...path[128]) / a).toBeCloseTo(1 + e, 6);
    const samples = Array.from({ length: 120 }, (_, i) => {
      const t = (period * i) / 120;
      const p = new Vector3(...orbit(name, t));
      const step = new Vector3(...orbit(name, t + 1)).sub(p);
      return { r: p.length(), speed: step.length(), area: p.cross(step).length() };
    }).sort((a, b) => a.r - b.r);
    expect(samples[0].speed).toBeGreaterThan(samples.at(-1).speed);
    expect(samples[0].area / samples.at(-1).area).toBeCloseTo(1, 2);
    const target = coordinate(name, 0, new Vector3(), new Vector3());
    expect(target.toArray()).toEqual(start);
    expect(target.distanceTo(new Vector3(...orbit(name, period))) / a).toBeLessThan(0.002);
  }
});
test("unified map uses a linear scale with simulation time and both camera views", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await expect(button("Open solar orbits")).toHaveCount(0);
  await button("Open astronomical map").click();
  await button("Zoom in").click();
  await expect(page.locator(".ua-scale small")).toHaveText(/^14 AU radius/);
  await expect(button("Solar orbits")).toHaveCount(0);
  const map = page.getByRole("region", { name: "Universe map" });
  await expect(map).toHaveAttribute("data-planets", "false");
  await expect(page.locator(".ua-scale time")).toContainText(new Date().toISOString().slice(0, 10));
  const speed = page.getByLabel("Orbit time scale");
  await speed.selectOption("86400");
  const stamp = await page.locator(".ua-scale time").textContent();
  await expect(page.locator(".ua-scale time")).not.toHaveText(stamp);
  await speed.selectOption("0");
  await expect(button("Top-down view")).toHaveAttribute("aria-pressed", "true");
  await button("Top-down view").click();
  await expect(button("Top-down view")).toHaveAttribute("aria-pressed", "false");
  const paused = await page.locator(".ua-scale time").textContent();

  await expect(button("Realistic spacing")).toHaveCount(0);
  await expect(page.locator(".ua-scale small")).toContainText("True scale");
  await expect(page.locator(".ua-scale time")).toHaveText(paused);
  await button("Now").click();
  await expect(speed).toHaveValue("1");
  await expect(page.locator(".ua-scale small")).toHaveText(/^14 AU radius/);

  const search = page.getByRole("textbox", { name: "Search universe" });
  await search.fill("Mars");
  await search.press("Enter");
  await expect(page.locator(".ua-target")).toContainText("Mars");
  await button("About this map").click();
  await button("Close map guide").click();
  await expect(map).toHaveAttribute("data-planets", "false");
  await button("Close").click();
  expect(errors).toEqual([]);
});
