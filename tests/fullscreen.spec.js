const { test, expect } = require("@playwright/test");

test("photos crossfade together on the homepage and in fullscreen", async ({ page }) => {
  await page.goto("/");
  const photos = page.locator(".home-ref-photos");
  await expect(photos).toHaveCSS("isolation", "isolate");
  await expect(photos.locator(".is-active")).toHaveCSS("mix-blend-mode", "plus-lighter");

  async function checkFade() {
    await page.waitForFunction(() => {
      const active = document.querySelector(".home-ref-slide.is-active");
      const opacity = Number(getComputedStyle(active).opacity);
      return opacity > 0.15 && opacity < 0.85;
    }, null, { timeout: 8000 });
    const weights = await photos.locator("img").evaluateAll(images =>
      images.map(image => Number(getComputedStyle(image).opacity)).filter(value => value > 0)
    );
    expect(weights).toHaveLength(2);
    expect(weights[0] + weights[1]).toBeCloseTo(1, 2);
    await expect(photos.locator(".is-active")).toHaveCSS("opacity", "1");
  }

  await checkFade();
  await page.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await checkFade();
});

test("fullscreen preserves the current photo, music and controls", async ({ page }) => {
  await page.goto("/");
  const button = name => page.getByRole("button", { name, exact: true });
  await button("Pause slideshow").click();
  const audio = await page.locator("audio").elementHandle();
  await expect.poll(() => audio.evaluate(el => el.currentTime)).toBeGreaterThan(0);
  const position = await audio.evaluate(el => el.currentTime);
  const slide = page.locator(".home-ref-slide.is-active");
  const photo = await slide.getAttribute("src");
  await button("Enter fullscreen").click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await expect(slide).toHaveCSS("animation-name", "fullscreen-photo-enter");
  await expect(slide).toHaveCSS("transform", "none");
  await expect(slide).toHaveCSS("object-fit", "contain");
  await expect(page.locator(".home-ref-hero-copy")).toBeHidden();
  await expect(page.locator(".home-ref-indicators")).toBeHidden();
  const logo = page.locator(".home-ref-fullscreen-logo");
  await expect(logo).toHaveCSS("opacity", "1");
  await expect.poll(() => logo.evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
  const controls = page.locator(".home-ref-slideshow-controls");
  await expect(controls).toHaveCSS("opacity", "0");
  await expect(logo).toHaveCSS("opacity", "0");
  await page.mouse.move(100, 100);
  await expect(controls).toHaveCSS("opacity", "1");
  await expect(logo).toHaveCSS("opacity", "1");
  expect(await audio.evaluate(el => el.currentTime)).toBeGreaterThan(position);
  await button("Mute music").click();
  await page.keyboard.press("Escape");
  await expect(slide).toHaveCSS("animation-direction", "reverse");
  await expect(button("Enter fullscreen")).toBeFocused();
  await expect(slide).toHaveCSS("object-fit", "cover");
  await expect(logo).toHaveCount(0);
  await expect(button("Play slideshow")).toBeVisible();
  await expect(slide).toHaveAttribute("src", photo);
  expect(await audio.evaluate(el => el.isConnected && el.muted)).toBe(true);
});

test("reduced motion skips fullscreen transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Enter fullscreen" }).click();
  const hero = page.getByRole("dialog");
  await expect(hero).toBeVisible();
  await expect(hero.locator(".home-ref-slide.is-active")).toHaveCSS("animation-name", "none");
  await expect(hero.locator(".home-ref-slide.is-active")).toHaveCSS("transition-property", "none");
  await expect(hero.locator(".home-ref-hero-inner")).toHaveCSS("animation-name", "none");
  await expect(hero.locator(".home-ref-shade")).toHaveCSS("opacity", "0");
  await page.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(hero).toHaveCount(0);
  await expect(page.locator(".home-ref-slide.is-active")).toHaveCSS("animation-name", "none");
});

test("mobile fallback fills the viewport and reveals controls on tap", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 }, hasTouch: true });
  await page.addInitScript(() => Object.defineProperty(document, "fullscreenEnabled", { value: false }));
  await page.goto("/");
  const enter = page.getByRole("button", { name: "Enter fullscreen" });
  expect((await enter.boundingBox()).x).toBeLessThanOrEqual(280);
  await enter.tap();
  const hero = page.getByRole("dialog");
  await expect(hero).toBeVisible();
  expect(await hero.boundingBox()).toEqual({ x: 0, y: 0, width: 320, height: 640 });
  await page.setViewportSize({ width: 640, height: 320 });
  expect(await hero.boundingBox()).toEqual({ x: 0, y: 0, width: 640, height: 320 });
  expect(await page.evaluate(() => [20, 290].every(y =>
    document.elementFromPoint(320, y)?.closest(".home-ref-hero")
  ))).toBe(true);
  const controls = page.locator(".home-ref-slideshow-controls");
  await expect(controls).toHaveCSS("opacity", "0");
  await page.touchscreen.tap(100, 100);
  await expect(controls).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Pause slideshow" }).tap();
  await page.getByRole("button", { name: "Exit fullscreen" }).tap();
  await expect(hero.locator(".home-ref-slide.is-active")).toHaveCSS("animation-direction", "reverse");
  await expect(enter).toBeVisible();
  await expect(page.getByRole("button", { name: "Play slideshow" })).toBeVisible();
  await page.close();
});
