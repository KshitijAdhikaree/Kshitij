const { test, expect } = require("@playwright/test");

function skyTransforms(page) {
  return page.locator(".flight-loader").evaluate((loader) => {
    const planet = loader.querySelector(".flight-loader__planet");
    const stars = loader.querySelector(".flight-loader__stars");
    return [
      getComputedStyle(planet, "::before").transform,
      getComputedStyle(stars, "::before").transform,
      getComputedStyle(stars, "::after").transform,
    ];
  });
}

test("the flight console stays open after the scene is ready until skipped", async ({ page }) => {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    window.launchLevels = [];
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        const meter = this.context.createAnalyser();
        connect.call(this, meter);
        const samples = new Float32Array(meter.fftSize);
        const timer = setInterval(() => {
          meter.getFloatTimeDomainData(samples);
          window.launchLevels.push(Math.max(...samples));
          if (this.context.currentTime > 5) clearInterval(timer);
        }, 100);
      }
      return connect.call(this, target, ...args);
    };
  });
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/*spaceScene*", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/astronaut-404");
  const loader = page.locator(".flight-loader");
  await expect(loader).toBeVisible();
  await expect(loader.getByText("Preparing flight systems")).toBeVisible();
  await expect(loader.getByRole("button", { name: "Skip to flight" })).toHaveCount(0);
  await expect(page.locator("#orbit-minimap")).toHaveCount(0);
  await expect(page.locator(".orbit a[href='/']")).toHaveCount(0);
  release();
  await expect(loader.getByText("Flight systems ready")).toBeVisible({ timeout: 30000 });
  const initial = await skyTransforms(page);
  await expect.poll(async () => (await skyTransforms(page)).every((v, i) => v !== initial[i])).toBe(true);
  await page.screenshot({ path: test.info().outputPath("desktop.png") });
  await expect(loader).toBeVisible();
  await expect(page.locator("#orbit-minimap")).toHaveCount(0);
  await loader.getByRole("button", { name: "Skip to flight" }).click();
  await expect(loader).toHaveAttribute("data-launching", "true");
  await expect(loader.locator(".flight-loader__skip")).toBeDisabled();
  await expect.poll(() => loader.locator(".flight-loader__launch-trails").evaluate((canvas) => {
    const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    return pixels.data.some((channel) => channel > 0);
  })).toBe(true);
  await expect(loader).toHaveCount(0, { timeout: 30000 });
  const levels = await page.evaluate(() => window.launchLevels);
  const peak = Math.max(...levels);
  expect(peak).toBeGreaterThan(0.001);
  expect(peak).toBeLessThan(0.25);
  expect(Math.max(...levels.slice(-4))).toBeLessThan(peak * 0.3);
  await expect(page.locator("#orbit-minimap")).toBeVisible();
  const range = page.locator("#orbit-minimap .mini-readout span:last-child");
  await expect(range).toBeVisible();
  const initialRange = await range.innerText();
  await expect(range).not.toHaveText(initialRange, { timeout: 3000 });
  await expect(page.getByRole("button", { name: "Open destinations" })).toBeVisible();
  await page.getByRole("button", { name: "Open destinations" }).click();
  await expect(page.getByRole("button", { name: "Neptune", exact: true })).toBeVisible();
});

test("a resumed shuttle moves forward through the reveal and into flight", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("orbit.settings.v1", JSON.stringify({ resume: true, clock: 0 }));
    localStorage.setItem("orbit.trip.v1", JSON.stringify({
      ride: 2, finish: 0, position: [1000, 2000, 3000], origin: [0, 0, 0],
      yaw: 0, pitch: 0, distance: 6, time: 0, epoch: "J2000",
    }));
  });
  await page.goto("/astronaut-404");
  const readZ = () => page.evaluate(() => {
    window.dispatchEvent(new Event("pagehide"));
    const trip = JSON.parse(localStorage.getItem("orbit.trip.v1"));
    if (trip.ride !== 2) throw new Error("Shuttle was not restored");
    return trip.position[2];
  });
  await page.getByRole("button", { name: "Skip to flight" }).click({ timeout: 30000 });
  await expect.poll(readZ, { timeout: 2500 }).toBeLessThan(3000);
  await expect(page.locator(".flight-loader")).toBeAttached();
  await expect(page.locator(".flight-loader")).toHaveCount(0, { timeout: 10000 });
  const revealZ = await readZ();
  expect(revealZ).toBeLessThan(3000);
  await page.screenshot({ path: test.info().outputPath("shuttle-flight.png") });
  await expect.poll(readZ, { timeout: 3000 }).toBeLessThan(revealZ - 0.5);
  await page.screenshot({ path: test.info().outputPath("shuttle-cruise.png") });
  await page.keyboard.down("w");
  const manualZ = await readZ();
  await expect.poll(readZ).toBeLessThan(manualZ - 1);
  await page.screenshot({ path: test.info().outputPath("shuttle-manual.png") });
  await page.keyboard.up("w");
});

test("Saturn hides Titan on the far side of its orbit", async ({ page }) => {
  await page.route("**/*spaceScene*", () => new Promise(() => {}));
  await page.goto("/astronaut-404");
  await page.addStyleTag({ content: ".flight-loader__instrument { pointer-events:auto }" });
  const moon = page.locator(".flight-loader__titan");
  const shadow = page.locator(".flight-loader__titan-shadow");
  for (const [phase, visible] of [[0, true], [0.16, true], [0.25, false], [0.75, true]]) {
    const inFront = await moon.evaluate((node, fraction) => {
      for (const animation of node.parentElement.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = animation.effect.getTiming().duration * fraction;
      }
      const box = node.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === node;
    }, phase);
    expect(inFront).toBe(visible);
    await expect(shadow).toHaveCSS("opacity", phase === 0.75 ? "1" : "0");
    if (phase === 0.16) {
      const brightness = await moon.evaluate((el) => parseFloat(getComputedStyle(el).filter.split("(")[1]));
      expect(brightness).toBeLessThan(0.4);
    }
    await page.screenshot({ path: test.info().outputPath(`titan-${phase}.png`) });
  }
});

