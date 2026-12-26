const { test, expect } = require("@playwright/test");

const routes = [
  "/",
  "/about",
  "/applications",
  "/projects",
  "/visuals",
  "/photography",
  "/videography",
  "/work/horizon-tech-global",
  "/work/khelna-jaam",
  "/work/patro",
  "/work/tuno",
  "/work/shadow-swap",
  "/work/vertex-treks",
  "/work/composia",
  "/work/teamup",
  "/404",
];
for (const width of [320, 768, 1440]) {
  test(`routes fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const route of routes) {
      const response = await page.goto(route);
      expect(response.status(), route).toBe(route === "/404" ? 404 : 200);
      await expect(page.locator("main")).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        route,
      ).toBeTruthy();
    }
  });
}
test("projects appear in their respective categories", async ({ page }) => {
  await page.goto("/applications");
  const titles = page.locator(".code-ref-project h3");
  const khelna = titles.filter({ hasText: /^KhelnaJaam$/ });
  await expect(khelna).toHaveCount(1);
  await expect(page.getByText("Personal Portfolio", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^Apps/ }).click();
  await expect(khelna).toBeVisible();
  await expect(titles.filter({ hasText: "Composia" })).toBeVisible();
  await expect(titles.filter({ hasText: "TeamUp" })).toBeVisible();
  await page.getByRole("button", { name: /^Websites/ }).click();
  await expect(khelna).toBeVisible();
  await expect(titles.filter({ hasText: "Composia" })).toHaveCount(0);
  await expect(titles.filter({ hasText: "TeamUp" })).toHaveCount(0);
});

test("search and photo dialogs support keyboard close and focus return", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("button", { name: "Search portfolio" }).filter({ visible: true });
  await search.click();
  await expect(page.getByRole("dialog", { name: "Search the portfolio" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
  await page.goto("/photography");
  const photo = page.getByRole("button", { name: /fullscreen viewer/ }).first();
  await photo.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(photo).toBeFocused();
});
test("theme choice persists and internal links navigate", async ({ page }) => {
  await page.goto("/");
  const theme = page.getByRole("button", { name: /Switch to .* mode/ });
  await theme.click();
  const selected = await page.evaluate(() => localStorage.getItem("theme"));
  await page.reload();
  await expect(page.locator("html")).toHaveClass(selected === "dark" ? /dark/ : /^(?!.*dark)/);
  await page.getByRole("link", { name: "About", exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/about$/);
});

test("video dialog closes and gallery advances", async ({ page }) => {
  await page.goto("/videography");
  await page.getByRole("button", { name: "Play featured film" }).click();
  await expect(page.getByRole("dialog", { name: "Watch film" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/photography");
  await page
    .getByRole("button", { name: /fullscreen viewer/ })
    .first()
    .click();
  const image = page.locator(".gallery-ref-viewer img");
  const initial = await image.getAttribute("src");
  await page.getByRole("button", { name: "Next image" }).click();
  await expect(image).not.toHaveAttribute("src", initial);
});

test("theme follows the system until a choice is made", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});
