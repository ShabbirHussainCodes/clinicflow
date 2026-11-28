import { expect, test, type Page } from "@playwright/test";

import { gotoHydrated } from "./auth";
import { serviceClient } from "./support";

/** The element at the centre of a locator must be the locator itself (nothing drawn on top). */
async function expectNotCovered(page: Page, name: string) {
  const button = page.getByRole("main").getByRole("link", { name }).first();
  await expect(button).toBeVisible();
  const covered = await button.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return !(hit && (hit === element || element.contains(hit)));
  });
  expect(covered, `${name} must not be covered`).toBe(false);
}

test.describe("approved redesign", () => {
  test("the booking actions are visible straight away and never covered by the 3D loops", async ({
    page,
  }) => {
    await page.goto("/");
    // Readable without waiting for any animation or 3D.
    await expectNotCovered(page, "Book an appointment");
    await expectNotCovered(page, "Meet our doctors");
    const sculpture = page.getByTestId("hero-sculpture");
    await expect(sculpture).toHaveAttribute("aria-hidden", "true");
    await expect(sculpture.locator("svg")).toBeAttached();
    // After the idle-time load the canvas may appear; the actions stay uncovered either way.
    await page.waitForTimeout(3500);
    await expectNotCovered(page, "Book an appointment");
  });

  test("reduced motion keeps the static drawing and never loads the 3D scene", async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await page.waitForTimeout(3500);
    const sculpture = page.getByTestId("hero-sculpture");
    await expect(sculpture.locator("svg")).toBeVisible();
    await expect(sculpture.locator("canvas")).toHaveCount(0);
    await expect(sculpture).toHaveAttribute("data-live", "false");
    await context.close();
  });

  test("phones get the static drawing only", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForTimeout(3500);
    await expect(page.getByTestId("hero-sculpture").locator("canvas")).toHaveCount(0);
  });

  test("the demo discloses sample photos in the notice strip and labels the demo doctors", async ({
    page,
  }) => {
    await gotoHydrated(page, "/");
    await expect(page.getByText("Demo website.")).toBeVisible();
    await expect(page.getByText(/the photos are sample images/)).toBeVisible();
    // Owner decision: no badge on the photos themselves.
    await expect(page.getByText("Sample image", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Sample doctor profile").first()).toBeVisible();
  });

  test("each service row starts a booking with that service chosen", async ({ page }) => {
    await gotoHydrated(page, "/");
    const row = page
      .locator("#services")
      .getByRole("link", { name: /^Book / })
      .first();
    const href = (await row.getAttribute("href")) ?? "";
    expect(href).toMatch(/^\/book\?service=[a-z0-9-]+$/);
    await row.click();
    await expect(page).toHaveURL(/\/book\?service=/);
    await expect(page.getByTestId("step-heading")).not.toHaveText("What would you like to book?");
  });

  test("no fictional testimonials are shown", async ({ page }) => {
    await gotoHydrated(page, "/");
    await expect(page.getByRole("heading", { name: /patients|testimonials|reviews/i })).toHaveCount(
      0,
    );
  });

  test("the facts line counts the clinic's own active doctors and services", async ({ page }) => {
    const supabase = serviceClient();
    const { count: doctors } = await supabase
      .from("doctors")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true);
    await gotoHydrated(page, "/");
    const facts = page.getByTestId("hero-facts");
    await expect(facts).toContainText(`${doctors} doctor`);
    await expect(facts).toContainText(/\d+ services? to book online/);
    await expect(facts).toContainText(/Open \d day/);
  });

  test("optimised WebP photos are served, and every doctor card shows timings", async ({
    page,
  }) => {
    await gotoHydrated(page, "/");
    const hero = page.locator('section[aria-labelledby="hero-heading"] img').first();
    await expect(hero).toBeVisible();
    expect(decodeURIComponent((await hero.getAttribute("src")) ?? "")).toContain(
      "/clinic/hero.webp",
    );
    const cards = page.locator('section[aria-labelledby="doctors-heading"] article');
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
    await expect(page.getByTestId("doctor-timings")).toHaveCount(count);
  });

  test("the desktop hero offers a call link; phones use the pinned Call button instead", async ({
    page,
  }) => {
    await gotoHydrated(page, "/");
    await expect(page.getByRole("link", { name: /Call the clinic on/ })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("link", { name: /Call the clinic on/ })).toBeHidden();
  });
});
