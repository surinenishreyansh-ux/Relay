const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await browser.newPage({
        reducedMotion: "reduce",
        serviceWorkers: "block",
      }),
      errors = [];
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (
        m.location().url.endsWith("/api/waitlist") &&
        m.text().includes("503") &&
        calls === 1
      )
        return;
      if (m.type() === "error") errors.push(m.text());
    });
    const url = "http://localhost:3000";
    const click = (s) => p.locator(s).first().click();
    await p.goto(url + "/?ref=533b5236-180e-4474-b577-e71516194138");
    await p.locator("#demo select").first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator("[name=full_name]").count(), 0);
    console.log(
      "Initial encoded page and assets (bytes)",
      await p.evaluate(() =>
        [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].reduce((sum, r) => sum + r.encodedBodySize, 0),
      ),
    );
    assert.equal(await p.locator(".card").count(), 9);
    assert.equal(await p.locator('a[href^="mailto:"]').count(), 0);
    for (const width of [1440, 1024, 768, 430, 390, 360]) {
      await p.setViewportSize({ width, height: width > 900 ? 930 : 844 });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(180);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " overflow",
      );
      if ([1440, 390].includes(width))
        await p.screenshot({ path: "test-launch-" + width + ".png" });
      console.log("Layout", width);
    }
    await click(".hamb");
    await click(".top a");
    for (const link of await p.locator('a[href^="#"]').all())
      assert(await p.locator(await link.getAttribute("href")).count());
    for (let i = 0; i < 9; i++) {
      const card = p.locator(".card").nth(i);
      await card.getByText("Preview", { exact: true }).click();
      assert.equal(
        await p.locator("#demo select").last().inputValue(),
        String(i),
      );
      await click(".choices button");
      await p.locator(".chat [role=status]").waitFor();
      await card.getByText("Join the waitlist").click();
      assert(await p.locator(".interests input").nth(i).isChecked());
    }
    for (const btn of await p.locator(".industry").all()) {
      await btn.click();
      await p.waitForFunction(
        (x) => document.querySelector("#demo select").value === x,
        await btn.innerText(),
      );
    }
    for (const q of await p.locator("#faq summary").all()) await q.click();
    for (const b of await p.locator("footer button").all()) {
      await b.click();
      await click("dialog button");
    }
    await click(".square");
    await click(".square");
    await p.route("**/api/waitlist", (route) => route.abort());
    await p.locator("[name=full_name]").fill("Browser Test");
    await p.locator("[name=business_name]").fill("Example");
    await p.locator("[name=email]").fill("test@example.invalid");
    await p.locator("[name=phone]").fill("123");
    await p.locator("[name=business_category]").selectOption("Retail");
    await p.locator("[name=consent]").check();
    await click("#waitlist form button");
    await p.getByText(/Enter a valid WhatsApp/).waitFor();
    await p.locator("[name=phone]").fill("9876543210");
    let calls = 0;
    let nonce;
    await p.route("**/api/waitlist", async (route) => {
      const data = route.request().postDataJSON();
      assert.match(data.nonce, /^[a-f0-9-]{36}$/);
      nonce ??= data.nonce;
      assert.equal(data.nonce, nonce);
      assert.equal(data.interested_automations.length, 9);
      assert.equal(data.ref, "533b5236-180e-4474-b577-e71516194138");
      if (++calls === 1) {
        await new Promise((resolve) => setTimeout(resolve, 4500));
        return route.fulfill({
          status: 503,
          json: { error: "Database temporarily unavailable" },
        });
      }
      await route.fulfill({
        json:
          calls === 2
            ? { review: true }
            : { number: 13, code: crypto.randomUUID() },
      });
    });
    await click("#waitlist form button");
    await p.getByText(/may be waking up/).waitFor();
    await p.getByText(/Database temporarily unavailable/).waitFor();
    assert.equal(await p.locator("[name=phone]").inputValue(), "9876543210");
    await click("#waitlist form button");
    await p.getByText(/issue a new number/).waitFor();
    await click("#waitlist form button");
    await p.getByText(/queue number is #13/).waitFor();
    assert.match(await p.locator("input[readonly]").inputValue(), /\?ref=/);
    await p.goto(url + "/admin");
    await p.locator("[name=password]").waitFor();
    assert.equal(await p.locator(".metrics").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "9 previews and joins, 7 industries, registration UI (mocked), sharing and admin gate pass",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
