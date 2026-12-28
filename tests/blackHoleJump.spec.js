const { test, expect } = require("@playwright/test");
const T = require("three");
const {
  crossing,
  threshold,
  chooseExit,
  captureField,
  observation,
  beginJump,
  advanceJump,
  arrivalTitle,
  frameJump,
} = require("../src/components/blackHoleJump");
const { entries, horizon, catalog } = require("../src/components/universeCatalog");
const { coordinate } = require("../src/components/deepSpace");
const { systems } = require("../src/components/orbits");
test("black hole stays visible at High and Ultra from different inclinations", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (/Shader Error|WebGLProgram|INVALID_OPERATION/.test(m.text())) errors.push(m.text());
  });
  await page.setViewportSize({ width: 800, height: 520 });
  await page.addInitScript((origin) => {
    const [quality, angle] = location.hash.slice(1).split(",");
    const pitch = Number(angle);
    localStorage.setItem("orbit.settings.v1", JSON.stringify({ resume: true, quality }));
    localStorage.setItem(
      "orbit.trip.v1",
      JSON.stringify({
        ride: 0,
        finish: 0,
        origin,
        position: [0, -15 * Math.sin(pitch), 15 * Math.cos(pitch)],
        pitch,
        yaw: 0,
        distance: 6,
        first: true,
        time: 0,
      }),
    );
  }, catalog["Gaia BH1"].center);
  for (const [quality, angle] of [
    ["High", 0],
    ["Ultra", 0],
    ["Ultra", 0.5],
  ]) {
    await page.goto(
      new URL(
        "/astronaut-404?view=" + quality + angle + "#" + quality + "," + angle,
        test.info().project.use.baseURL || "http://localhost:3100",
      ).href,
    );
    await page.getByRole("button", { name: "Skip to flight" }).click({ timeout: 30000 });
    await expect(page.locator(".flight-loader")).toHaveCount(0, { timeout: 10000 });
    const shot = await page.screenshot({ path: test.info().outputPath(quality + angle + ".png") });
    const pixels = await page.evaluate(
      async (data) => {
        const image = await createImageBitmap(await (await fetch(data)).blob());
        const ctx = new OffscreenCanvas(800, 520).getContext("2d");
        ctx.drawImage(image, 0, 0, 800, 520);
        image.close();
        const line = ctx.getImageData(0, 260, 800, 1).data;
        let glowing = 0;
        for (let i = 0; i < line.length; i += 4)
          if (line[i] > 110 && line[i] > line[i + 2] + 30) glowing++;
        return { glowing, shadow: line[400 * 4] };
      },
      "data:image/png;base64," + shot.toString("base64"),
    );
    expect(pixels.shadow).toBeLessThan(30);
    expect(pixels.glowing).toBeGreaterThan(60);
  }
  expect(errors).toEqual([]);
});
const worlds = entries.map(({ name }) => ({
  name,
  scale: new T.Vector3().setScalar(systems[name][0]),
  position: new T.Vector3(),
}));
test("arrival titles use Earth-relative distance and identify unnamed directions", () => {
  const earth = new T.Vector3(15, 42, -100);
  const position = new T.Vector3(15, 42, -90);
  expect(arrivalTitle({ name: "Saturn", position }, earth)).toEqual({
    title: "Saturn",
    label: "Nearby planet",
    distance: "200,000 km from Earth",
  });
  expect(arrivalTitle({ position }, earth).label).toMatch(/RA 0.00° +DEC 0.00°/);
});
test("capture threshold and safe outer boundary", () => {
  for (const h of worlds.filter((o) => catalog[o.name].type === "Black hole")) {
    const p = new T.Vector3(0, 0, observation(h)),
      v = new T.Vector3();
    captureField(h, p, v, 0.05, false);
    expect(v.length()).toBe(0);
    p.z -= 0.5;
    captureField(h, p, v, 0.05, false);
    expect(v.z).toBeLessThan(0);
    v.z = 20;
    captureField(h, p, v, 0.05, true);
    expect(v.z).toBeGreaterThan(0);
    v.z = -36000;
    expect(crossing(p, v, 0.05, h.position, threshold(h))).toBeCloseTo(
      (p.z - threshold(h)) / 36000,
      8,
    );
    p.x = 30;
    expect(crossing(p, v, 0.05, h.position, threshold(h))).toBe(Infinity);
  }
});
test("landmark and open space exits have safe camera clearance", () => {
  let seed = 4321;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const types = new Set(),
    recent = [];
  for (let i = 0; i < 160; i++) {
    const spin = new T.Quaternion().setFromEuler(new T.Euler(random(), random() * 6, 0));
    const exit = chooseExit(worlds, spin, i, recent, random);
    types.add(!!exit.name);
    expect(exit.origin.length() + exit.position.length()).toBeLessThan(horizon);
    if (exit.name) expect(recent).not.toContain(exit.name);
    recent.unshift(exit.name || exit.origin.toArray());
    recent.splice(3);
    const margin = Math.min(
      ...worlds.map(
        (b) =>
          coordinate(b.name, i, exit.origin, new T.Vector3()).distanceTo(exit.position) -
          observation(b),
      ),
    );
    expect(margin).toBeGreaterThan(17);
  }
  expect(types.size).toBe(2);
});
test("a complete orbit respects sideways flight and restores the original camera", () => {
  const body = worlds.find((w) => w.name === "Gaia BH1");
  const camera = new T.PerspectiveCamera(60, 1.5);
  const pilot = new T.Group();
  const heading = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
  const normal = new T.Vector3(0, 1, 6);
  const exit = { position: new T.Vector3() };
  const j = beginJump(body, new T.Vector3(0, 0, threshold(body)), camera, heading, exit, false);
  const v = new T.Vector3();
  while (j.time < j.end) {
    advanceJump(j, 1 / 30, pilot.position, v);
    camera.position.copy(normal);
    camera.quaternion.identity();
    frameJump(j, camera, pilot, 2, false);
    if (j.time > 4.5 && j.time < 6.5) expect(camera.position.x).toBeLessThan(-3);
    if (j.time > 8.6 && j.time < 8.9) expect(camera.position.x).toBeGreaterThan(3);
  }
  expect(camera.position.distanceTo(normal)).toBeLessThan(1e-6);
  expect(camera.quaternion.w).toBeCloseTo(1);
});
for (const [hole, ride, first] of [
  ["Gaia BH1", 2, false],
  ["Sagittarius A*", 0, true],
]) {
  test(hole + " observation, capture, reveal and resume", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (/Shader Error|WebGLProgram/.test(m.text())) errors.push(m.text());
    });
    const origin = catalog[hole].center;
    const settings = {
      remember: true,
      resume: true,
      quality: "Low",
      gravity: first,
      motion: first,
      volume: 15,
    };
    const trip = {
      ride,
      finish: 2,
      origin,
      position: [0, 0, 36],
      pitch: 0,
      yaw: 0,
      distance: 6,
      first,
      time: 0,
    };
    await page.addInitScript(
      ({ trip, settings }) => {
        if (!localStorage.getItem("orbit.trip.v1")) {
          localStorage.setItem("orbit.settings.v1", JSON.stringify(settings));
          localStorage.setItem("orbit.trip.v1", JSON.stringify(trip));
        }
      },
      { trip, settings },
    );
    await page.setViewportSize(first ? { width: 390, height: 844 } : { width: 880, height: 610 });
    await page.goto(
      new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
    );
    const root = page.locator(".orbit");
    const button = (name) => page.getByRole("button", { name, exact: true });
    await button("Open destinations").click();
    await button(hole).click();
    const arrival = page.locator(".orbit-arrival");
    await expect(arrival).toBeVisible({ timeout: 32000 });
    await expect(arrival.locator("strong")).toHaveText(hole);
    await expect(arrival).toContainText("from Earth");
    await expect(page.locator("aside")).toHaveCount(0);
    await expect(arrival).toBeHidden({ timeout: 32000 });
    await expect(button("Show object details")).toHaveCount(0);
    await expect(page.locator("aside")).toHaveCount(0);
    // Reduced motion can finish capture in less than one Playwright polling interval.
    await root.evaluate((node) => {
      window.jumpStages = [];
      const observer = new MutationObserver(() => {
        window.jumpStages.push(node.dataset.jump);
        if (!node.dataset.jump) observer.disconnect();
      });
      observer.observe(node, { attributeFilter: ["data-jump"] });
    });
    await page.keyboard.down("w");
    const shutter = button("Take photo");
    const preview = page.getByRole("dialog", { name: "Photo preview" });
    if (!first) {
      await page.waitForFunction(() => window.jumpStages.includes("capture"), null, {
        timeout: 51000,
      });
      await shutter.click({ timeout: 6000 });
      await expect(preview.getByRole("img", { name: hole + " from space" })).toBeVisible({
        timeout: 15000,
      });
      await expect(root).toHaveAttribute("data-jump", "capture");
      await button("Retake").click();
    }
    await page.waitForFunction(() => window.jumpStages.includes("reveal"), null, {
      timeout: 51000,
    });
    expect(await page.evaluate(() => window.jumpStages.slice(0, 3))).toEqual([
      "capture",
      "blackout",
      "reveal",
    ]);
    await expect(button("Open destinations")).toBeHidden();
    const title = page.locator(".orbit-arrival");
    await expect(title).toContainText("from Earth");
    await page.waitForFunction(
      () => {
        const line = document.querySelector(".orbit-arrival span:last-child");
        return line.offsetWidth > 0 && Number(getComputedStyle(line).opacity) > 0.8;
      },
      null,
      { timeout: 12000 },
    );
    await expect(title).toBeVisible();
    expect(await title.evaluate((node) => node.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(shutter).toBeVisible();
    if (!first) {
      const destination = await title.locator("strong").textContent();
      await shutter.click();
      await expect(preview.getByRole("img", { name: destination + " from space" })).toBeVisible({
        timeout: 15000,
      });
      await expect(root).toHaveAttribute("data-jump", "reveal");
      await button("Retake").click();
      await page.keyboard.down("a");
      await page.keyboard.up("a");
    }
    await expect(root).not.toHaveAttribute("data-jump", /.+/, { timeout: 13000 });
    await page.keyboard.up("w");
    await expect(title).toBeHidden();
    await expect(shutter).toBeVisible();
    await expect(button(first ? "Switch to chase view" : "Switch to pilot view")).toBeVisible();
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem("orbit.trip.v1")));
    expect(after.scenery.rotation).toHaveLength(4);
    expect(after.ride).toBe(ride);
    expect(after.first).toBe(first);
    expect(after.finish).toBe(2);
    expect(after.origin).not.toEqual(origin);
    await page.reload();
    await button("Open astronomical map").click();
    await expect(page.getByRole("region", { name: "Universe map" })).toBeVisible({
      timeout: 18000,
    });
    await expect(page.locator(".ua-ship")).toBeVisible();
    await button("Close").click();
    await button("Open destinations").click();
    await button("Earth").click();
    await expect(button("Cancel autopilot")).toBeVisible();
    await button("Cancel autopilot").click();
    expect(errors).toEqual([]);
  });
}
