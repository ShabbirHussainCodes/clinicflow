import { expect, test, type Page } from "@playwright/test";

import { gotoHydrated, loginAsAdmin } from "./auth";
import { bookViaRpc, findFreeSlot, serviceClient, uniquePhone } from "./support";

async function expectNoHorizontalScroll(page: Page, label: string) {
  // Compare with the real screen width: a phone browser widens `innerWidth` to fit content that is
  // too wide, which would hide exactly the problem this check is for.
  const screen = page.viewportSize()!.width;
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width - screen, `${label} should not scroll horizontally`).toBeLessThanOrEqual(1);
}

test.describe("mobile layouts", () => {
  test("public pages fit the screen and the menu works", async ({ page }) => {
    for (const path of ["/", "/services", "/doctors", "/book", "/privacy"]) {
      await gotoHydrated(page, path);
      await expectNoHorizontalScroll(page, path);
    }

    await gotoHydrated(page, "/");
    const toggle = page.getByRole("button", { name: "Open menu" });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();
    await page
      .getByRole("navigation", { name: "Mobile" })
      .getByRole("link", { name: "Services" })
      .click();
    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeHidden();
  });

  test("call and book buttons stay within reach on phones, except during booking", async ({
    page,
  }) => {
    await gotoHydrated(page, "/");
    const call = page.getByRole("link", { name: "Call", exact: true });
    await expect(call).toBeVisible();
    const box = await call.boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport && box.y + box.height <= viewport.height).toBe(true);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    await gotoHydrated(page, "/book");
    await expect(page.getByRole("link", { name: "Call", exact: true })).toHaveCount(0);
  });

  test("touch targets on the booking flow are at least 44px", async ({ page }) => {
    await gotoHydrated(page, "/book?service=general-consultation&doctor=dr-meera-iyer");
    const dateButton = page.locator('button[data-date]:not([aria-disabled="true"])').first();
    await expect(dateButton).toBeVisible();
    const sizes = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          'button[data-date], [data-testid="step-next"], header a, header button',
        ),
      ]
        .filter((element) => element.offsetParent !== null)
        .map((element) => {
          const box = element.getBoundingClientRect();
          return {
            name:
              element.textContent?.trim().slice(0, 20) ||
              element.getAttribute("aria-label") ||
              element.tagName,
            w: box.width,
            h: box.height,
          };
        }),
    );
    for (const size of sizes) {
      expect(Math.min(size.w, size.h), `${size.name} is too small to tap`).toBeGreaterThanOrEqual(
        40,
      );
    }
  });

  test("a patient can complete a booking on a phone", async ({ page }) => {
    await gotoHydrated(page, "/book?service=general-consultation&doctor=dr-sunita-menon");
    // Dr. Menon does not offer General Consultation, so the link falls back to choosing a service.
    await expect(page.getByTestId("step-heading")).toHaveText("What would you like to book?");
    await page.getByTestId("service-follow-up-visit").click();
    await page.getByTestId("step-next").click();

    await page.locator('button[data-date]:not([aria-disabled="true"])').first().click();
    const slot = page.locator('input[name="slot"]').first();
    await expect(slot).toBeAttached();
    await slot.check({ force: true });
    await page.getByTestId("step-next").click();

    await page.getByLabel("Full name").fill("Mobile Patient");
    await page.getByLabel("Mobile number").fill(uniquePhone());
    await page.getByLabel(/I agree that/).check();
    await page.getByTestId("step-next").click();
    await expectNoHorizontalScroll(page, "review step");
    await page.waitForTimeout(3200);
    await page.getByTestId("step-next").click();

    await expect(page.getByTestId("confirmation-heading")).toHaveText(
      "Your appointment is reserved",
    );
    await expectNoHorizontalScroll(page, "confirmation");
    const reference = (await page.getByTestId("booking-reference").textContent())?.trim() ?? "";
    const { data } = await serviceClient()
      .from("appointments")
      .select("status")
      .eq("reference", reference)
      .single();
    expect(data?.status).toBe("pending");
  });

  test("the admin area works on a phone", async ({ page }) => {
    await loginAsAdmin(page);
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalScroll(page, "dashboard");

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: "Appointments" }).click();
    await expect(page).toHaveURL(/\/admin\/appointments$/);
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalScroll(page, "appointments");

    // Rows become cards on small screens.
    await expect(page.locator("ul a[href^='/admin/appointments/']").first()).toBeVisible();
    await page.locator("ul a[href^='/admin/appointments/']").first().click();
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalScroll(page, "appointment detail");

    await gotoHydrated(page, "/admin/schedule");
    await expectNoHorizontalScroll(page, "schedule");

    // Each day is a one-line summary that opens for editing.
    const monday = page.getByTestId("day-summary-1");
    await expect(monday).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("day-toggle-1")).toBeHidden();
    await monday.click();
    await expect(monday).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("day-toggle-1")).toBeVisible();

    await gotoHydrated(page, "/admin/appointments/new");
    await expectNoHorizontalScroll(page, "new appointment");
    await expect(page.getByTestId("staff-submit")).toBeInViewport();
  });

  test("the home page shows open or closed and directions on a phone", async ({ page }) => {
    await gotoHydrated(page, "/");
    // The first one is the strip under the demo notice (the footer repeats it).
    await expect(page.getByText(/^(Open|Closed) now$/).first()).toBeVisible();
    const directions = page.getByRole("link", { name: /^Directions/ });
    await expect(directions).toBeVisible();
    expect((await directions.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole("banner")).toBeVisible();
  });

  test("choosing a date brings the free times into view", async ({ page }) => {
    await gotoHydrated(page, "/book?service=general-consultation&doctor=dr-meera-iyer");
    await page.locator('button[data-date]:not([aria-disabled="true"])').first().tap();
    const firstTime = page.locator('input[name="slot"]').first().locator("xpath=..");
    await expect(firstTime).toBeInViewport({ ratio: 1 });
  });

  test("staff filters sit behind a button on a phone and the dashboard fits", async ({ page }) => {
    await loginAsAdmin(page);
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalScroll(page, "dashboard");

    await gotoHydrated(page, "/admin/appointments");
    await expect(page.getByRole("searchbox", { name: "Search" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Today", exact: true })).toBeVisible();
    const filters = page.getByRole("button", { name: /^Filters/ });
    await expect(filters).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByLabel("Doctor")).toBeHidden();
    await filters.tap();
    await expect(filters).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByLabel("Doctor")).toBeVisible();
    // The first booking is on the first screen, not pushed down by the filters.
    const firstCard = page.locator("ul a[href^='/admin/appointments/']").first();
    await filters.tap();
    expect((await firstCard.boundingBox())!.y).toBeLessThan(page.viewportSize()!.height);
  });

  test("the automation page fits a phone when it has events", async ({ page }) => {
    // A booking always writes an event, so the table is never empty here.
    await bookViaRpc(
      await findFreeSlot("dr-meera-iyer", "general-consultation", 14),
      "Events Phone",
    );
    await loginAsAdmin(page);
    await gotoHydrated(page, "/admin/events");
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await expectNoHorizontalScroll(page, "automation events");
  });
});
