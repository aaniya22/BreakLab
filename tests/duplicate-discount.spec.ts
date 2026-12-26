import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const reference = readFileSync("labs/duplicate-discount/reference.js", "utf8");

test("duplicate-discount journey through all four roles", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const next = (role: string) =>
    page.getByRole("link", { name: `Continue to ${role}` }).click();
  const summary = page.locator("details summary").first();

  await page.goto("/#/lab/duplicate-discount/detective");
  for (const b of ["₹501", "SAVE10", "Apply", "Apply"]) await click(b);
  await page.getByLabel("First unexpected event").selectOption("4");
  await page.getByLabel("Likely cause").selectOption("stack");
  await click("Check diagnosis");

  await next("Tester");
  await click("Use replay");
  await page.getByLabel("Expected value").fill("50.1");
  await click("Check test");

  await next("Developer");
  await click("Plain text");
  await page.getByLabel("JavaScript draft").fill(reference);
  await click("Run checks");

  await next("Reviewer");
  await page.getByLabel("Verdict").selectOption("reject");
  await page.getByRole("combobox", { name: "Reason" }).selectOption("stale");
  await click("Run evidence");
  await expect(summary).toContainText(/(Pass|Fail) ·/);
  await expect(
    page.locator("details summary").filter({ hasText: "Fail ·" }),
  ).toContainText("Change subtotal after applying");
  await click("Submit review");

  await page.getByRole("combobox", { name: "Patch" }).selectOption("guard");
  await page.getByLabel("Verdict").selectOption("approve");
  await page.getByRole("combobox", { name: "Reason" }).selectOption("safe");
  await click("Run evidence");
  await expect(summary).toContainText(/Pass ·/);
  await click("Submit review");
  await expect(page.getByRole("heading", { name: /debrief/i })).toBeVisible();
});