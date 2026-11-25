import { test, expect } from "@playwright/test";

test("resets a LinkedIn CTA slide to pack default and reports status feedback", async ({
  page,
}) => {
  await page.goto("/dev/carousel-fixtures?platform=linkedin");
  await expect(
    page.getByText("LinkedIn Carousel", { exact: true })
  ).toBeVisible();

  await page.getByRole("button", { name: "5. CTA", exact: true }).click();
  await expect(page.getByText("Slide 5 (cta)", { exact: true })).toBeVisible();

  // Change graphics style and surface away from pack default
  await page.getByLabel("Graphics style", { exact: true }).click();
  await page.getByRole("option", { name: "Simple CTA", exact: true }).click();
  await expect(
    page.locator('[data-carousel-template="signal-cta"]:not([aria-hidden="true"] *)')
  ).toHaveCount(1);

  await page.getByRole("button", { name: "Edward dark", exact: true }).click();

  // Reset slide to pack default
  await page
    .getByRole("button", { name: "Reset slide to pack default", exact: true })
    .click();

  await expect(
    page.locator(
      '[data-carousel-template="cta-action-close"]:not([aria-hidden="true"] *)'
    )
  ).toHaveCount(1);
  await expect(
    page.getByRole("status").filter({ hasText: /Reset slide to pack default/ })
  ).toBeVisible();

  // Clicking reset again while already at pack default gives explicit feedback
  await page
    .getByRole("button", { name: "Reset slide to pack default", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: /Already using pack default/ })
  ).toBeVisible();
});

test("scheduling to Buffer persists and shows up in Library Buffer Queue", async ({
  page,
  request,
}) => {
  const uniqueCaption = `LinkedIn scheduled check ${Date.now()}`;

  // Connect Demo Buffer Workspace via API (only when not configured with a live token)
  const statusRes = await request.get("/api/buffer/status");
  expect(statusRes.ok()).toBe(true);
  const statusData = (await statusRes.json()) as {
    connection: { mode: string };
    envTokenConfigured?: boolean;
  };
  test.skip(
    statusData.connection.mode === "token" ||
      statusData.connection.mode === "oauth" ||
      Boolean(statusData.envTokenConfigured),
    "Skip demo scheduling check when live Buffer credentials are configured."
  );

  const connectRes = await request.post("/api/buffer/connect", {
    data: { action: "demo" },
  });
  expect(connectRes.ok()).toBe(true);

  const scheduleRes = await request.post("/api/buffer/schedule", {
    data: {
      format: "li_carousel",
      channelId: "mock-li-1",
      text: uniqueCaption,
      mode: "addToQueue",
    },
  });
  expect(scheduleRes.ok()).toBe(true);

  await page.goto("/library?tab=queue");
  await expect(page.getByText(uniqueCaption, { exact: true })).toBeVisible();

  // Confirm persistence across a full browser reload
  await page.reload();
  await expect(page.getByText(uniqueCaption, { exact: true })).toBeVisible();
});
