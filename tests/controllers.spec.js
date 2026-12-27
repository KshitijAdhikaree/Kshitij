const { test, expect } = require("@playwright/test");
const url = () =>
  new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href;
const button = (page, name) => page.getByRole("button", { name, exact: true });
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
    await button(page, "Joysticks").click();
    await page.getByRole("slider", { name: "Joystick opacity" }).press("ArrowLeft");
    await page.getByRole("slider", { name: "Joystick size" }).press("End");
    await button(page, "Settings").click();
    expect((await move.boundingBox()).width).toBeGreaterThan(boxes[0].width);
    await button(page, "Settings").click();
    await button(page, "Joysticks").click();
    await page.getByRole("combobox", { name: "Virtual joysticks" }).selectOption("Off");
    await button(page, "Settings").click();
    await expect(move).toHaveCount(0);
    await page.reload();
    await button(page, "Settings").click();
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
  await expect(button(page, "FPP")).toBeVisible({ timeout: 20000 });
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
  await button(page, "Joysticks").click();
  await expect(page.locator(".pad-status")).toContainText("Flight test pad");
  await page.evaluate(() => {
    window.pad.connected = false;
  });
  await expect(page.locator(".pad-status")).toContainText("connect");
  expect(errors).toEqual([]);
});
