const { test, expect } = require("@playwright/test");

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("homepage music loops independently and stops on navigation", async ({ page }) => {
  await page.goto("/");
  const audio = page.locator("audio");
  await expect(audio).toHaveJSProperty("volume", 0.15);
  await expect(audio).toHaveJSProperty("loop", true);
  await expect.poll(() => audio.evaluate(el => el.currentTime)).toBeGreaterThan(0);
  const pause = page.getByRole("button", { name: "Pause slideshow" });
  const speaker = page.getByRole("button", { name: "Mute music", exact: true });
  const box = await pause.boundingBox();
  expect((await speaker.boundingBox()).x).toBeGreaterThanOrEqual(box.x + box.width);
  await speaker.click();
  await expect(audio).toHaveJSProperty("muted", true);
  await pause.click();
  await page.getByRole("button", { name: "Unmute music" }).click();
  await expect(audio).toHaveJSProperty("muted", false);
  await expect(audio).toHaveJSProperty("paused", false);
  await audio.evaluate(el => { el.currentTime = el.duration - 0.3; });
  await expect.poll(() => audio.evaluate(el => el.currentTime)).toBeLessThan(3);
  const track = await audio.elementHandle();
  await page.getByRole("link", { name: "About", exact: true }).filter({ visible: true }).first().click();
  await expect(audio).toHaveCount(0);
  expect(await track.evaluate(el => el.paused)).toBe(true);
});

test("blocked homepage music starts on interaction and respects mute", async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    let interacted = false;
    window.addEventListener("click", () => { interacted = true; }, { capture: true, once: true });
    HTMLMediaElement.prototype.play = function () {
      if (!interacted) {
        return Promise.reject(new DOMException("Autoplay blocked", "NotAllowedError"));
      }
      return play.call(this);
    };
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play music" })).toBeVisible();
  await page.getByRole("button", { name: "Pause slideshow" }).click();
  const audio = page.locator("audio");
  await page.getByRole("button", { name: "Mute music", exact: true }).click();
  await expect(audio).toHaveJSProperty("paused", false);
  await page.getByRole("button", { name: "Play slideshow" }).click();
  await expect(audio).toHaveJSProperty("muted", true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.reload();
  await page.getByRole("button", { name: "Play music" }).click();
  await expect.poll(() => audio.evaluate(el => el.currentTime)).toBeGreaterThan(0);
  await expect(audio).toHaveJSProperty("muted", false);
});
