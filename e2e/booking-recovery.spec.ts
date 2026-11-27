import { expect, test, type Page, type Route } from "@playwright/test";

import { gotoHydrated } from "./auth";
import { clinicDate, serviceClient, uniquePhone } from "./support";

const booking = "/book?service=general-consultation&doctor=dr-meera-iyer";

/** Fills the wizard from the date step to the review step (deep link fixes service and doctor). */
async function reachReview(page: Page, phone: string) {
  await gotoHydrated(page, booking);
  const firstDate = page.locator('button[data-date]:not([aria-disabled="true"])').first();
  await expect(firstDate).toBeVisible();
  await firstDate.click();
  const firstSlot = page.locator('input[name="slot"]').first();
  await expect(firstSlot).toBeAttached();
  await firstSlot.check({ force: true });
  await page.getByTestId("step-next").click();
  await page.getByLabel("Full name").fill("Recovery Test");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByLabel(/I agree that/).check();
  await page.getByTestId("step-next").click();
  await expect(page.getByTestId("step-heading")).toHaveText("Review and confirm");
  // The bot-timing heuristic needs a human-plausible interval since the page opened.
  await page.waitForTimeout(3200);
}

/**
 * Lets the first booking submission reach the server (which commits it) and then drops the
 * response, exactly like a connection lost after the database saved the booking.
 */
async function loseFirstBookingResponse(page: Page) {
  let lost = 0;
  await page.route("**/book**", async (route: Route) => {
    const request = route.request();
    if (lost === 0 && request.method() === "POST" && request.postData()?.includes("attemptId")) {
      lost += 1;
      await route.fetch(); // the server processes and commits the booking
      await route.abort("failed"); // ...but the browser never receives the answer
      return;
    }
    await route.continue();
  });
  return () => lost;
}

async function appointmentsFor(phone: string) {
  const { data, error } = await serviceClient()
    .from("appointments")
    .select("reference, status")
    .eq("patient_phone", `+91${phone}`);
  expect(error).toBeNull();
  return data ?? [];
}

test.describe("booking recovery after a lost response", () => {
  test("checking again returns the booking that was already saved, without booking twice", async ({
    page,
  }) => {
    const phone = uniquePhone();
    await reachReview(page, phone);
    const lostCount = await loseFirstBookingResponse(page);

    await page.getByTestId("step-next").click();
    const alert = page.getByTestId("submit-error");
    await expect(alert).toContainText("We couldn't confirm your booking yet");
    await expect(alert).not.toContainText(/nothing (was )?booked/i);
    expect(lostCount()).toBe(1);

    // The booking really was saved while the browser lost the response.
    const saved = await appointmentsFor(phone);
    expect(saved).toHaveLength(1);

    const retry = page.getByTestId("step-next");
    await expect(retry).toHaveText(/Check again/);
    await retry.click();
    await expect(page).toHaveURL(new RegExp(`/book/confirmation/${saved[0]!.reference}$`));
    await expect(page.getByTestId("booking-reference")).toHaveText(saved[0]!.reference);

    expect(await appointmentsFor(phone)).toHaveLength(1);
  });

  test("a reload after a lost response finds the saved booking", async ({ page }) => {
    const phone = uniquePhone();
    await reachReview(page, phone);
    await loseFirstBookingResponse(page);
    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("submit-error")).toBeVisible();
    const saved = await appointmentsFor(phone);
    expect(saved).toHaveLength(1);

    await page.unrouteAll({ behavior: "wait" });
    await page.reload();
    const notice = page.getByTestId("recovery-notice");
    await expect(notice).toContainText("Your earlier booking was saved");
    await expect(notice).toContainText(saved[0]!.reference);
    await notice.getByRole("link", { name: `View booking ${saved[0]!.reference}` }).click();
    await expect(page).toHaveURL(new RegExp(`/book/confirmation/${saved[0]!.reference}$`));

    // Resolved: a later visit to the booking page does not show the notice again.
    await gotoHydrated(page, "/book");
    await expect(page.getByTestId("recovery-notice")).toHaveCount(0);
    expect(await appointmentsFor(phone)).toHaveLength(1);
  });

  test("a reload after a request that never reached the server says nothing was booked", async ({
    page,
  }) => {
    const phone = uniquePhone();
    await reachReview(page, phone);
    await page.route("**/book**", (route) =>
      route.request().method() === "POST" && route.request().postData()?.includes("attemptId")
        ? route.abort("failed")
        : route.continue(),
    );
    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("submit-error")).toContainText(
      "We couldn't confirm your booking yet",
    );
    await page.unrouteAll({ behavior: "wait" });
    await page.reload();
    await expect(page.getByTestId("recovery-notice")).toContainText(
      "Your earlier request did not create a booking",
    );
    expect(await appointmentsFor(phone)).toHaveLength(0);
  });
});

