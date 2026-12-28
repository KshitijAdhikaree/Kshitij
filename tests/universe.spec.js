const { test, expect } = require("@playwright/test");
test("the solar belts stay flattened while the Oort Cloud surrounds the Sun", () => {
  const { population } = require("../src/components/solarRegions");
  for (const [name, min, max] of [
    ["Asteroid belt", 2, 3.4],
    ["Kuiper belt", 30, 50],
    ["Oort Cloud", 3000, 100000],
  ]) {
    const points = population(name);
    const radii = points.map(([x, y, z]) => Math.hypot(x, y, z));
    expect(Math.min(...radii)).toBeGreaterThanOrEqual(min);
    expect(Math.max(...radii)).toBeLessThanOrEqual(max);
    const latitude = points.map(([, y], i) => y / radii[i]);
    if (name === "Oort Cloud") {
      expect(latitude.filter((v) => v > 0.8).length / points.length).toBeCloseTo(0.1, 1);
      expect(latitude.filter((v) => v < -0.8).length / points.length).toBeCloseTo(0.1, 1);
    } else {
      expect(latitude.filter((v) => Math.abs(v) < 0.2).length / points.length).toBeGreaterThan(0.8);
    }
  }
});
test("minimap projects local offsets and zooms smoothly on approach", () => {
  const { localProjection } = require("../src/components/localProjection");
  const sample = (z, previous) =>
    localProjection(
      { bodies: [{ x: 3, y: 4, z, radius: 2 }], velocity: [0, 0, -1] },
      240,
      150,
      0,
      previous,
      0.1,
    );
  const far = sample(-120);
  const approaching = sample(-12, far.span);
  const near = sample(-12);
  expect(near.nearest.range).toBe(13);
  expect(near.items[0].x - near.cx).toBeCloseTo((3 * near.radius) / near.span);
  expect(near.items[0].y - near.cy).toBeCloseTo((-12 * near.radius) / near.span);
  expect(near.angle).toBeCloseTo(-Math.PI / 2);
  expect(near.route.x).toBeCloseTo(near.items[0].x);
  expect(approaching.span).toBeLessThan(far.span);
  expect(approaching.span).toBeGreaterThan(near.span);
  expect(near.items[0].size).toBeGreaterThan(far.items[0].size);
});
test("minimap stays fixed and opens the full map as one control", async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 680 });
  await page.goto("/astronaut-404");
  const mini = page.locator("#orbit-minimap");
  const radar = mini.getByRole("button", { name: "Open astronomical map" });
  await expect(mini.locator(".mini-readout")).toContainText("Saturn");
  const initial = await mini.boundingBox();
  await mini.hover();
  await expect(mini.getByRole("button")).toHaveCount(1);
  await radar.click();
  const search = page.getByRole("textbox", { name: "Search universe" });
  await search.fill("Mars");
  await search.press("Enter");
  await expect(page.locator(".ua-target")).toContainText("Mars");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(radar).toBeVisible();
  expect(await mini.boundingBox()).toEqual(initial);
  await page.setViewportSize({ width: 390, height: 660 });
  await expect(mini).toBeInViewport({ ratio: 1 });
  await radar.press("Enter");
  await expect(page.locator(".ua-target")).toContainText("Mars");
});
test("travel time increases with distance even when Auto changes drives", () => {
  const { planTransit } = require("../src/components/deepSpace");
  const { AU, LY, horizon } = require("../src/components/universeCatalog");
  const distances = [
    500,
    AU,
    30 * AU,
    299999,
    300000,
    LY,
    100 * LY,
    100.001 * LY,
    1e6 * LY,
    1.00001e6 * LY,
    horizon,
  ];
  for (const mode of ["Auto", "Hyperdrive", "Warp", "Jump"]) {
    let prior = 0;
    for (const length of distances) {
      const { duration } = planTransit(length, mode, 1);
      expect(duration).toBeGreaterThan(prior);
      expect(planTransit(length, mode, 2).duration).toBeCloseTo(duration / 2);
      prior = duration;
    }
  }
  expect(planTransit(499, "Auto", 1)).toBeNull();
  for (const [boundary, next] of [
    [100 * LY, "Warp"],
    [1e6 * LY, "Jump"],
  ]) {
    const before = planTransit(boundary, "Auto", 1);
    const after = planTransit(boundary * 1.00001, "Auto", 1);
    expect(after.drive).toBe(next);
    expect(after.duration).toBeCloseTo(before.duration, 4);
  }
});
test("drive approaches slow down across local and cosmic distances", () => {
  const { planTransit, transitFrame } = require("../src/components/deepSpace");
  const { horizon } = require("../src/components/universeCatalog");
  for (const length of [500, 180000, horizon]) {
    for (const mode of ["Auto", "Hyperdrive", "Warp", "Jump"]) {
      const leg = planTransit(length, mode, 1);
      let previous = length;
      for (let i = 1; i <= 100; i++) {
        leg.elapsed = (i / 100) * leg.duration;
        const { left, speed } = transitFrame(leg, 8);
        expect(left).toBeLessThan(previous);
        expect(speed).toBeGreaterThanOrEqual(0);
        if (i === 80) expect(left).toBeLessThan(21);
        previous = left;
      }
      expect(previous).toBe(8);
    }
  }
});
test("map returns to the pilot and launches each colored drive", async ({ page }) => {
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
  await button("Open astronomical map").click();
  await expect(button("Jump")).toHaveCount(0);
  await button("Back to astronaut").click();
  await expect(page.locator(".universe-atlas")).toHaveCount(0);
  const colors = new Set();
  for (const drive of ["Hyperdrive", "Warp", "Jump"]) {
    await button("Open astronomical map").click();
    const search = page.getByRole("textbox", { name: "Search universe" });
    await search.fill("Neptune");
    await search.press("Enter");
    await page.getByLabel("Travel drive").selectOption(drive);
    await expect(page.locator(".ua-selection")).toHaveAttribute("data-drive", drive);
    await button("Jump").evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished));
    });
    colors.add(await button("Jump").evaluate((el) => getComputedStyle(el).backgroundColor));
    await button("Jump").click();
    await expect(page.locator(".orbit-autopilot")).toContainText(drive);
    await expect(page.getByRole("progressbar", { name: "Flight progress" })).not.toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    await page.keyboard.press("w");
    await expect(page.locator(".orbit-autopilot")).toHaveCount(0);
  }
  expect(colors.size).toBe(3);
  expect(errors).toEqual([]);
});
test("map spacing stays linear and close-ups use available models", () => {
  const { projection } = require("../src/components/atlasProjection");
  const { names, AU } = require("../src/components/universeCatalog");
  const bodies = names.map(() => [0, 0, 0]);
  const earth = names.indexOf("Earth"),
    jupiter = names.indexOf("Jupiter");
  bodies[earth] = [AU, 0, 0];
  bodies[jupiter] = [5 * AU, 0, 0];
  const snap = { bodies, position: [0, 0, 0], velocity: [0, 0, 0] };
  const state = {
    yaw: 0,
    tilt: Math.PI / 2,
    pan: [0, 0],
    focus: 10,
    span: 35 * AU,
    selected: earth,
  };
  const frame = projection(snap, state, 1100, 740);
  const distance = (i) => frame.points[i][0] - frame.origin[0];
  expect(distance(jupiter) / distance(earth)).toBeCloseTo(5, 8);
  for (const [name, model] of [
    ["Andromeda", true],
    ["Oort Cloud", false],
  ]) {
    const selected = names.indexOf(name);
    const close = projection(
      snap,
      {
        ...state,
        selected,
        focus: selected,
        span: state.span / 1000,
      },
      1100,
      740,
    );
    const item = close.items.find((o) => o.i === selected);
    expect(item.diameter).toBeGreaterThan(40);
    expect(item.model).toBe(model);
  }
});
test("map search animates result clicks and Enter, including a changed center", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  await page.getByRole("button", { name: "Open astronomical map" }).click();
  const map = page.getByRole("region", { name: "Universe map" });
  const search = map.getByRole("textbox", { name: "Search universe" });
  const scale = map.locator(".ua-scale small");
  const { entries, kmPerUnit } = require("../src/components/universeCatalog");
  const { formatDistance } = require("../src/components/spaceDistance");
  const galaxy = entries.find((o) => o.name === "Andromeda");
  const far = formatDistance(Math.hypot(...galaxy.center) * 1.26 * kmPerUnit);
  const intermediate = (start, end) =>
    page.waitForFunction(
      ([a, b]) => {
        const label = document.querySelector(".ua-scale small").textContent;
        return !label.startsWith(a + " radius") && !label.startsWith(b + " radius");
      },
      [start, end],
      { timeout: 4000 },
    );
  await search.fill("Andromeda");
  await map
    .locator(".ua-results")
    .getByRole("button", { name: /Andromeda/ })
    .click();
  await intermediate("35 AU", far);
  await expect(scale).toContainText(far + " radius");
  await search.fill("Earth");
  await search.press("Enter");
  await intermediate(far, "35 AU");
  await expect(scale).toContainText("35 AU radius");
  const earth = map.locator(".ua-field").getByRole("button", { name: "Earth", exact: true });
  await expect(earth).toHaveAttribute("aria-pressed", "true");
  const sun = map.locator(".ua-field").getByRole("button", { name: "Sun", exact: true });
  await expect
    .poll(() =>
      sun.evaluate((el) => {
        const field = el.offsetParent;
        return Math.hypot(
          el.offsetLeft - field.clientWidth * 0.54,
          el.offsetTop - field.clientHeight * 0.472,
        );
      }),
    )
    .toBeLessThan(1);
  await expect(map.locator(".ua-field button")).toHaveCount(10);
  await search.fill("Neptune");
  await map
    .locator(".ua-results")
    .getByRole("button", { name: /Neptune/ })
    .click();
  await expect(map.locator(".ua-field [aria-pressed=true]")).toHaveAccessibleName("Neptune");
  await expect(scale).toContainText("35 AU radius");
  await expect(map.locator(".ua-field button")).toHaveCount(10);
  await expect(map.getByRole("button", { name: "Jump" })).toBeVisible();
});
test("zoom in follows the selection and zoom out widens the current view", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  const map = page.getByRole("region", { name: "Universe map" });
  const scale = map.locator(".ua-scale small");
  const target = map.locator(".ua-field [aria-pressed=true]");
  const distance = () =>
    target.evaluate((el) =>
      Math.hypot(
        el.offsetLeft - el.offsetParent.clientWidth * 0.54,
        el.offsetTop - el.offsetParent.clientHeight * 0.472,
      ),
    );
  await button("Jupiter").click();
  const pose = () => target.evaluate((el) => [el.offsetLeft, el.offsetTop, el.offsetWidth]);
  const original = await pose();
  const initial = await distance();
  expect(initial).toBeGreaterThan(30);
  await button("Zoom in").click();
  await page.waitForFunction(
    (start) => {
      const el = document.querySelector(".ua-field [aria-pressed=true]");
      const d = Math.hypot(
        el.offsetLeft - el.offsetParent.clientWidth * 0.54,
        el.offsetTop - el.offsetParent.clientHeight * 0.472,
      );
      return d > 2 && d < start - 2;
    },
    initial,
    { timeout: 4000 },
  );
  await expect(scale).toContainText("14 AU radius");
  await expect.poll(distance).toBeLessThan(1);
  const close = await pose();
  expect(close[2]).toBe(original[2]);
  await button("Zoom out").click();
  await expect(scale).toHaveText(/^35 AU radius/);
  await expect.poll(pose).toEqual(close);
  const search = map.getByRole("textbox", { name: "Search universe" });
  await search.fill("Earth");
  await search.press("Enter");
  await expect(map.locator(".ua-field button")).toHaveCount(10);
  await expect(target).toHaveAccessibleName("Earth");
  await page.mouse.move(410, 320);
  const earth = await pose();
  await page.mouse.wheel(0, -120);
  await page.mouse.wheel(0, -120);
  await expect.poll(async () => parseFloat(await scale.textContent())).toBeLessThan(18);
  expect((await pose())[2]).toBe(earth[2]);
  const before = parseFloat(await scale.textContent());
  await page.mouse.wheel(0, 120);
  await expect.poll(async () => parseFloat(await scale.textContent())).toBeGreaterThan(before + 2);
  await expect.poll(async () => (await pose())[2]).toBe(earth[2]);
});
test("zoom out restores marker size after changing the camera and reselecting", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  const planet = button("Jupiter");
  await planet.click();
  const width = () => planet.evaluate((el) => el.offsetWidth);
  const scale = page.locator(".ua-scale small");
  const original = await width();
  await button("Zoom in").click();
  await expect(scale).toHaveText(/^14 AU radius/);
  expect(await width()).toBe(original);
  await expect(page.locator(".ua-target")).toContainText("Selected");
  await expect(planet).toHaveAttribute("data-model", "false");
  for (let i = 0; i < 8; i++) await button("Zoom in").click();
  await expect(scale).toHaveText(/^1,372,566 km radius/);
  await expect(planet).toHaveAttribute("data-model", "true");
  const first = Math.round((2 * 71492 * 740 * 0.41) / 1372566);
  await expect.poll(width).toBe(first);
  expect(first).toBeGreaterThan(original);
  await button("Zoom in").click();
  await expect.poll(width).toBeGreaterThan(first);
  await button("Top-down view").click();
  await planet.click();
  await button("Zoom out").click();
  await expect.poll(width).toBe(first);
  for (let i = 0; i < 9; i++) await button("Zoom out").click();
  await expect(scale).toHaveText(/^35 AU radius/);
  await expect(planet).toHaveAttribute("data-model", "false");
  await expect.poll(width).toBe(original);
  await expect(planet).toHaveAttribute("aria-pressed", "true");
});
test("empty map clicks clear the card but dragging and zooming keep it", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  await button("Jupiter").click();
  const card = page.locator(".ua-card");
  await expect(card).toContainText("Jupiter");
  await page.mouse.move(330, 150);
  await page.mouse.down();
  await page.mouse.move(380, 160, { steps: 5 });
  await page.mouse.up();
  await expect(card).toContainText("Jupiter");
  await button("Zoom in").click();
  await expect(card).toContainText("Jupiter");
  await page.mouse.click(330, 150);
  await expect(card).toHaveCount(0);
  await expect(page.locator(".ua-field [aria-pressed=true]")).toHaveCount(0);
  await button("Zoom out").click();
  await expect(page.locator(".ua-scale small")).toHaveText(/^35 AU radius/);
  await expect(card).toHaveCount(0);
  await button("Jupiter").click();
  await expect(card).toContainText("Jupiter");
});
test("opening, resetting and reopening the map never choose an object", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  const empty = async () => {
    await expect(button("Zoom in")).toBeVisible();
    await expect(page.locator(".ua-card")).toHaveCount(0);
    await expect(page.locator(".ua-field [aria-pressed=true]")).toHaveCount(0);
  };
  await button("Open astronomical map").click();
  await empty();
  await button("Jupiter").click();
  await expect(page.locator(".ua-card")).toContainText("Jupiter");
  await button("Reset view").click();
  await empty();
  await button("Jupiter").click();
  await button("Zoom in").click();
  await button("Close").click();
  await button("Open astronomical map").click();
  await empty();
  await expect(page.locator(".ua-scale small")).toHaveText(/^35 AU radius/);
});
test.describe("Mobile map", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("minimap touch opens the full map even on a planet marker", async ({ page }) => {
    await page.goto("/astronaut-404");
    const mini = page.locator("#orbit-minimap");
    const saturn = mini.locator('[data-name="Saturn"]');
    await expect(saturn).toBeVisible();
    const box = await saturn.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole("textbox", { name: "Search universe" })).toBeVisible();
    await expect(page.locator(".ua-target")).toHaveCount(0);
    await page.getByRole("button", { name: "Close", exact: true }).tap();
    await expect(mini).toBeVisible();
  });
  test("pinch zoom anchors the moving midpoint without selecting an object", async ({ page }) => {
    await page.goto(
      new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
    );
    const button = (name) => page.getByRole("button", { name, exact: true });
    await button("Open astronomical map").click();
    const sun = () => button("Sun").evaluate((el) => [el.offsetLeft, el.offsetTop]);
    const [x, y] = await sun();
    const session = await page.context().newCDPSession(page);
    const touch = (type, points) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    const start = [
      [75, 300],
      [195, 300],
    ];
    const end = [
      [55, 330],
      [235, 330],
    ];
    const near = async (a, b) => {
      await expect
        .poll(async () => {
          const [sx, sy] = await sun();
          return Math.hypot(sx - a, sy - b);
        })
        .toBeLessThan(2);
    };
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await touch("touchStart", start);
    await touch("touchMove", end);
    await touch("touchEnd", []);
    await near(145 + (x - 135) * 1.5, 330 + (y - 300) * 1.5);
    await expect(page.locator(".ua-scale small")).toHaveText(/^23\.333 AU radius/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await touch("touchStart", end);
    await touch("touchMove", start);
    await touch("touchEnd", []);
    await near(x, y);
    await expect(page.locator(".ua-card")).toHaveCount(0);
  });
});
test("unselected wheel zoom keeps the map point under the cursor", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  const scale = page.locator(".ua-scale small");
  await expect(scale).toHaveText(/^35 AU radius/);
  const sun = () =>
    button("Sun").evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return [rect.left + rect.width / 2, rect.top + rect.height / 2];
    });
  async function scrollAt(x, y, delta) {
    const before = await sun();
    const ratio = Math.exp(-delta * 0.003);
    const expected = [x, y].map((v, i) => v + (before[i] - v) * ratio);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, delta);
    await expect
      .poll(async () => {
        const point = await sun();
        return Math.hypot(point[0] - expected[0], point[1] - expected[1]);
      })
      .toBeLessThan(0.1);
    await expect(page.locator(".ua-card")).toHaveCount(0);
  }
  await scrollAt(425, 225, -120);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await scrollAt(740, 475, 120);
  await expect(scale).toHaveText(/^35 AU radius/);
});
test("right map controls ease, accumulate taps and reset the camera", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  const scale = page.locator(".ua-scale small");
  await expect(scale).toContainText("35 AU radius");
  await button("Zoom in").dblclick();
  await page.waitForFunction(() => {
    const r = parseFloat(document.querySelector(".ua-scale small").textContent);
    return r > 5.6 && r < 35;
  });
  await expect(scale).toContainText("5.6 AU radius");
  await button("Zoom out").click();
  await expect(scale).toContainText("14 AU radius");
  const offset = () =>
    page
      .locator(".ua-ship")
      .evaluate((el) =>
        Math.hypot(
          el.offsetLeft - el.parentElement.clientWidth * 0.54,
          el.offsetTop - el.parentElement.clientHeight * 0.472,
        ),
      );
  const locate = button("Center on me");
  await expect(locate).toHaveAttribute("aria-pressed", "false");
  await locate.click();
  await expect.poll(offset).toBeLessThan(2);
  await expect(locate).toHaveAttribute("aria-pressed", "true");
  await locate.click();
  await expect(locate).toHaveAttribute("aria-pressed", "false");
  await locate.click();
  await expect(locate).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(400, 300);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(430, 330);
  await page.mouse.up({ button: "right" });
  await expect(locate).toHaveAttribute("aria-pressed", "false");
  await locate.click();
  await expect(locate).toHaveAttribute("aria-pressed", "true");
  await button("Reset view").click();
  await expect(locate).toHaveAttribute("aria-pressed", "false");
  await expect(scale).toContainText("35 AU radius");
  await expect.poll(offset).toBeGreaterThan(30);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("Zoom out").click();
  expect(await scale.textContent()).toContain("87.5 AU radius");
});
test("all map regions zoom in both directions and respect reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    new URL("/astronaut-404", test.info().project.use.baseURL || "http://localhost:3100").href,
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Open astronomical map").click();
  const scale = page.locator(".ua-scale small");
  await expect(scale).toContainText("35 AU radius");
  const { levels } = require("../src/components/atlasProjection");
  const { kmPerUnit } = require("../src/components/universeCatalog");
  const { formatDistance } = require("../src/components/spaceDistance");
  const radius = (i) => formatDistance(levels[i][1] * kmPerUnit) + " radius";
  const intermediate = (from, to) =>
    page.waitForFunction(
      ([start, end]) => {
        const text = document.querySelector(".ua-scale small").textContent;
        return !text.startsWith(start) && !text.startsWith(end);
      },
      [radius(from), radius(to)],
      { timeout: 4000 },
    );
  let from = 0;
  for (const to of [1, 2, 3, 4, 5, 6, 0]) {
    await page
      .getByRole("navigation", { name: "Map scale" })
      .getByRole("button", { name: levels[to][0], exact: true })
      .click();
    await intermediate(from, to);
    await expect(scale).toContainText(radius(to));
    from = to;
  }
  await button("Observable universe").click();
  await intermediate(0, 6);
  await button("Zoom in").click();
  await expect(page.locator(".ua-card")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("Milky Way").click();
  await expect(scale).toContainText(radius(3), { timeout: 600 });
  await button("Solar System").click();
  await expect(scale).toContainText("35 AU radius", { timeout: 600 });
});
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
  await expect(button("About this map")).toBeVisible({ timeout: 20000 });
  await expect(button("Minimize map")).toHaveCount(0);
  await expect(map.locator(".ua-card")).toHaveCount(0);
  await expect(map).toHaveCSS("height", "740px");
  const guide = await button("About this map").boundingBox();
  expect(guide.x).toBeGreaterThan(1000);
  expect(guide.y).toBeGreaterThan(640);
  await button("Milky Way").click();
  await expect(map.locator(".ua-card")).toHaveCount(0);
  await find("Andromeda");
  await expect(map.locator(".ua-target")).toContainText("Mly");
  await button("Jump").click();
  await expect(page.locator(".orbit-autopilot")).toContainText("Jump", { timeout: 8000 });
  await page.keyboard.press("w");
  await expect(page.locator(".orbit-autopilot")).toHaveCount(0);
  for (const name of ["Observable horizon", "TRAPPIST-1 e", "Earth"]) {
    await page.keyboard.press("m");
    await find(name);
    await page.getByLabel("Travel drive").selectOption("Jump");
    await button("Jump").click();
    await expect(page.locator(".orbit-arrival strong")).toHaveText(name, { timeout: 39000 });
    await expect(page.locator(".orbit-autopilot")).toHaveCount(0);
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
