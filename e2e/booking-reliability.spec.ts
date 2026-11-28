import { expect, test } from "@playwright/test";
import { gotoHydrated, loginAsAdmin } from "./auth";
import { bookViaRpc, findFreeSlot, serviceClient } from "./support";

const booking = "/book?service=general-consultation&doctor=dr-meera-iyer";

test("availability requests recover after a network failure", async ({ page }) => {
  await gotoHydrated(page, "/book");
  await page.getByTestId("service-general-consultation").click();
  await page.getByTestId("step-next").click();
  await page.getByTestId("doctor-dr-meera-iyer").click();
  await page.route("**/book**", (route) =>
    route.request().method() === "POST" ? route.abort("failed") : route.continue(),
  );
  await page.getByTestId("step-next").click();
  await expect(page.getByText("We couldn't load available dates")).toBeVisible();
  await page.unroute("**/book**");
  await page.getByRole("button", { name: "Try again" }).click();
  const date = page.locator('button[data-date]:not([aria-disabled="true"])').first();
  await expect(date).toBeVisible();
  await page.route("**/book**", (route) =>
    route.request().method() === "POST" ? route.abort("failed") : route.continue(),
  );
  await date.click();
  await expect(page.getByText("We couldn't load times for that day")).toBeVisible();
  await expect(page.getByTestId("step-next")).toBeDisabled();
  await page.unroute("**/book**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator('input[name="slot"]').first()).toBeAttached();
});

test("deep-link requests recover when their initial action fails", async ({ page }) => {
  await page.route("**/book**", (route) =>
    route.request().method() === "POST" ? route.abort("failed") : route.continue(),
  );
  await gotoHydrated(page, booking);
  await expect(page.getByText("We couldn't load available dates")).toBeVisible();
  await page.unroute("**/book**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator('button[data-date]:not([aria-disabled="true"])').first()).toBeVisible();
});

test("month buttons preserve one keyboard tab stop in the visible calendar", async ({ page }) => {
  await gotoHydrated(page, booking);
  await expect(page.locator('button[data-date][tabindex="0"]')).toHaveCount(1);
  // The calendar opens on the month of the first free date, which can be the last month of the
  // booking window (for example when earlier test runs filled this month). Move whichever way is open.
  const next = page.getByRole("button", { name: "Next month" });
  const previous = page.getByRole("button", { name: "Previous month" });
  const forward = await next.isEnabled();
  await (forward ? next : previous).click();
  const stop = page.locator('button[data-date][tabindex="0"]');
  await expect(stop).toHaveCount(1);
  await stop.focus();
  await page.keyboard.press(forward ? "ArrowLeft" : "ArrowRight");
  await expect(page.locator('button[data-date][tabindex="0"]')).toBeFocused();
  await (forward ? previous : next).click();
  await expect(page.locator('button[data-date][tabindex="0"]')).toHaveCount(1);
});

test("a cancelled confirmation has no arrival instructions or calendar action", async ({
  page,
}) => {
  const { id, reference } = await bookViaRpc(
    await findFreeSlot("dr-arjun-deshmukh", "follow-up-visit", 18),
    "Cancelled Test",
  );
  const { error } = await serviceClient()
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("id", id);
  expect(error).toBeNull();
  await gotoHydrated(page, `/book/confirmation/${reference}`);
  await expect(page.getByTestId("confirmation-heading")).toHaveText(
    "This appointment was cancelled",
  );
  await expect(page.getByText(/Please arrive about/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Add to calendar" })).toHaveCount(0);
});

test("admin rescheduling ignores an older date response and retries a failed request", async ({
  page,
}) => {
  const original = await findFreeSlot("dr-meera-iyer", "general-consultation", 19);
  const first = await findFreeSlot("dr-meera-iyer", "general-consultation", 20);
  const second = await findFreeSlot("dr-meera-iyer", "general-consultation", 22);
  const { id } = await bookViaRpc(original, "Race Test");
  await loginAsAdmin(page);
  await gotoHydrated(page, `/admin/appointments/${id}`);
  await page.getByTestId("action-reschedule").click();
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  let intercepted!: () => void;
  const started = new Promise<void>((resolve) => {
    intercepted = resolve;
  });
  let releaseNew!: () => void;
  const holdNew = new Promise<void>((resolve) => {
    releaseNew = resolve;
  });
  let newStarted!: () => void;
  const newRequest = new Promise<void>((resolve) => {
    newStarted = resolve;
  });
  let oldDone!: () => void;
  const oldResponse = new Promise<void>((resolve) => {
    oldDone = resolve;
  });
  await page.route(`**/admin/appointments/${id}`, async (route) => {
    if (route.request().method() === "POST" && route.request().postData()?.includes(first.date)) {
      const response = await route.fetch();
      intercepted();
      await hold;
      await route.fulfill({ response });
      oldDone();
    } else if (
      route.request().method() === "POST" &&
      route.request().postData()?.includes(second.date)
    ) {
      const response = await route.fetch();
      newStarted();
      await holdNew;
      await route.fulfill({ response });
    } else await route.continue();
  });
  const date = page.getByLabel("New date");
  await date.fill(first.date);
  await started;
  await date.fill(second.date);
  release();
  await oldResponse;
  await newRequest;
  await expect(page.getByText("Loading available times…", { exact: true })).toBeVisible();
  await expect(page.locator('input[name="reschedule-slot"]')).toHaveCount(0);
  releaseNew();
  await expect(page.locator('input[name="reschedule-slot"]').first()).toBeAttached();
  await expect
    .poll(async () => {
      const value = await page.locator('input[name="reschedule-slot"]').first().inputValue();
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(value));
    })
    .toBe(second.date);
  await page.unroute(`**/admin/appointments/${id}`);
  await page.route(`**/admin/appointments/${id}`, (route) =>
    route.request().method() === "POST" ? route.abort("failed") : route.continue(),
  );
  await date.fill(first.date);
  await expect(page.getByText("Couldn't load times for that day")).toBeVisible();
  await page.unroute(`**/admin/appointments/${id}`);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  const chosen = page.locator('input[name="reschedule-slot"]').first();
  await expect(chosen).toBeAttached();
  await chosen.check({ force: true });
  await page.route(`**/admin/appointments/${id}`, (route) =>
    route.request().method() === "POST" ? route.abort("failed") : route.continue(),
  );
  await page.getByTestId("confirm-reschedule").click();
  await expect(
    page.getByTestId("reschedule-dialog").getByText("Please check the appointment"),
  ).toBeVisible();
});
