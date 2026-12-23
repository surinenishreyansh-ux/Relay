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
    await p.addInitScript(() =>
      window.addEventListener(
        "relay:analytics",
        (e) =>
          (sessionStorage.events =
            (sessionStorage.events || "") + e.detail.event + ","),
      ),
    );
    await p.goto(
      url + "/?utm_source=campaign&ref=533b5236-180e-4474-b577-e71516194138",
    );
    await p.locator("#demo select").first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator("[name=full_name]").count(), 0);
    await click(".hero .actions a");
    assert.equal(new URL(p.url()).hash, "#waitlist");
    await click('#waitlist a[href="/privacy"]');
    await click('a[href="/#waitlist"]');
    await p.locator("#demo select").first().waitFor();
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
      const art = await p.locator(".hero .illustration .network").boundingBox();
      const title = await p.locator(".hero h1").boundingBox();
      const signup = await p.locator("#waitlist").boundingBox();
      assert(art.y < 844, width + " illustration below first screen");
      assert(
        signup.y >= art.y + art.height &&
          (width <= 740 ? title.y < art.y : art.x > title.x),
        width + " hero placement",
      );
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
      assert.equal(
        await p.locator("[name=use_case]").inputValue(),
        require("./app/choices.json").names[i],
      );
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
    await p.locator("[name=email]").fill("test@invalid");
    await click("#waitlist form button");
    await p.getByText(/Enter a valid email/).waitFor();
    await p.locator("[name=email]").fill("test@example.invalid");
    let calls = 0;
    let nonce;
    await p.route("**/api/waitlist", async (route) => {
      const data = route.request().postDataJSON();
      assert.match(data.nonce, /^[a-f0-9-]{36}$/);
      nonce ??= data.nonce;
      assert.equal(data.nonce, nonce);
      assert.equal(data.use_case, require("./app/choices.json").names[8]);
      assert.equal(data.utm_source, "campaign");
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
    assert.equal(
      await p.locator("[name=email]").inputValue(),
      "test@example.invalid",
    );
    await click("#waitlist form button");
    await p.getByText(/your place is safe/).waitFor();
    await click("#waitlist form button");
    await p.getByText(/queue number is #13/).waitFor();
    assert.match(await p.locator("input[readonly]").inputValue(), /\?ref=/);
    await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await p.getByText("Copy link", { exact: true }).click();
    await p.getByText("Link copied.").waitFor();
    let redeemed = 0;
    await p.route("**/api/invite/redeem", (route) => {
      redeemed++;
      return route.fulfill({ json: { ok: true } });
    });
    await p.goto(url + "/invite/" + "a".repeat(43));
    assert.equal(redeemed, 0);
    await click("main button");
    await p.waitForURL("**/onboarding");
    assert.equal(redeemed, 1);
    for (const event of [
      "waitlist_view",
      "waitlist_submit_error",
      "waitlist_submit_success",
      "referral_link_copied",
      "invite_redeemed",
    ])
      assert((await p.evaluate(() => sessionStorage.events)).includes(event));
    await p.goto(url + "/admin");
    await p.locator("[name=password]").waitFor();
    assert.equal(await p.locator(".metrics").count(), 0);

    const row = {
      id: crypto.randomUUID(),
      email: "owner@example.invalid",
      status: "pending",
      crm_status: "Waiting",
      referrals: 2,
      use_case: "Email Automation",
      queue_number: 1,
    };
    await p.route("**/api/admin/**", (route) => {
      const req = route.request(),
        body = req.postDataJSON();
      if (req.url().endsWith("/invite")) {
        assert.deepEqual(body.ids, [row.id]);
        row.status = "invited";
        return route.fulfill({
          json: {
            links: [
              { email: row.email, url: url + "/invite/" + "b".repeat(43) },
            ],
          },
        });
      }
      return route.fulfill({
        json: {
          total: 1,
          today: 1,
          week: 1,
          referrals: 2,
          groups: [],
          rows: [row],
          matched: 1,
        },
      });
    });
    await p.locator("[name=email]").fill("admin@example.invalid");
    await p.locator("[name=password]").fill("mock");
    await click("form button");
    await p.locator("[name=status]").selectOption("pending");
    await p.locator("[name=referral_count]").fill("2");
    await p.getByText("Apply filters").click();
    await p.getByRole("checkbox").check();
    p.once("dialog", (d) => d.accept());
    await p.getByText("Invite selected (1)").click();
    await p.getByText("Private invitations").waitFor();
    assert.match(await p.locator("input[readonly]").inputValue(), /invite\//);
    await p.getByText("Dismiss links").click();
    await p.getByText("Reissue").waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "admin overflow",
    );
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
