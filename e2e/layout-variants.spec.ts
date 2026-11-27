import { expect, test, type Page } from "@playwright/test";

import { gotoHydrated } from "./auth";
import { serviceClient } from "./support";

/**
 * Real content varies: a one-doctor practice, a very long clinic name. These tests change the
 * local demo data for a moment and always restore it.
 */

async function noHorizontalScroll(page: Page, widths: number[], url: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(url);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal scroll on ${url} at ${width}px`).toBe(false);
  }
}

test("a one-doctor practice gets a deliberately small layout", async ({ page }) => {
  const supabase = serviceClient();
  const { data: active } = await supabase.from("doctors").select("id, slug").eq("is_active", true);
  const others = (active ?? []).filter((doctor) => doctor.slug !== "dr-meera-iyer");
  expect(others.length).toBeGreaterThan(0);
  try {
    const { error } = await supabase
      .from("doctors")
      .update({ is_active: false })
      .in(
        "id",
        others.map((doctor) => doctor.id),
      );
    expect(error).toBeNull();

    await gotoHydrated(page, "/");
    const cards = page.locator('section[aria-labelledby="doctors-heading"] article');
    await expect(cards).toHaveCount(1);
    await expect(page.getByText("Doctor in the clinic", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Full profile$/ })).toBeVisible();
    // The single card keeps a readable width instead of a quarter of an empty grid.
    const box = await cards.first().boundingBox();
    expect(box!.width).toBeGreaterThan(300);
    expect(box!.width).toBeLessThanOrEqual(400);

    await noHorizontalScroll(page, [320, 390, 1440], "/doctors");
    await expect(page.locator("main article")).toHaveCount(1);
  } finally {
    await supabase
      .from("doctors")
      .update({ is_active: true })
      .in(
        "id",
        others.map((doctor) => doctor.id),
      );
  }
});

test("a long clinic name fits the header and footer on small screens", async ({ page }) => {
  const supabase = serviceClient();
  const { data: clinic } = await supabase.from("clinics").select("id, name").single();
  const longName = "Sanjeevani Family Clinic and Child Health Centre of Shanti Nagar East";
  try {
    const { error } = await supabase
      .from("clinics")
      .update({ name: longName })
      .eq("id", clinic!.id);
    expect(error).toBeNull();
    await noHorizontalScroll(page, [320, 390, 768, 1024, 1440], "/");
    await expect(page.locator("footer")).toContainText(longName);
  } finally {
    await supabase.from("clinics").update({ name: clinic!.name }).eq("id", clinic!.id);
  }
});
