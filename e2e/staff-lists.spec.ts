import { expect, test } from "@playwright/test";

import { gotoHydrated, loginAsAdmin } from "./auth";
import { bookViaRpc, findFreeSlot, serviceClient } from "./support";

test.describe("staff lists", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test("the appointments list starts today, and a search still reaches past bookings", async ({
    page,
  }) => {
    await gotoHydrated(page, "/admin/appointments");
    const count = page.getByTestId("result-count");
    await expect(count).toContainText("from today onwards");
    const upcoming = Number((await count.textContent())?.match(/of (\d+)/)?.[1]);

    // "Show past bookings too" widens the list.
    await page.getByRole("link", { name: "Show past bookings too" }).click();
    await expect(page.getByRole("link", { name: "Only from today" })).toBeVisible();
    const all = Number(
      (await page.getByTestId("result-count").textContent())?.match(/of (\d+)/)?.[1],
    );
    expect(all).toBeGreaterThan(upcoming);

    // From the default view, a search must not silently skip bookings that are in the past.
    const { data: past } = await serviceClient()
      .from("appointments")
      .select("reference")
      .lt("start_at", new Date(Date.now() - 7 * 86_400_000).toISOString())
      .limit(1)
      .single();
    await gotoHydrated(page, "/admin/appointments");
    await page.getByRole("searchbox", { name: "Search" }).fill(past!.reference);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page.getByTestId("result-count")).toContainText("Showing 1–1 of 1 appointment");
  });

  test("a pending booking can be called and confirmed straight from the list", async ({ page }) => {
    const slot = await findFreeSlot("dr-meera-iyer", "general-consultation", 12);
    const { id, reference } = await bookViaRpc(slot, "Row Confirm Patient");

    await gotoHydrated(page, `/admin/appointments?q=${reference}`);
    const row = page.locator("table tbody tr", { hasText: reference });
    await expect(row.getByRole("link", { name: "Call Row Confirm Patient" })).toHaveAttribute(
      "href",
      /^tel:\+91\d{10}$/,
    );
    await row.getByTestId("row-confirm").click();
    await expect(row.getByText("Confirmed")).toBeVisible();
    await expect(row.getByTestId("row-confirm")).toHaveCount(0);

    const { data } = await serviceClient()
      .from("appointments")
      .select("status")
      .eq("id", id)
      .single();
    expect(data?.status).toBe("confirmed");
    // The same booking confirmed twice, or already confirmed, only keeps the Call button.
    await expect(row.getByRole("link", { name: "Call Row Confirm Patient" })).toBeVisible();
  });

  test("the dashboard waiting list offers Call and Confirm for each pending booking", async ({
    page,
  }) => {
    await gotoHydrated(page, "/admin");
    const waiting = page.locator("section, div", {
      has: page.getByRole("heading", { name: "Waiting for confirmation" }),
    });
    const confirmButtons = waiting.getByTestId("row-confirm");
    expect(await confirmButtons.count()).toBeGreaterThan(0);
    expect(await waiting.getByRole("link", { name: /^Call / }).count()).toBeGreaterThanOrEqual(
      await confirmButtons.count(),
    );
  });
});

test("the dashboard says how many online bookings came outside opening hours", async ({ page }) => {
  await loginAsAdmin(page);
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { count } = await serviceClient()
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("source", "web")
    .gte("created_at", since);
  // The demo seed spreads booking times over the whole day, so some fall outside opening hours.
  test.skip((count ?? 0) < 5, "needs the demo bookings (npm run demo:refresh)");
  const card = page.getByTestId("after-hours");
  await expect(card).toBeVisible();
  await expect(card).toContainText(/\d+ of \d+ online bookings/);
  await expect(card).toContainText(/\(\d+%\)/);
});

test("the link preview image is built from the clinic's own data", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(href).toBeTruthy();
  const image = await request.get(new URL(href!).pathname + new URL(href!).search);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
  expect((await image.body()).length).toBeGreaterThan(20_000);
});
