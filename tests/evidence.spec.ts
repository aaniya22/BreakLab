import { test, expect, type Page } from "@playwright/test";

async function play(page: Page, lab: string, buttons: string[]) {
  await page.goto(`/#/lab/${lab}/detective`);
  for (const name of buttons)
    await page.getByRole("button", { name, exact: true }).click();
  const rows = page.locator("#Evidence").getByRole("listitem");
  await expect(rows).toHaveCount(buttons.length);
  return rows.last();
}

const cases = [
  {
    title: "cart quantity 1 to 0",
    lab: "vanishing-cart",
    buttons: ["Add notebook", "Reload shop"],
    text: "Notebook quantity changed from 1 to 0",
  },
  {
    title: "zero discount stays zero",
    lab: "coupon-boundary",
    buttons: ["₹499"],
    text: "Discount unchanged at 0 rupees",
  },
  {
    title: "search results cleared",
    lab: "stale-search",
    buttons: ["Search cat", "Deliver cat #1", "Clear"],
    text: "First result changed from cat #1 to empty",
  },
];

for (const c of cases) {
  test(c.title, async ({ page }) => {
    const row = await play(page, c.lab, c.buttons);
    const tree = await row.ariaSnapshot();
    expect(tree).toContain(c.text);
    expect(tree).not.toContain("→");
  });
}
