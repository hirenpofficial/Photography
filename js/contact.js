/*
 * Contact page.
 *
 * GitHub Pages has no backend, so the form does one of two things:
 *
 *   1. If site.contactFormEndpoint is set in the JSON (a Formspree or similar
 *      static form endpoint), the message is posted there with fetch().
 *   2. If it is empty — the default — the form validates locally and then hands
 *      the finished message to WhatsApp or the visitor's email client. Nothing
 *      is lost and no secret key is ever committed to a public repository.
 *
 * Never put an API key or SMTP credential in the JSON; every file in this
 * repository is publicly readable.
 */

import { el, icon, mount } from "./core/dom.js";
import { startPage, setPageMeta, whatsappLink, telLink } from "./core/layout.js";
import { getCategories } from "./core/data.js";
import { sectionHead } from "./core/components.js";

startPage({ transparentHeader: true, render });

function render(data) {
  const { business = {}, contact = {}, site = {} } = data;

  setPageMeta({
    title: `Contact | ${business.name}`,
    description: contact.text || `Get in touch with ${business.name}.`,
    image: site.shareImage,
  });

  renderHero(data, contact);
  renderDetails(data);
  renderForm(data);
}

function renderHero(data, contact) {
  mount(document.getElementById("contact-hero"), [
    el("div", { className: "hero-media" }, [
      el("img", { src: data.home?.hero?.image || data.site?.shareImage || "", alt: "", loading: "eager", decoding: "async" }),
    ]),
    el("div", { className: "page-hero-body" }, [
      el("div", { className: "shell" }, [
        el("nav", { className: "breadcrumbs", "aria-label": "Breadcrumb" }, [
          el("a", { href: "index.html", text: "Home" }),
          el("span", { className: "sep", text: "/" }),
          el("span", { "aria-current": "page", text: "Contact" }),
        ]),
        el("span", { className: "eyebrow", text: contact.eyebrow || "Contact" }),
        el("h1", { className: "display-lg", text: contact.title || "Let us talk" }),
        contact.text ? el("p", { className: "lede", text: contact.text }) : null,
      ]),
    ]),
  ]);
}

/* --------------------------------------------------------------- details -- */

function renderDetails(data) {
  const host = document.getElementById("contact-details");
  if (!host) return;

  const { business = {} } = data;
  const whatsapp = whatsappLink(business);
  const phone = telLink(business);

  /* The label is shown as an icon rather than as text, so it still has to be
     readable two other ways: a tooltip for a sighted visitor who does not
     recognise the glyph, and real text for a screen reader, which would
     otherwise announce a bare phone number with no idea what it is. */
  const row = (iconName, label, value, href, external = false) => {
    const content = [
      el("span", { className: "contact-icon" }, [icon(iconName)]),
      el("span", { className: "visually-hidden", text: `${label}: ` }),
      el("span", { className: "value", text: value }),
    ];
    return href
      ? el("a", { href, title: label, target: external ? "_blank" : null, rel: external ? "noopener noreferrer" : null }, content)
      : el("div", { title: label }, content);
  };

  const social = (business.social || []).find((item) => /instagram/i.test(item.label || ""));

  mount(host, [
    el("span", { className: "eyebrow", text: "Studio details" }),
    el("h2", { className: "display-md", text: "Come and find us" }),
    el("div", { className: "contact-list" }, [
      business.phone ? row("bi-telephone", "Phone", business.phone, phone) : null,
      whatsapp ? row("bi-whatsapp", "WhatsApp", "Start a conversation", whatsapp, true) : null,
      business.email ? row("bi-envelope", "Email", business.email, `mailto:${business.email}`) : null,
      social ? row("bi-instagram", "Instagram", data.instagram?.handle || social.label, social.url, true) : null,
      business.location ? row("bi-geo-alt", "Studio", business.location) : null,
      business.hours ? row("bi-clock", "Hours", business.hours) : null,
    ].filter(Boolean)),
    data.contact?.note ? el("p", { className: "form-note", style: { marginTop: "1.5rem" }, text: data.contact.note }) : null,
  ]);
}

/* ------------------------------------------------------------------ form -- */

