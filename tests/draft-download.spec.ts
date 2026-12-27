import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const lab = "/#/lab/vanishing-cart/";
const draft = "// नोट ₹ 🛒\n\nfunction step( {\n  return state;\n\n";
const action = (page: Page) =>
  page.getByRole("button", { name: "Download draft", exact: true });

async function download(page: Page) {
  await action(page).focus();
  const event = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  const file = await event;
  expect(file.suggestedFilename()).toBe("vanishing-cart.js");
  return readFile(await file.path(), "utf8");
}

test("downloads the exact draft from both editor modes", async ({ page }) => {
  await page.goto(lab + "developer");

  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(draft);
  expect(await download(page)).toBe(draft);

  await page.getByRole("button", { name: "Plain text" }).click();
  const box = page.getByLabel("JavaScript draft");
  await box.fill(draft + "// edited");
  expect(await download(page)).toBe(draft + "// edited");
  await box.fill("");
  expect(await download(page)).toBe("");

  await expect(box).toHaveValue("");
  await expect(page.getByText(/0 of 4 roles/)).toBeVisible();
});

test("offers the download in Developer only", async ({ page }) => {
  for (const role of ["detective", "tester", "reviewer"]) {
    await page.goto(lab + role);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(action(page)).toHaveCount(0);
  }
});