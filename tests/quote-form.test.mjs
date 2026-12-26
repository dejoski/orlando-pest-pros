import assert from "node:assert/strict";
import test from "node:test";
import { mountQuoteForm } from "../src/lib/quote-form.mjs";

function fixture() {
  const requests = [], listeners = {}, timers = new Set();
  const field = () => ({
    textContent: "", classList: { add() {}, remove() {} },
    setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; },
    focus() { this.focused = true; },
  });
  const fields = field(), error = { ...field(), id: "qf-error" };
  const button = { ...field(), textContent: "Send" };
  const data = { name: "Sample User", phone: "+1 (407) 555-0123", city: "Orlando", service: "Ants", website: "" };
  const form = {
    ...field(), action: "https://intake.test/quote",
    elements: Object.fromEntries([...Object.keys(data), "form_started_at", "source_page"].map(k => [k, field()])),
    querySelector: key => ({ fieldset: fields, "#qf-error": error, "#qf-submit": button })[key],
    addEventListener: (key, callback) => { listeners[key] = callback; },
    reset() { this.didReset = true; },
  };
  const browser = {
    location: { pathname: "/locations/orlando/", search: "?utm_medium=ppc" },
    document: { title: "Orlando quote" },
    oppAttribution: () => ({ channel: "paid", referrer: "" }),
    FormData: class extends URLSearchParams {
      constructor(f) {
        assert.equal(fields.disabled || false, false);
        super({ ...data, source_page: f.elements.source_page.value, form_started_at: f.elements.form_started_at.value });
      }
    },
    setTimeout: cb => { timers.add(cb); return cb; },
    clearTimeout: cb => timers.delete(cb),
    fetch: async (url, init) => {
      requests.push({ url, ...init });
      return browser.reply(init);
    },
    reply: () => Response.json({ ok: true }),
  };
  mountQuoteForm(form, browser);
  const submit = () => listeners.submit({ preventDefault() {} });
  return { submit, requests, form, data, browser, error, fields, button, timers };
}

test("invalid details are flagged in place, never submitted", async () => {
  for (const [name, value] of [["name", " "], ["phone", "-------"], ["phone", "407"], ["service", ""], ["city", ""]]) {
    const f = fixture();
    f.data[name] = value;
    await f.submit();
    assert.equal(f.requests.length, 0);
    assert.equal(f.form.elements[name]["aria-invalid"], "true");
    assert.ok(f.form.elements[name].focused);
    assert.ok(f.error.textContent);
  }
});

test("one request per pending submission, then redirect after a real success", async () => {
  const f = fixture();
  const pending = Promise.withResolvers();
  f.browser.reply = () => pending.promise;
  const first = f.submit();
  await f.submit();
  assert.equal(f.requests.length, 1);
  assert.equal(f.button.disabled, true);
  assert.equal(f.fields.disabled, true);
  assert.equal(f.browser.location.href, undefined);
  const req = f.requests[0];
  assert.equal(req.url, f.form.action);
  assert.equal(req.method, "POST");
  assert.equal(req.body.get("attr_first_medium"), "paid");
  assert.equal(req.body.get("source_page"), "/locations/orlando/");
  assert.equal(req.body.get("phone"), f.data.phone);
  pending.resolve(Response.json({ ok: true }, { status: 201 }));
  await first;
  assert.equal(f.browser.location.href, "/thank-you/");
  assert.ok(f.form.didReset);
  assert.equal(f.timers.size, 0);
});

test("unconfirmed delivery keeps details, unlocks controls and never redirects", async () => {
  for (const reply of [
    () => new Response("slow down", { status: 429 }),
    () => new Response("bad", { status: 422 }),
    () => new Response("error", { status: 503 }),
    () => new Response("<html>OK</html>"),
    () => Response.json({ ok: "false" }),
    () => { throw Error("offline"); },
  ]) {
    const f = fixture();
    f.browser.reply = reply;
    await f.submit();
    assert.equal(f.requests.length, 1);
    assert.equal(f.form.didReset, undefined);
    assert.equal(f.browser.location.href, undefined);
    assert.equal(f.button.disabled, false);
    assert.equal(f.fields.disabled, false);
    assert.equal(f.timers.size, 0);
    assert.ok(f.error.textContent && f.error.focused);
  }
});

test("timeout preserves the event ID for a manual retry until input changes", async () => {
  const f = fixture();
  f.browser.oppAttribution = () => { throw Error("blocked"); };
  f.browser.reply = ({ signal }) => new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  });
  const waiting = f.submit();
  for (const fire of f.timers) fire();
  await waiting;
  assert.equal(f.button.disabled, false);
  assert.equal(f.requests.length, 1);
  f.browser.reply = () => Response.json({ ok: false }, { status: 429 });
  await f.submit();
  assert.match(f.error.textContent, /wait/);
  f.data.city = "Kissimmee";
  f.browser.reply = () => Response.json({ ok: true });
  await f.submit();
  const ids = f.requests.map(req => req.body.get("event_id"));
  assert.ok(ids[0]);
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[1], ids[2]);
  assert.equal(f.browser.location.href, "/thank-you/");
});
