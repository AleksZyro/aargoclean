import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const pages = ["index.html", "impressum.html", "datenschutz.html"];
const siteUrl = (page) => new URL(`../${page}`, import.meta.url).href;
const mobile = { width: 390, height: 844 };

test.describe("mobile navigation", () => {
  test.use({ viewport: mobile });

  test.beforeEach(async ({ page }) => {
    await page.goto(siteUrl("index.html"));
  });

  test("opens with the keyboard and returns focus on Escape", async ({ page }) => {
    const toggle = page.getByRole("button", { name: "Navigation öffnen" });
    const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
    await expect(toggle).toHaveAttribute("aria-controls", "main-navigation");
    await expect(nav).toBeHidden();
    await toggle.focus();
    await page.keyboard.press("Enter");
    const openToggle = page.getByRole("button", { name: "Navigation schliessen" });
    await expect(openToggle).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link", { name: "Leistungen" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(nav).toBeHidden();
  });

  test("closes on outside click and when keyboard focus leaves", async ({ page }) => {
    const toggle = page.locator(".menu-toggle");
    await toggle.click();
    await page.mouse.click(2, 3);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("link", { name: "AARGO Clean Startseite" })).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test("keeps the destination focused when following a section link", async ({ page }) => {
    await page.getByRole("button", { name: "Navigation öffnen" }).click();
    await page.getByRole("navigation", { name: "Hauptnavigation" })
      .getByRole("link", { name: "Kontakt" }).click();
    await expect(page).toHaveURL(/#kontakt$/);
    await expect(page.locator("#kontakt")).toBeFocused();
    await expect(page.getByRole("button", { name: "Navigation öffnen" })).toBeVisible();
  });

  test("stays open during mobile resize and resets when crossing the breakpoint", async ({ page }) => {
    const toggle = page.locator(".menu-toggle");
    const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
    await toggle.click();
    await page.setViewportSize({ width: 520, height: 540 });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await page.setViewportSize({ width: 761, height: 540 });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeHidden();
    await expect(nav).toBeVisible();
    await page.setViewportSize({ width: 760, height: 540 });
    await expect(toggle).toBeVisible();
    await expect(nav).toBeHidden();
  });

  test("can reach the last link in a short viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 200 });
    await page.getByRole("button", { name: "Navigation öffnen" }).click();
    const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
    expect(await nav.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await nav.getByRole("link", { name: "Kontakt" }).click();
    await expect(page).toHaveURL(/#kontakt$/);
  });
});

test("exposes mobile navigation when scripting is disabled", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: mobile });
  try {
    await page.goto(siteUrl("index.html"));
    await expect(page.locator(".menu-toggle")).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Hauptnavigation" })).toBeVisible();
  } finally {
    await page.close();
  }
});

test("shared script tolerates missing elements and still updates the year", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setContent('<span id="current-year"></span>');
  await page.addScriptTag({ path: fileURLToPath(new URL("../script.js", import.meta.url)) });
  await expect(page.locator("#current-year")).toHaveText(String(new Date().getFullYear()));
  await page.reload();
  await page.setContent("<main></main>");
  await page.addScriptTag({ path: fileURLToPath(new URL("../script.js", import.meta.url)) });
  expect(errors).toEqual([]);
});

for (const document of pages) {
  test(`${document} has a working skip link and local references`, async ({ page }) => {
    await page.goto(siteUrl(document));
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Zum Inhalt springen" });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await expect(page.locator("#current-year")).toHaveText(String(new Date().getFullYear()));

    const targets = await page.locator("[href], [src]").evaluateAll((elements) =>
      elements.map((element) => element.href || element.src).filter(Boolean)
    );
    for (const target of new Set(targets)) {
      const url = new URL(target);
      if (url.protocol !== "file:") continue;
      await expect(access(fileURLToPath(url)), target).resolves.toBeUndefined();
      if (url.hash) {
        await page.goto(url.href);
        await expect(page.locator("[id]").evaluateAll(
          (elements, id) => elements.some((element) => element.id === id),
          decodeURIComponent(url.hash.slice(1))
        ), target).resolves.toBe(true);
      }
    }
  });
}

test("keeps a legal fragment below the sticky header", async ({ page }) => {
  await page.goto(siteUrl("datenschutz.html"));
  await page.locator(".legal-nav a[href='#cookies']").click();
  await expect(page).toHaveURL(/#cookies$/);
  await expect(page.locator("#cookies h2")).toBeVisible();

  await expect.poll(async () => {
    const heading = await page.locator("#cookies").boundingBox();
    const header = await page.locator(".site-header").boundingBox();
    return heading.y - (header.y + header.height);
  }).toBeGreaterThanOrEqual(0);
});

test("loads the header logo eagerly and preserves the lazy footer image dimensions", async ({ page }) => {
  await page.goto(siteUrl("index.html"));
  const header = page.locator(".site-header .brand img");
  const footer = page.locator(".footer-brand img");
  await expect(header).not.toHaveAttribute("loading", "lazy");
  await expect(footer).toHaveAttribute("loading", "lazy");
  await expect(footer).toHaveAttribute("decoding", "async");
  for (const logo of [header, footer]) {
    await expect(logo).toHaveAttribute("width", "320");
    await expect(logo).toHaveAttribute("height", "320");
  }
});

test("keeps long legal links inside the content column", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(siteUrl("datenschutz.html"));
  const link = page.locator(".legal-content a").first();
  await link.evaluate((element) => {
    element.textContent = "https://example.test/" + "unbroken".repeat(30);
  });
  const widths = await page.locator(".legal-content").evaluate((content) => ({
    visible: content.clientWidth,
    actual: content.scrollWidth,
  }));
  expect(widths.actual).toBeLessThanOrEqual(widths.visible);
});

test("keeps each service card and the contact address inside a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(siteUrl("index.html"));
  await expect(page.locator(".service-item").first()).toBeVisible();
  await expect(page.locator("#kontakt address")).toBeVisible();

  const overflows = await page.locator(".service-item, #kontakt address").evaluateAll((elements) =>
    elements.filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.left < 0 || rect.right > document.documentElement.clientWidth + 1 ||
        element.scrollWidth > element.clientWidth + 1;
    }).map((element) => element.textContent.trim().slice(0, 60))
  );
  expect(overflows).toEqual([]);
});
