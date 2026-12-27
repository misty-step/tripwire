// Run against a local Wrangler build. All play stays on the device.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const origin = process.argv[2] || "http://127.0.0.1:8787";
const output = process.argv[3];
if (output) mkdirSync(output, { recursive: true });
const chrome = await chromium.launch({ channel: "chrome" });
try {
  await Promise.all(
    [
      [1440, 900],
      [390, 844],
      [320, 640],
    ].map(([width, height]) => check({ width, height })),
  );
} finally {
  await chrome.close();
}

async function check(viewport) {
  const phone = viewport.width < 500;
  const page = await chrome.newPage({
    viewport,
    isMobile: phone,
    hasTouch: phone,
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  let documents = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (request) => {
    if (request.resourceType() === "document") documents++;
    if (/\/(film\/|api\/table)/.test(new URL(request.url()).pathname))
      errors.push("Practice requested a movie or a live table");
  });
  // Observe the actual entrance and staggered awards before measuring.
  const settled = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
          .map((a) => a.finished),
      );
    });
  const shot = async (name) => {
    await settled();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
    if (output)
      await page.screenshot({
        path: join(output, name + "-" + viewport.width + ".png"),
      });
  };
  await page.goto(origin);
  await page.waitForSelector(".practice");
  await page.evaluate(() => {
    window.jumps = [];
    document.addEventListener(
      "click",
      (event) => {
        const name = event.target.closest("a, button")?.innerText;
        const start = scrollY;
        requestAnimationFrame(() => {
          if (scrollY !== start) window.jumps.push([name, start, scrollY]);
        });
      },
      true,
    );
  });
  await shot("home");
  // Use the visible button just as a player would. Locator.click can
  // automatically center a target while the new stage is settling.
  const act = async (name) => {
    const button = page.locator('[data-act="' + name + '"]').first();
    await button.waitFor();
    await settled();
    const { x, y } = await button.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      if (!el.contains(document.elementFromPoint(x, y)) || el.disabled)
        throw Error("Unreachable " + el.dataset.act);
      return { x, y };
    });
    await page.mouse.click(x, y);
  };
  await act("createForm");
  await act("home");
  await page.click("#play");
  await page.click('dialog a[href="/?join"]');
  await page.waitForSelector("input[name=code]");
  await page.goBack();
  await page.click(".practice");
  await act("rush");
  await shot("rush");
  await act("suggest");
  await act("split");
  await act("suggest");
  await act("more");
  await shot("judge");
  await act("score");
  await shot("reveal");
  await act("next");
  await act("select");
  await page.fill("#write-in", "butterfly");
  await act("pick");
  await page.waitForSelector("#clock");
  await page.waitForSelector(".awards");
  await shot("prediction");
  await act("next");
  await shot("scores");
  await act("start");
  await page.click("#room");
  await page.waitForSelector(".practice");
  assert.equal(documents, 1);
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.jumps), []);
  console.log(viewport.width, "practice, replay and exit in one document");
  await page.goto(new URL("/playground", origin).href);
  await page.getByRole("button", { name: "Palettes" }).click();
  assert.equal(await page.locator(".tile .swatches span").count(), 8 * 5);
  await shot("palettes");
  await page.click('[data-do="open"][data-code="blurt"]');
  await page.click('[data-do="mix"]');
  assert.equal(await page.locator(".controls select").count(), 6);
  await page.selectOption('[data-part="color"]', "cat");
  await page.click('[data-do="save"]');
  await page.reload();
  await page.waitForSelector('[data-do="save"][aria-pressed="true"]');
  for (const link of await page.locator(".launch a").all()) {
    const href = new URL(await link.getAttribute("href"), origin);
    assert.equal(href.searchParams.get("look"), "blurt.blurt.blurt.blurt.cat");
  }
  assert.deepEqual(errors, []);
  console.log(viewport.width, "all eight palettes and saved mix on both play links");
  await page.close();
}