test("context loss dismisses the loader and exposes the fallback", async ({ page }) => {
  await page.route("**/*spaceScene*", () => new Promise(() => {}));
  await page.goto("/astronaut-404");
  await expect(page.locator(".flight-loader")).toBeVisible();
  await page.locator(".orbit canvas").evaluate((canvas) => {
    canvas.dispatchEvent(new Event("webglcontextlost"));
  });
  await expect(page.locator(".flight-loader")).toHaveCount(0);
  await expect(page.getByText("3D unavailable. Choose an object to learn about it.")).toBeVisible();
});

test("a failed scene import opens the destination fallback", async ({ page }) => {
  await page.route("**/*spaceScene*", (route) => route.abort());
  await page.goto("/astronaut-404");
  await expect(page.locator(".flight-loader")).toHaveCount(0);
  await expect(page.getByText("3D unavailable. Choose an object to learn about it.")).toBeVisible();
});

test("the console shows touch guidance and respects reduced motion", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/*spaceScene*", async (route) => { await gate; await route.continue(); });
  await page.goto("/astronaut-404");
  await expect(page.locator(".flight-loader__touch")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("mobile.png") });
  await expect(page.locator(".flight-loader__desktop")).toBeHidden();
  await expect(page.locator(".flight-loader__titan")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".flight-loader__titan-shadow")).toHaveCSS("opacity", "0");
  expect(await skyTransforms(page)).toEqual(["none", "none", "none"]);
  release();
  await page.getByRole("button", { name: "Skip to flight" }).click({ timeout: 30000 });
  await expect(page.locator(".flight-loader")).toHaveCount(0);
  await context.close();
});
