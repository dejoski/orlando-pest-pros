// The HTML form remains a native URL-encoded POST when the script cannot load.
function eventId() {
  try { return "opp-" + crypto.randomUUID(); }
  catch { return "opp-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
}

function invalidField(data) {
  if ((data.get("name") || "").trim().length < 2) return ["name", "Please enter your name."];
  const phone = data.get("phone")?.trim() || "";
  if (!/^\+?[\d() .-]{10,24}$/.test(phone) || !/^1?\d{10}$/.test(phone.replace(/\D/g, ""))) {
    return ["phone", "Please include your area code and ten-digit phone number."];
  }
  if (!data.get("service")) return ["service", "Please choose a service."];
  if (!data.get("city")) return ["city", "Please choose your city."];
}

export function mountQuoteForm(form, browser = window) {
  const fields = form.querySelector("fieldset");
  const error = form.querySelector("#qf-error");
  const button = form.querySelector("#qf-submit");
  if (!fields || !error || !button) return;
  const label = button.textContent.trim();
  const stamp = form.elements.form_started_at;
  stamp.value = new Date().toISOString();
  form.elements.source_page.value = browser.location.pathname.slice(0, 200);
  let previous, id, invalid;

  function clearError() {
    error.classList.add("hidden");
    error.textContent = "";
    invalid?.removeAttribute("aria-invalid");
    invalid?.removeAttribute("aria-describedby");
    invalid = undefined;
  }

  function fail(message, field) {
    error.textContent = message;
    error.classList.remove("hidden");
    if (field) {
      invalid = form.elements[field];
      invalid.setAttribute("aria-invalid", "true");
      invalid.setAttribute("aria-describedby", error.id);
    }
    (invalid || error).focus();
  }

  if (new URLSearchParams(browser.location.search).get("quote") === "error") {
    fail("Your request couldn't be sent. Please check your name and phone and try again.");
  }
  form.addEventListener("input", clearError);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    clearError();
    const data = new URLSearchParams(new browser.FormData(form));
    const problem = invalidField(data);
    if (problem) return fail(problem[1], problem[0]);

    // A manual retry of the same details carries the same event ID. Keep
    // this comparison in memory only. The intake controls deduplication.
    const snapshot = data.toString();
    if (snapshot !== previous) {
      previous = snapshot;
      id = eventId();
    }
    data.set("event_id", id);
    data.set("page_title", browser.document.title.slice(0, 200));
    try {
      const attr = browser.oppAttribution?.();
      if (attr) {
        data.set("attr_first_medium", String(attr.channel || ""));
        data.set("attr_first_source", String(attr.referrer || ""));
      }
    } catch { /* Attribution is optional. */ }

    const controller = new AbortController();
    const timer = browser.setTimeout(() => controller.abort(), 15000);
    fields.disabled = button.disabled = true;
    button.textContent = "Sending…";
    form.setAttribute("aria-busy", "true");
    let message = "We couldn't confirm delivery. Your details are still here. Please check your connection before retrying.";
    try {
      const response = await browser.fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: data,
        signal: controller.signal,
      });
      if (response.ok && (await response.json())?.ok === true) {
        previous = undefined;
        form.reset();
        stamp.value = new Date().toISOString();
        form.elements.source_page.value = browser.location.pathname.slice(0, 200);
        browser.location.href = "/thank-you/";
        return;
      }
      if (response.status === 429) {
        message = "Too many requests from this connection. Please wait a few minutes before trying again.";
      } else if (response.status === 400 || response.status === 422) {
        message = "Your request was not accepted. Please check your details and try again.";
      }
    } catch { /* Delivery is uncertain. Never silently resubmit. */ }
    finally {
      browser.clearTimeout(timer);
      fields.disabled = button.disabled = false;
      button.textContent = label;
      form.removeAttribute("aria-busy");
    }
    fail(message);
  });
  form.noValidate = true;
}
