import { test, expect, type Page } from "@playwright/test";
import fixtures from "../labs/vanishing-cart/fixtures.json" with { type: "json" };

type Gate = { hold: boolean; queue: (() => void)[] };
declare global {
  interface Window {
    gate: Gate;
  }
}

// Real workers run; the test decides when each one may start.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.gate = { hold: false, queue: [] };
    const Real = window.Worker;
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event) => {
          if (!window.gate.hold || event.data.type !== "ready") return;
          event.stopImmediatePropagation();
          window.gate.queue.push(() => {
            window.gate.hold = false;
            this.dispatchEvent(
              new MessageEvent("message", { data: event.data }),
            );
            window.gate.hold = true;
          });
        });
      }
    };
  });
});

const total = fixtures.length;
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function release(page: Page) {
  await page.waitForFunction(() => window.gate.queue.length > 0);
  await page.evaluate(() => window.gate.queue.shift()!());
}

test("shows progress, stops safely and recovers", async ({ page }) => {
  await page.goto("/#/lab/vanishing-cart/developer");
  const bar = page.getByRole("progressbar", { name: "Check progress" });
  await page.evaluate(() => (window.gate.hold = true));
  await button(page, "Run checks").click();
  await expect(page.getByText(`0 of ${total} cases complete`)).toBeVisible();
  await release(page);
  await expect(page.getByText(`1 of ${total} cases complete`)).toBeVisible();
  await expect(bar).toHaveAttribute("value", "1");

  await button(page, "Stop").click();
  await expect(page.getByText("Run stopped. No score changed.")).toBeVisible();
  await expect(bar).toHaveCount(0);
  await expect(
    page.locator("summary", { hasText: /^(Pass|Fail) · / }),
  ).toHaveCount(0);
  await expect(page.getByText(/0 of 4 roles/)).toBeVisible();

  await page.evaluate(() => (window.gate = { hold: false, queue: [] }));
  await button(page, "Run checks").click();
  await expect(page.getByText("Some checks failed.")).toBeVisible();
  await expect(bar).toHaveCount(0);
});

test("a single Reviewer case counts to one", async ({ page }) => {
  await page.goto("/#/lab/vanishing-cart/reviewer");
  await page.getByLabel("Test case").selectOption(fixtures[0].id);
  await page.evaluate(() => (window.gate.hold = true));
  await button(page, "Run evidence").click();
  await expect(page.getByText("0 of 1 cases complete")).toBeVisible();
  await button(page, "Stop").click();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});