function renderForm(data) {
  const host = document.getElementById("contact-form");
  if (!host) return;

  const { business = {}, site = {} } = data;
  const endpoint = String(site.contactFormEndpoint || "").trim();

  /* The shoot-type dropdown is built from the same categories as the rest of
     the site — add a category to the JSON and it appears here too. */
  const shootTypes = getCategories(data).map((category) =>
    el("option", { value: category.name, text: category.name })
  );

  const status = el("p", { className: "form-status", hidden: true, role: "status", "aria-live": "polite" });

  const form = el("form", { className: "form-grid", novalidate: true }, [
    field({ name: "name", label: "Your name", required: true, autocomplete: "name" }),
    field({ name: "email", label: "Email", type: "email", required: true, autocomplete: "email" }),
    field({ name: "phone", label: "Phone / WhatsApp", type: "tel", autocomplete: "tel" }),
    field({ name: "date", label: "Date of the shoot", type: "date" }),
    selectField({ name: "shoot", label: "What are we photographing?", options: shootTypes }),
    field({ name: "location", label: "Location" }),
    field({ name: "message", label: "Tell us about the day", type: "textarea", required: true, className: "full" }),
    el("div", { className: "full" }, [
      el("button", { type: "submit", className: "btn-solid", style: { width: "100%" } }, [
        icon("bi-send"), site.bookingLabel || "Send enquiry",
      ]),
      el("p", { className: "form-note", style: { marginTop: "1rem" } , text: endpoint
        ? "We reply to every enquiry within one working day."
        : "Submitting opens WhatsApp or your email app with the message ready to send." }),
      status,
    ]),
  ]);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validate(form)) return;

    const values = Object.fromEntries(new FormData(form).entries());
    if (endpoint) submitToEndpoint(endpoint, values, form, status);
    else handOff(values, business, status);
  });

  mount(host, [
    sectionHead({ eyebrow: "Enquiry", title: "Tell us about your shoot", level: "h2" }),
    form,
  ]);
}

function field({ name, label, type = "text", required = false, autocomplete, className = "" }) {
  const input = type === "textarea"
    ? el("textarea", { id: `field-${name}`, name, required: required || null, rows: "6" })
    : el("input", { id: `field-${name}`, name, type, required: required || null, autocomplete: autocomplete || null });

  return el("div", { className: `field ${className}`.trim() }, [
    el("label", { for: `field-${name}`, text: required ? `${label} *` : label }),
    input,
    el("span", { className: "error", text: "Please complete this field." }),
  ]);
}

function selectField({ name, label, options }) {
  return el("div", { className: "field" }, [
    el("label", { for: `field-${name}`, text: label }),
    el("select", { id: `field-${name}`, name }, [
      el("option", { value: "", text: "Not sure yet" }),
      ...options,
    ]),
    el("span", { className: "error", text: "Please choose an option." }),
  ]);
}

function validate(form) {
  let firstInvalid = null;

  form.querySelectorAll(".field").forEach((wrapper) => {
    const control = wrapper.querySelector("input, textarea, select");
    if (!control) return;

    const value = control.value.trim();
    let message = "";

    if (control.required && !value) message = "Please complete this field.";
    else if (control.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) message = "Please enter a valid email address.";

    wrapper.classList.toggle("is-invalid", Boolean(message));
    if (message) {
      wrapper.querySelector(".error").textContent = message;
      control.setAttribute("aria-invalid", "true");
      if (!firstInvalid) firstInvalid = control;
    } else {
      control.removeAttribute("aria-invalid");
    }
  });

  if (firstInvalid) firstInvalid.focus();
  return !firstInvalid;
}

function composeMessage(values) {
  return [
    `Hello, I would like to enquire about a shoot.`,
    ``,
    `Name: ${values.name}`,
    values.email ? `Email: ${values.email}` : "",
    values.phone ? `Phone: ${values.phone}` : "",
    values.shoot ? `Shoot: ${values.shoot}` : "",
    values.date ? `Date: ${values.date}` : "",
    values.location ? `Location: ${values.location}` : "",
    ``,
    values.message,
  ].filter((line) => line !== "").join("\n");
}

/* No endpoint configured: hand the finished message to WhatsApp or email. */
function handOff(values, business, status) {
  const message = composeMessage(values);
  const whatsapp = whatsappLink(business, message);
  const mailto = business.email
    ? `mailto:${business.email}?subject=${encodeURIComponent(`Photography enquiry — ${values.name}`)}&body=${encodeURIComponent(message)}`
    : "";

  status.hidden = false;
  status.className = "form-status is-success";
  mount(status, [
    el("strong", { text: "Your message is ready." }),
    el("span", { text: " Choose how you would like to send it:" }),
    el("span", { style: { display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.85rem" } }, [
      whatsapp ? el("a", { className: "btn-solid btn-sm", href: whatsapp, target: "_blank", rel: "noopener noreferrer" }, [icon("bi-whatsapp"), "WhatsApp"]) : null,
      mailto ? el("a", { className: "btn-line btn-sm", href: mailto }, [icon("bi-envelope"), "Email"]) : null,
    ]),
  ]);
  status.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* Endpoint configured: post it. Formspree and friends accept this shape. */
async function submitToEndpoint(endpoint, values, form, status) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  status.hidden = false;
  status.className = "form-status";
  status.textContent = "Sending your enquiry…";

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(values),
    });
    if (!response.ok) throw new Error(`Form endpoint returned ${response.status}`);

    form.reset();
    status.className = "form-status is-success";
    status.textContent = "Thank you — your enquiry is on its way. We reply within one working day.";
  } catch (error) {
    console.error("[photography] enquiry could not be sent", error);
    status.className = "form-status is-error";
    status.textContent = "Sorry, that did not send. Please try again, or reach us on WhatsApp.";
  } finally {
    button.disabled = false;
  }
}
