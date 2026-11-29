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
  test("the call and booking actions are visible straight away and not covered", async ({
    page,
  }) => {
    await page.goto("/");
    await expectNotCovered(page, "Call the clinic on");
    await expectNotCovered(page, "Book online");
    await expect(page.getByTestId("hero-sculpture")).toHaveCount(0);
  });

  test("reduced motion keeps the photo and actions usable", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator('section[aria-labelledby="hero-heading"] img')).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: /Call the clinic on/ }),
    ).toBeVisible();
    await context.close();
  });

  test("phones see call first, the photo, then clinic facts", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const hero = page.locator('section[aria-labelledby="hero-heading"]');
    const call = hero.getByRole("link", { name: /Call the clinic on/ });
    const book = hero.getByRole("link", { name: "Book online" });
    const photo = hero.locator("img");
    const facts = hero.getByTestId("hero-facts-mobile");
    await expect(call).toBeVisible();
    await expect(book).toBeVisible();
    await expect(photo).toBeVisible();
    await expect(facts).toBeVisible();
    expect(await call.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(
      await book.evaluate((el) => el.getBoundingClientRect().top),
    );
    expect(await photo.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(
      await facts.evaluate((el) => el.getBoundingClientRect().top),
    );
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

  test("the hero and pinned mobile bar both offer a call link", async ({ page }) => {
    await gotoHydrated(page, "/");
    await expect(
      page.getByRole("main").getByRole("link", { name: /Call the clinic on/ }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.getByRole("main").getByRole("link", { name: /Call the clinic on/ }),
    ).toBeVisible();
    await expect(
      page.locator(".no-print.fixed").getByRole("link", { name: "Call", exact: true }),
    ).toBeVisible();
  });
});
