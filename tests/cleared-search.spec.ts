import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const reference = readFileSync("labs/cleared-search/reference.js", "utf8");

test("cleared-search journey through all four roles", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const next = (role: string) =>
    page.getByRole("link", { name: `Continue to ${role}` }).click();
  const summary = page.locator("details summary").first();

  await page.goto("/#/lab/cleared-search/detective");
  for (const b of ["Search ca", "Clear", "Deliver ca #1"]) await click(b);
  await page.getByLabel("First unexpected event").selectOption("3");
  await page.getByLabel("Likely cause").selectOption("cleared");
  await click("Check diagnosis");

  await next("Tester");
  await click("Use replay");
  await page.getByLabel("Expected value").fill("");
  await click("Check test");

  await next("Developer");
  await click("Plain text");
  await page.getByLabel("JavaScript draft").fill(reference);
  await click("Run checks");

  await next("Reviewer");
  await page.getByLabel("Verdict").selectOption("reject");
  await page.getByRole("combobox", { name: "Reason" }).selectOption("repeat");
  await click("Run evidence");
  await expect(summary).toContainText(/(Pass|Fail) ·/);
  await expect(
    page.locator("details summary").filter({ hasText: "Fail ·" }),
  ).toContainText("Same query with a new ID");
  await click("Submit review");

  await page.getByRole("combobox", { name: "Patch" }).selectOption("both");
  await page.getByLabel("Verdict").selectOption("approve");
  await page.getByRole("combobox", { name: "Reason" }).selectOption("strict");
  await click("Run evidence");
  await expect(summary).toContainText(/Pass ·/);
  await click("Submit review");
  await expect(page.getByRole("heading", { name: /debrief/i })).toBeVisible();
});