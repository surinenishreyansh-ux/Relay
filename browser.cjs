const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await browser.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push([m.text(), m.location().url]);
    });
    const url = "http://127.0.0.1:3000/";
    const click = (name) =>
      p
        .getByRole("button", { name, exact: true })
        .first()
        .click({ timeout: 6000 });
    const show = (s) =>
      p
        .getByText(s, { exact: true })
        .filter({ visible: true })
        .first()
        .waitFor({ timeout: 8000 });
    await p.goto(url);
    await show("Demo mode");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const m = await (await p.request.get(url + "manifest.webmanifest")).json();
    assert.equal(m.display, "standalone");
    for (const i of m.icons)
      assert((await p.request.get(url + i.src.slice(1))).ok());
    for (const width of [1440, 1024, 768, 430, 390, 360]) {
      await p.setViewportSize({ width, height: 900 });
      for (const [route, txt] of [
        ["home", "Popular automations"],
        ["explore", "WhatsApp AI Automation"],
        ["start", "Choose an automation"],
        ["dashboard", "Overview"],
      ]) {
        await p.goto(url + "#" + route);
        await show(txt);
        await p.waitForTimeout(260);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          width + " " + route,
        );
        if (route === "home" && [1440, 390].includes(width))
          await p.screenshot({ path: "test-" + width + ".png" });
      }
      console.log(width, "passed");
    }
    await p.goto(url + "#start");
    await click("Continue to number →");
    await click("Use sample number");
    await click("Review order →");
    await click("Simulate payment · ₹799");
    await click("Configure business →");
    await click("Use sample details");
    await click("Save details");
    await click("Simulate authorization");
    await click("Run test");
    await click("Activate in demo");
    await click("Pause");
    await click("Resume in demo");
    await p.reload();
    await click("Pause");
    p.once("dialog", (d) => d.accept());
    await click("Delete automation");
    await show("No automations yet. Choose a template to get started.");
    await p.context().setOffline(true);
    await p.goto(url + "offline-check");
    await show("You’re offline");
    assert.deepEqual(errors, []);
    console.log("customer journey and offline passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
