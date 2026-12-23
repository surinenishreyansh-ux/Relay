function check(ok, message = "Invalid request", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function notify(w, item, text, execution = false, failed = false) {
  w.events.unshift({
    id: item.id,
    i: item.i,
    text,
    execution,
    failed,
    time: Date.now(),
  });
  w.events.length = Math.min(500, w.events.length);
}
function clean(template, data, partial = false) {
  const c = {};
  for (const k of template.keys) {
    const v = data?.[k];
    if (partial && typeof v !== "string") continue;
    check(
      typeof v === "string" && v.trim() && v.length <= 500,
      "Complete all fields with up to 500 characters.",
    );
    c[k] = v.trim();
  }
  return c;
}

module.exports = { check, log: notify, clean };
