import { expect, test, type Page } from "@playwright/test";

import { gotoHydrated, loginAsAdmin } from "./auth";
import { bookViaRpc, findFreeSlot, serviceClient, uniquePhone, type FreeSlot } from "./support";

async function appointmentsFor(phone: string) {
  const { data, error } = await serviceClient()
    .from("appointments")
    .select("id, reference, status, source")
    .eq("patient_phone", `+91${phone}`);
  expect(error).toBeNull();
  return data ?? [];
}

/** Fills the staff booking form for a known free slot. */
async function fillStaffForm(page: Page, slot: FreeSlot, phone: string, name: string) {
  await gotoHydrated(page, "/admin/appointments/new");
  await page.getByTestId("source-phone").check();
  await page.getByTestId("staff-service").selectOption(slot.serviceId);
  await page.getByTestId("staff-doctor").selectOption(slot.doctorId);
  await page.getByTestId("staff-date").fill(slot.date);
  const time = page.locator(`input[name="staff-slot"][value="${slot.start}"]`);
  await expect(time).toBeAttached();
  await time.check({ force: true });
  await page.getByTestId("staff-name").fill(name);
  await page.getByTestId("staff-mobile").fill(phone);
  await page.getByTestId("staff-consent").check();
  await page.getByTestId("status-confirmed").check();
}

test.describe("staff phone and walk-in booking", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test("a double-clicked phone booking creates one confirmed appointment and records who took it", async ({
    page,
  }) => {
    const slot = await findFreeSlot("dr-meera-iyer", "general-consultation", 6);
    const phone = uniquePhone();
    await fillStaffForm(page, slot, phone, "Staff Phone Patient");

    await page.getByTestId("staff-submit").dblclick();
    await expect(page).toHaveURL(/\/admin\/appointments\/[0-9a-f-]{36}\?created=1$/);
    await expect(page.getByTestId("created-notice")).toContainText("confirmed");
    await expect(page.getByTestId("detail-source")).toContainText("phone call");
    await expect(page.getByText("Booking created (phone call)")).toBeVisible();
    await expect(page.getByText(/by E2E Administrator/).first()).toBeVisible();

    const rows = await appointmentsFor(phone);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "confirmed", source: "phone" });
  });

  test("a lost response is retried with the same request and never books twice", async ({
    page,
  }) => {
    const slot = await findFreeSlot("dr-meera-iyer", "general-consultation", 7);
    const phone = uniquePhone();
    await fillStaffForm(page, slot, phone, "Staff Retry Patient");

    let lost = 0;
    await page.route("**/admin/appointments/new", async (route) => {
      const request = route.request();
      if (lost === 0 && request.method() === "POST" && request.postData()?.includes("attemptId")) {
        lost += 1;
        await route.fetch(); // the server saves the appointment...
        return route.abort("failed"); // ...but the answer never arrives
      }
      return route.continue();
    });

    await page.getByTestId("staff-submit").click();
    const feedback = page.getByTestId("staff-booking-feedback");
    await expect(feedback).toContainText("We couldn't confirm the appointment was saved");
    expect(await appointmentsFor(phone)).toHaveLength(1);

    await expect(page.getByTestId("staff-submit")).toHaveText(/Try again/);
    await page.getByTestId("staff-submit").click();
    await expect(page).toHaveURL(/\?created=1$/);
    expect(await appointmentsFor(phone)).toHaveLength(1);
  });

  test("missing choices are explained and nothing is booked", async ({ page }) => {
    await gotoHydrated(page, "/admin/appointments/new");
    await page.getByTestId("staff-submit").click();
    const form = page.getByTestId("staff-booking-form");
    await expect(page.getByTestId("staff-booking-feedback")).toContainText(
      "The appointment was not created",
    );
    await expect(form).toContainText("Choose how the patient booked.");
    await expect(form).toContainText("Choose whether the appointment is confirmed now.");
    await expect(form).toContainText("Confirm that the patient agreed to be contacted");
  });

  test("the time list offers only times that online booking would also offer", async ({ page }) => {
    const slot = await findFreeSlot("dr-meera-iyer", "general-consultation", 8);
    const taken = await bookViaRpc(slot, "Online Patient");
    expect(taken.reference).toMatch(/^CF-/);
    await gotoHydrated(page, "/admin/appointments/new");
    await page.getByTestId("staff-service").selectOption(slot.serviceId);
    await page.getByTestId("staff-doctor").selectOption(slot.doctorId);
    await page.getByTestId("staff-date").fill(slot.date);
    await expect(page.getByText(/Available times|No free times/)).toBeVisible();
    await expect(page.locator(`input[name="staff-slot"][value="${slot.start}"]`)).toHaveCount(0);
  });
});

