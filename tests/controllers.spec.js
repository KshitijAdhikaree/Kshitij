const { test, expect } = require("@playwright/test");
const url = () =>
  new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href;
const button = (page, name) => page.getByRole("button", { name, exact: true });
test("vehicle thrust, braking and steering have distinct responses", () => {
  const { Vector3 } = require("three");
  const { fleet } = require("../src/components/flightOptions");
  const { steerVehicle, vehicleLimit } = require("../src/components/vehicleMotion");
  const settings = { speed: 1, braking: true, drift: false };
  const forward = new Vector3(0, 0, -1);
  const idle = new Vector3();
  const right = new Vector3(1, 0, 0);
  const responses = fleet.slice(1).map(({ handling }) => {
    const fly = (input, start, seconds, boost = false, fps = 60, gap = Infinity) => {
      const v = forward.clone().multiplyScalar(start);
      const limit = vehicleLimit(handling, 4000, gap, settings);
      for (let i = 0; i < seconds * fps; i++)
        steerVehicle(v, input, handling, limit, boost, settings, 1 / fps);
      return v;
    };
    const launch = fly(forward, 0, 1).length();
    expect(fly(forward, 0, 1, false, 30).length()).toBeCloseTo(launch, 5);
    expect(fly(forward, 0, 1, true).length()).toBeGreaterThan(launch);
    expect(fly(forward, 0, 4, false, 60, 0).length()).toBeCloseTo(handling.docking);
    expect(fly(forward, 0, 4, true, 60, 0).length()).toBeCloseTo(handling.docking * 2);
    settings.drift = true;
    expect(fly(idle, 10, 1).length()).toBe(10);
    settings.drift = false;
    return { launch, coast: fly(idle, 10, 0.5).length(), slip: -fly(right, 10, 0.5).z };
  });
  const [car, shuttle, rocket, cruiser] = responses;
  expect(rocket.launch).toBeGreaterThan(car.launch);
  expect(car.launch).toBeGreaterThan(shuttle.launch);
  expect(shuttle.launch).toBeGreaterThan(cruiser.launch);
  expect(shuttle.coast).toBeLessThan(car.coast);
  expect(car.coast).toBeLessThan(rocket.coast);
  expect(rocket.coast).toBeLessThan(cruiser.coast);
  expect(car.slip).toBeLessThan(shuttle.slip);
  expect(shuttle.slip).toBeLessThan(rocket.slip);
  expect(rocket.slip).toBeLessThan(cruiser.slip);
});
test("manual shuttle approach shows only temporary arrival text", async ({ page }) => {
  const { orbit, systems } = require("../src/components/orbits");
  const position = orbit("Saturn", 0);
  position[2] += systems.Saturn[0] + 4;
  await page.addInitScript((position) => {
    localStorage.setItem("orbit.settings.v1", JSON.stringify({ resume: true, quality: "Low" }));
    localStorage.setItem(
      "orbit.trip.v1",
      JSON.stringify({
        ride: 2,
        finish: 0,
        origin: [0, 0, 0],
        position,
        pitch: 0,
        yaw: 0,
        distance: 6,
        epoch: "J2000",
        time: 0,
        liveClock: false,
      }),
    );
  }, position);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url());
  await page.getByRole("button", { name: "Skip to flight" }).click({ timeout: 30000 });
  await expect(page.locator(".flight-loader")).toHaveCount(0, { timeout: 10000 });
  await page.keyboard.down("w");
  const title = page.locator(".orbit-arrival");
  await expect(title).toBeVisible({ timeout: 25000 });
  await page.keyboard.up("w");
  await expect(title.locator("strong")).toHaveText("Saturn");
  await expect(page.locator("aside, .orbit-autopilot")).toHaveCount(0);
  const shutter = button(page, "Take photo");
  await expect(shutter).toBeInViewport();
  expect((await shutter.boundingBox()).x).toBeGreaterThan(300);
  await shutter.click();
  const preview = page.getByRole("dialog", { name: "Photo preview" });
  await expect(preview).toBeVisible();
  await button(page, "Retake").click();
  await expect(shutter).toBeVisible();
  await shutter.click();
  await expect(preview.getByRole("img", { name: "Saturn from space" })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("preview.png") });
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async write([item]) {
          window.copiedImage = (await item.getType("image/png")).size;
        },
      },
    });
  });
  await button(page, "Share").click();
  await expect(preview.getByRole("status")).toContainText("Photo copied");
  const download = page.waitForEvent("download", { timeout: 15000 });
  await preview.getByRole("link", { name: "Download" }).click();
  const file = test.info().outputPath("Saturn.png");
  await (await download).saveAs(file);
  const png = require("node:fs").readFileSync(file);
  expect(await page.evaluate(() => window.copiedImage)).toBe(png.length);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1920, 1080]);
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await expect(title).toBeHidden({ timeout: 20000 });
  await expect(shutter).toBeVisible();
  await expect(button(page, "Show object details")).toHaveCount(0);
});
test("spacewalk accelerates progressively and brakes at the surface", () => {
  const { Vector3 } = require("three");
  const { spacewalkLimit, steerSuit } = require("../src/components/spacewalk");
  const settings = { speed: 1, braking: true, drift: false };
  const forward = new Vector3(0, 0, -1);
  const velocity = new Vector3();
  function fly(seconds, gap, boost = false, input = forward, fps = 60) {
    const limit = spacewalkLimit(gap, settings);
    for (let i = 0; i < seconds * fps; i++)
      steerSuit(velocity, input, limit, boost, settings, 1 / fps);
    return velocity.length();
  }
  expect(fly(0.1, Infinity)).toBeLessThan(0.3);
  const oneSecond = fly(0.9, Infinity);
  expect(oneSecond).toBeGreaterThan(3);
  expect(oneSecond).toBeLessThan(4);
  velocity.setScalar(0);
  expect(fly(1, Infinity, false, forward, 30)).toBeCloseTo(oneSecond, 5);
  expect(fly(5, Infinity)).toBeCloseTo(32);
  expect(fly(0.1, Infinity, true)).toBeLessThan(40);
  expect(fly(4, Infinity, true)).toBeCloseTo(64);
  expect(fly(3, 0)).toBeCloseTo(0.75);
  expect(fly(2, 0, true)).toBeCloseTo(1.5);
  expect(fly(2, 0, false, forward.clone().multiplyScalar(0.25))).toBeCloseTo(0.1875);
  const stopped = new Vector3();
  settings.drift = true;
  const coast = velocity.length();
  expect(fly(2, 0, false, stopped)).toBe(coast);
  settings.drift = false;
  expect(fly(0.1, 0, false, stopped)).toBeGreaterThan(0);
  expect(fly(1, 0, false, stopped)).toBe(0);
  settings.braking = false;
  expect(spacewalkLimit(0, settings)).toBe(spacewalkLimit(Infinity, settings));
});
test("stick filtering handles diagonal motion and dead zones", () => {
  const { stick } = require("../src/components/flightController");
  const settings = { deadZone: 15, stickSensitivity: 1 };
  expect(stick(0.08, -0.08, settings)).toEqual([0, 0]);
  expect(stick(1, 0, settings)).toEqual([1, 0]);
  expect(Math.hypot(...stick(-1, 1, settings))).toBeCloseTo(1);
  expect(stick(0.575, 0, settings)[0]).toBeCloseTo(0.5);
  expect(stick(0.575, 0, { ...settings, stickSensitivity: 2 })[0]).toBeCloseTo(1);
});
test.describe("Touch", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("automatic thumbsticks, live steering and saved preferences", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url());
    const move = button(page, "Flight joystick"),
      look = button(page, "Camera joystick");
    await expect(look).toBeVisible({ timeout: 15000 });
    const buttons = page.locator(".flight-pads button");
    const boxes = await buttons.evaluateAll((nodes) =>
      nodes.map((el) => el.getBoundingClientRect().toJSON()),
    );
    for (const [i, box] of boxes.entries()) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(390);
      if (i) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right);
    }
    await button(page, "Open destinations").click();
    await button(page, "Neptune").click();
    const cancel = button(page, "Cancel autopilot");
    await expect(cancel).toBeVisible();
    async function drag(stick) {
      const b = await stick.boundingBox();
      await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width * 0.86, b.y + b.height * 0.5);
      await expect(stick).toHaveAttribute("data-held", /\d+/);
    }
    await drag(look);
    await expect(cancel).toBeVisible();
    await page.mouse.up();
    await drag(move);
    await expect(cancel).toHaveCount(0);
    await page.mouse.up();
    await expect(move).not.toHaveAttribute("data-held", /\d+/);
    await button(page, "Settings").click();
    await button(page, "Flight").click();
    await button(page, "Joysticks").click();
    await page.getByRole("slider", { name: "Joystick opacity" }).press("ArrowLeft");
    await page.getByRole("slider", { name: "Joystick size" }).press("End");
    await button(page, "Settings").click();
    expect((await move.boundingBox()).width).toBeGreaterThan(boxes[0].width);
    await button(page, "Settings").click();
    await button(page, "Flight").click();
    await button(page, "Joysticks").click();
    await page.getByRole("combobox", { name: "Virtual joysticks" }).selectOption("Off");
    await button(page, "Settings").click();
    await expect(move).toHaveCount(0);
    await page.reload();
    await button(page, "Settings").click();
    await button(page, "Flight").click();
    await button(page, "Joysticks").click();
    await expect(page.getByRole("slider", { name: "Joystick opacity" })).toHaveValue("77");
    await expect(page.getByRole("combobox", { name: "Virtual joysticks" })).toHaveValue("Off");
    expect(errors).toEqual([]);
  });
});
test("standard gamepad maps buttons, filters drift, rumbles and disconnects", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.pulses = [];
    window.pad = {
      id: "Flight test pad",
      mapping: "standard",
      index: 0,
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      vibrationActuator: { playEffect: (mode) => window.pulses.push(mode) },
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => [window.pad] });
  });
  await page.goto(url());
  const press = async (i, on = true) =>
    page.evaluate(
      ([index, down]) => {
        window.pad.buttons[index] = { pressed: down, value: Number(down) };
      },
      [i, on],
    );
  const axis = async (index, value) =>
    page.evaluate(
      ([i, v]) => {
        window.pad.axes[i] = v;
      },
      [index, value],
    );
  await expect(button(page, "Flight joystick")).toHaveCount(0);
  await press(3);
  await expect(button(page, "Switch to chase view")).toBeVisible({ timeout: 20000 });
  await press(3, false);
  await press(9);
  await expect(page.getByRole("heading", { name: "Destinations" })).toBeVisible();
  await press(9, false);
  await press(13);
  await expect(page.locator(".destinations [data-pad-focus]")).toHaveCount(1);
  await press(13, false);
  await press(0);
  const cancel = button(page, "Cancel autopilot");
  await expect(cancel).toBeVisible();
  await press(0, false);
  await axis(0, 0.06);
  await axis(2, 0.65);
  await expect(page.locator(".orbit-stats")).toContainText("km/s");
  await expect(cancel).toBeVisible();
  await axis(0, 0.7);
  await expect(cancel).toHaveCount(0);
  await axis(0, 0);
  await axis(2, 0);
  await press(0);
  await expect.poll(() => page.evaluate(() => window.pulses)).toContain("dual-rumble");
  await press(0, false);
  await press(2);
  await expect(page.getByRole("region", { name: "Universe map" })).toBeVisible();
  await press(2, false);
  await press(1);
  await expect(page.getByRole("region", { name: "Universe map" })).toHaveCount(0);
  await press(1, false);
  await button(page, "Open destinations").click();
  await button(page, "Neptune").click();
  await press(7);
  await expect(cancel).toHaveCount(0);
  await press(7, false);
  await button(page, "Settings").click();
  await button(page, "Flight").click();
  await button(page, "Joysticks").click();
  await expect(page.locator(".pad-status")).toContainText("Flight test pad");
  await page.evaluate(() => {
    window.pad.connected = false;
  });
  await expect(page.locator(".pad-status")).toContainText("connect");
  expect(errors).toEqual([]);
});