test.describe("booking recovery guidance", () => {
  test("an unreachable booking system is explained, and checking again books exactly once", async ({
    page,
  }) => {
    const phone = uniquePhone();
    await reachReview(page, phone);
    let failures = 0;
    await page.route("**/book**", async (route) => {
      const request = route.request();
      if (request.method() !== "POST" || !request.postData()?.includes("attemptId")) {
        return route.continue();
      }
      if (failures < 2) {
        failures += 1;
        return route.fulfill({ status: 503, body: "Service unavailable" });
      }
      await new Promise((resolve) => setTimeout(resolve, 800)); // long enough to see "Checking…"
      return route.continue();
    });

    await page.getByTestId("step-next").click();
    const alert = page.getByTestId("submit-error");
    await expect(alert).toContainText("We couldn't confirm your booking yet");
    await expect(alert.getByRole("link", { name: /\+91/ })).toBeVisible();

    await page.getByTestId("step-next").click();
    await expect(alert).toContainText("We still can't reach the booking system");
    await expect(alert).toContainText("Please call the clinic to check before booking again");
    expect(await appointmentsFor(phone)).toHaveLength(0);

    const retry = page.getByTestId("step-next");
    await retry.click();
    await expect(retry).toHaveText(/Checking…/);
    await expect(page).toHaveURL(/\/book\/confirmation\/CF-/);
    expect(await appointmentsFor(phone)).toHaveLength(1);
  });

  test("changing the time after a lost response shows the saved booking instead of booking again", async ({
    page,
  }) => {
    const phone = uniquePhone();
    await reachReview(page, phone);
    await loseFirstBookingResponse(page);
    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("submit-error")).toContainText(
      "We couldn't confirm your booking yet",
    );
    const saved = await appointmentsFor(phone);
    expect(saved).toHaveLength(1);

    // The patient goes back and picks another time with the same, still unresolved, attempt.
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.getByTestId("step-heading")).toHaveText("Pick a date and time");
    const otherSlot = page.locator('input[name="slot"]:not(:checked)').first();
    await otherSlot.check({ force: true });
    await page.getByTestId("step-next").click();
    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("step-heading")).toHaveText("Review and confirm");
    await page.getByTestId("step-next").click();

    const alert = page.getByTestId("submit-error");
    await expect(alert).toContainText(`already saved as booking ${saved[0]!.reference}`);
    await expect(
      alert.getByRole("link", { name: `View booking ${saved[0]!.reference}` }),
    ).toBeVisible();
    expect(await appointmentsFor(phone)).toHaveLength(1);
  });

  test("an attempt too old to check sends the patient to the clinic before booking again", async ({
    page,
  }) => {
    await gotoHydrated(page, booking);
    await page.evaluate(() => {
      sessionStorage.setItem(
        "clinicflow:booking-attempt",
        JSON.stringify({
          id: "4f8c2a7e-1b3d-4c5e-9f60-718293a4b5c6",
          createdAt: Date.now() - 24 * 60 * 60 * 1000,
        }),
      );
    });
    await page.reload();
    const notice = page.getByTestId("recovery-notice");
    await expect(notice).toContainText("We can't check your earlier request any more");
    await expect(notice.getByRole("link", { name: /\+91/ })).toBeVisible();
    // The old ID is dropped, so it is never sent again.
    expect(
      await page.evaluate(() => sessionStorage.getItem("clinicflow:booking-attempt")),
    ).toBeNull();
  });
});

test.describe("public opening status", () => {
  test("a clinic-wide closure shows the clinic as closed without revealing the staff note", async ({
    page,
  }) => {
    const today = clinicDate(new Date().toISOString());
    const supabase = serviceClient();
    const { data: doctor } = await supabase
      .from("doctors")
      .select("id")
      .eq("slug", "dr-meera-iyer")
      .single();

    // A single doctor's leave is not a clinic closure.
    await gotoHydrated(page, "/");
    const before = (
      await page
        .getByText(/^(Open|Closed) now$/)
        .first()
        .textContent()
    )?.trim();
    const { data: leave, error: leaveError } = await supabase
      .from("blocked_dates")
      .insert({
        doctor_id: doctor!.id,
        start_date: today,
        end_date: today,
        kind: "unavailable",
        reason: "E2E doctor leave note",
      })
      .select("id")
      .single();
    expect(leaveError).toBeNull();

    const { data: closure, error } = await supabase
      .from("blocked_dates")
      .insert({
        doctor_id: null,
        start_date: today,
        end_date: today,
        kind: "unavailable",
        reason: "E2E private staff note",
      })
      .select("id")
      .single();
    expect(error).toBeNull();
    try {
      await gotoHydrated(page, "/");
      await expect(page.getByText("Closed now").first()).toBeVisible();
      await expect(page.locator("body")).not.toContainText("E2E private staff note");
      await expect(page.locator("body")).not.toContainText("E2E doctor leave note");
      await expect(page.locator("#contact")).toContainText("Upcoming closures");

      // Remove the clinic-wide block: the doctor's leave alone leaves the status as it was.
      await supabase.from("blocked_dates").delete().eq("id", closure!.id);
      await gotoHydrated(page, "/");
      await expect(page.getByText(/^(Open|Closed) now$/).first()).toHaveText(before ?? "");
    } finally {
      await supabase.from("blocked_dates").delete().in("id", [closure!.id, leave!.id]);
    }
  });
});