test.describe("Open WhatsApp shortcut", () => {
  test.beforeEach(async ({ page, context }) => {
    // Never leave the machine: wa.me is answered locally, so no real chat is ever opened.
    await context.route("https://wa.me/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp stub" }),
    );
    await loginAsAdmin(page);
  });

  test("prepares a status-specific message without private details, and opening it changes nothing", async ({
    page,
    context,
  }) => {
    const slot = await findFreeSlot("dr-meera-iyer", "general-consultation", 9);
    const { id, reference } = await bookViaRpc(slot, "WhatsApp Patient");
    const supabase = serviceClient();
    await supabase
      .from("appointments")
      .update({ visit_reason: "E2E private reason", admin_notes: "E2E internal note" })
      .eq("id", id);

    await gotoHydrated(page, `/admin/appointments/${id}`);
    const preview = page.getByTestId("whatsapp-preview");
    await expect(preview).toContainText("Hello WhatsApp Patient");
    await expect(preview).toContainText("Please reply to confirm");
    await expect(preview).toContainText(reference);
    await expect(preview).not.toContainText("E2E private reason");
    await expect(preview).not.toContainText("E2E internal note");

    const open = page.getByTestId("whatsapp-open");
    await expect(open).toHaveText(/Open WhatsApp/);
    const href = (await open.getAttribute("href")) ?? "";
    const url = new URL(href);
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toMatch(/^\/91\d{10}$/);
    expect(url.searchParams.get("text")).toBe((await preview.textContent())?.trim());

    const { count: historyBefore } = await supabase
      .from("appointment_status_history")
      .select("id", { count: "exact", head: true })
      .eq("appointment_id", id);
    const [popup] = await Promise.all([context.waitForEvent("page"), open.click()]);
    await popup.close();
    const { data: after } = await supabase
      .from("appointments")
      .select("status")
      .eq("id", id)
      .single();
    const { count: historyAfter } = await supabase
      .from("appointment_status_history")
      .select("id", { count: "exact", head: true })
      .eq("appointment_id", id);
    expect(after?.status).toBe("pending");
    expect(historyAfter).toBe(historyBefore);

    // Once staff confirm, the message follows the real status.
    await page.getByTestId("action-confirm").click();
    await expect(page.getByTestId("action-feedback")).toContainText("Appointment confirmed");
    await expect(preview).toContainText("is confirmed for");
  });
});

test.describe("schedule editor", () => {
  test("warns before leaving with unsaved working hours", async ({ page }) => {
    await loginAsAdmin(page);
    const { data: doctors } = await serviceClient()
      .from("doctors")
      .select("id, full_name, slug")
      .in("slug", ["dr-sunita-menon", "dr-meera-iyer"]);
    const menon = doctors!.find((d) => d.slug === "dr-sunita-menon")!;
    const iyer = doctors!.find((d) => d.slug === "dr-meera-iyer")!;

    await gotoHydrated(page, `/admin/schedule?doctor=${menon.id}`);
    await page.getByTestId("day-toggle-5").uncheck();
    await expect(page.locator('text="Unsaved change" >> visible=true')).toHaveCount(1);

    const other = page.getByRole("link", { name: iyer.full_name });
    page.once("dialog", (dialog) => void dialog.dismiss());
    await other.click();
    await expect(page).toHaveURL(new RegExp(`doctor=${menon.id}`));
    await expect(page.getByTestId("day-toggle-5")).not.toBeChecked();

    page.once("dialog", (dialog) => void dialog.accept());
    await other.click();
    await expect(page).toHaveURL(new RegExp(`doctor=${iyer.id}`));
  });
});
