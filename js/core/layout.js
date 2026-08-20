/*
 * Page chrome: header, navigation, footer, floating actions, scroll state,
 * reveal animations and the per-page SEO metadata.
 *
 * The header and footer are generated from JSON on every page, which is why a
 * new category appears in the navigation dropdown and the footer column without
 * a single HTML file being touched.
 */

import { el, icon, mount, categoryUrl, galleryUrl, currentPage } from "./dom.js";
import { configureMedia } from "./media.js";
import { loadPhotographyData, getCategories } from "./data.js";
import { errorBlock } from "./components.js";

/* --------------------------------------------------------------- whatsapp -- */

export function whatsappLink(business = {}, message) {
  const digits = String(business.whatsapp || business.phone || "").replace(/\D/g, "");
  const text = message || business.whatsappMessage || "Hello! I would like to know more about your photography.";
  if (!digits) return "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function telLink(business = {}) {
  const digits = String(business.phone || "").replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

/* --------------------------------------------------------------- header --- */

function brand(business, { footer = false } = {}) {
  return el("a", { className: "brand", href: "index.html", "aria-label": `${business.name || "Home"} — home` }, [
    el("span", { className: "brand-name", text: business.name || "Studio" }),
    business.kicker ? el("span", { className: "brand-kicker", text: business.kicker }) : null,
  ]);
}

function isCurrent(href) {
  const target = String(href || "").split("#")[0].split("?")[0];
  return target === currentPage();
}

function categoryMenu(categories) {
  const menu = el("div", { className: "nav-dropdown-menu" });
  categories.forEach((category) => {
    menu.append(el("a", { href: categoryUrl(category) }, [
      el("span", { text: category.shortName }),
      el("span", { className: "count", text: category.photoCount || "Soon" }),
    ]));
  });
  menu.append(el("div", { className: "divider" }));
  menu.append(el("a", { href: "gallery.html" }, [el("span", { text: "All photographs" }), icon("bi-arrow-right")]));
  return menu;
}

function primaryNav(data) {
  const nav = el("nav", { className: "primary-nav", "aria-label": "Primary" });
  const categories = getCategories(data);

  data.navigation.forEach((item) => {
    const wantsCategories = item.children === "categories" && categories.length > 0;
    const link = el("a", {
      className: `nav-link${isCurrent(item.href) ? " is-active" : ""}`,
      href: item.href,
    }, [item.label, wantsCategories ? icon("bi-chevron-down") : null]);

    if (!wantsCategories) {
      nav.append(link);
      return;
    }

    const wrapper = el("div", { className: "nav-dropdown" }, [link, categoryMenu(categories)]);
    const open = () => wrapper.classList.add("is-open");
    const close = () => wrapper.classList.remove("is-open");

    wrapper.addEventListener("pointerenter", open);
    wrapper.addEventListener("pointerleave", close);
    wrapper.addEventListener("focusin", open);
    wrapper.addEventListener("focusout", (event) => {
      if (!wrapper.contains(event.relatedTarget)) close();
    });
    wrapper.addEventListener("keydown", (event) => {
      if (event.key === "Escape") { close(); link.focus(); }
    });

    nav.append(wrapper);
  });

  return nav;
}

function renderHeader(data) {
  const { business, site } = data;
  const header = document.querySelector(".site-header") || el("header", { className: "site-header" });
  if (!header.isConnected) document.body.prepend(header);

  mount(header, el("div", { className: "shell" }, [
    brand(business),
    primaryNav(data),
    el("div", { className: "header-actions" }, [
      el("a", {
        className: "btn-line btn-sm header-cta",
        href: site.bookingHref || "contact.html",
        text: site.bookingLabel || "Book a Shoot",
      }),
      el("button", {
        type: "button",
        className: "nav-icon nav-toggle",
        "data-bs-toggle": "offcanvas",
        "data-bs-target": "#mobileNav",
        "aria-controls": "mobileNav",
        "aria-label": "Open menu",
      }, icon("bi-list")),
    ]),
  ]));

  renderMobileNav(data);
}

function renderMobileNav(data) {
  const { business, site } = data;
  const categories = getCategories(data);

  const links = el("nav", { className: "mobile-nav", "aria-label": "Mobile" });
  data.navigation.forEach((item) => {
    links.append(el("a", { href: item.href, text: item.label, "data-bs-dismiss": isCurrent(item.href) ? "offcanvas" : null }));
  });

  if (categories.length) {
    links.append(el("p", { className: "group-label", text: "Photography" }));
    categories.forEach((category) => {
      links.append(el("a", { className: "is-sub", href: categoryUrl(category) }, [
        el("span", { text: category.name }),
        el("span", { className: "count", text: category.photoCount || "Soon" }),
      ]));
    });
  }

  const panel = el("div", {
    className: "offcanvas offcanvas-end",
    tabindex: "-1",
    id: "mobileNav",
    "aria-labelledby": "mobileNavLabel",
  }, [
    el("div", { className: "offcanvas-header" }, [
      el("span", { className: "brand-name", id: "mobileNavLabel", text: business.name || "Menu" }),
      el("button", { type: "button", className: "nav-icon", "data-bs-dismiss": "offcanvas", "aria-label": "Close menu" }, icon("bi-x-lg")),
    ]),
    el("div", { className: "offcanvas-body" }, [
      links,
      el("div", { className: "offcanvas-footer" }, [
        el("a", {
          className: "btn-solid",
          href: site.bookingHref || "contact.html",
          text: site.bookingLabel || "Book a Shoot",
          style: { width: "100%", marginBottom: "1.25rem" },
        }),
        socialRow(business),
      ]),
    ]),
  ]);

  document.getElementById("mobileNav")?.remove();
  document.body.append(panel);
}

function socialRow(business) {
  const social = Array.isArray(business.social) ? business.social : [];
  if (!social.length) return null;
  return el("div", { className: "social-row" }, social.map((item) => el("a", {
    href: item.url || "#",
    target: "_blank",
    rel: "noopener noreferrer",
    "aria-label": item.label,
  }, icon(item.icon || "bi-link-45deg"))));
}

/* --------------------------------------------------------------- footer --- */

function renderFooter(data) {
  const { business, site } = data;
  const categories = getCategories(data);
  const footer = document.querySelector(".site-footer") || el("footer", { className: "site-footer" });
  if (!footer.isConnected) document.body.append(footer);

  const exploreLinks = data.navigation.filter((item) => item.href);

  mount(footer, [
    el("div", { className: "shell" }, [
      el("div", { className: "footer-top" }, [
        el("div", { className: "footer-brand" }, [
          brand(business, { footer: true }),
          business.tagline ? el("p", { text: business.tagline }) : null,
          business.serviceArea ? el("p", { text: business.serviceArea }) : null,
        ]),
        el("div", { className: "footer-col" }, [
          el("h4", { text: "Explore" }),
          el("ul", {}, exploreLinks.map((item) => el("li", {}, el("a", { href: item.href, text: item.label })))),
        ]),
        el("div", { className: "footer-col" }, [
          el("h4", { text: "Photography" }),
          el("ul", {}, [
            ...categories.slice(0, 7).map((category) => el("li", {}, el("a", { href: categoryUrl(category), text: category.shortName }))),
            el("li", {}, el("a", { href: galleryUrl(), text: "All galleries" })),
          ]),
        ]),
        el("div", { className: "footer-col" }, [
          el("h4", { text: "Follow" }),
          el("ul", {}, (business.social || []).map((item) => el("li", {}, el("a", {
            href: item.url || "#",
            target: "_blank",
            rel: "noopener noreferrer",
            text: item.label,
          })))),
        ]),
      ]),
      el("div", { className: "footer-bottom" }, [
        el("p", { style: { margin: 0 }, text: `© ${new Date().getFullYear()} ${site.copyright || business.name || ""}. All rights reserved.` }),
        socialRow(business),
      ]),
    ]),
  ]);
}

/* ----------------------------------------------------- floating actions --- */

function renderFloatingActions(data) {
  document.querySelector(".floating-actions")?.remove();

  const link = whatsappLink(data.business);
  const toTop = el("button", {
    type: "button",
    className: "to-top is-hidden",
    "aria-label": "Back to top",
    onclick: () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" }),
  }, icon("bi-arrow-up"));

  const wrapper = el("div", { className: "floating-actions" }, [
    link ? el("a", {
      className: "whatsapp-fab",
      href: link,
      target: "_blank",
      rel: "noopener noreferrer",
      "aria-label": "Chat with us on WhatsApp",
    }, icon("bi-whatsapp")) : null,
    toTop,
  ]);

  document.body.append(wrapper);

  onScroll((scrollY) => toTop.classList.toggle("is-hidden", scrollY < 600));
}

/* ---------------------------------------------------------- scroll state -- */

const scrollHandlers = [];
let scrollBound = false;

function onScroll(handler) {
  scrollHandlers.push(handler);
  handler(window.scrollY);

  if (scrollBound) return;
  scrollBound = true;

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      scrollHandlers.forEach((fn) => fn(window.scrollY));
      ticking = false;
    });
  }, { passive: true });
}

function initializeScrollState() {
  onScroll((scrollY) => document.body.classList.toggle("is-scrolled", scrollY > 40));
}

/* ------------------------------------------------------------- reveals ---- */

let revealObserver = null;

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function registerReveals(root = document) {
  const targets = root.querySelectorAll("[data-reveal]:not(.is-revealed)");
  if (!targets.length) return;

  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    targets.forEach((node) => node.classList.add("is-revealed"));
    return;
  }

  if (!revealObserver) {
    /* Only now, with an observer guaranteed, is it safe for the CSS to hide
       anything. */
    document.documentElement.classList.add("reveals-enabled");
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-revealed");
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  }

  targets.forEach((node) => revealObserver.observe(node));
}

/* ------------------------------------------------------------------ seo --- */

function metaTag(selector, attribute, name) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attribute, name);
    document.head.append(tag);
  }
  return tag;
}

export function setPageMeta({ title, description, image, url } = {}) {
  if (title) {
    document.title = title;
    metaTag('meta[property="og:title"]', "property", "og:title").setAttribute("content", title);
    metaTag('meta[name="twitter:title"]', "name", "twitter:title").setAttribute("content", title);
  }
  if (description) {
    metaTag('meta[name="description"]', "name", "description").setAttribute("content", description);
    metaTag('meta[property="og:description"]', "property", "og:description").setAttribute("content", description);
    metaTag('meta[name="twitter:description"]', "name", "twitter:description").setAttribute("content", description);
  }
  if (image) {
    /* Open Graph needs an absolute URL, and the site may live in a repository
       subfolder, so resolve against the document rather than the domain root. */
    const absolute = new URL(image, window.location.href).href;
    metaTag('meta[property="og:image"]', "property", "og:image").setAttribute("content", absolute);
    metaTag('meta[name="twitter:image"]', "name", "twitter:image").setAttribute("content", absolute);
  }

  const canonical = document.head.querySelector('link[rel="canonical"]') || (() => {
    const link = document.createElement("link");
    link.rel = "canonical";
    document.head.append(link);
    return link;
  })();
  canonical.href = url || window.location.href;
  metaTag('meta[property="og:url"]', "property", "og:url").setAttribute("content", canonical.href);
}

/* -------------------------------------------------------- page lifecycle -- */

/*
 * Every page calls this exactly once. It loads the catalogue, paints the shared
 * chrome, hands the data to the page renderer and turns any failure into the
 * message required by rule 33 rather than a blank screen.
 */
export async function startPage({ transparentHeader = false, render } = {}) {
  document.body.classList.toggle("has-transparent-header", Boolean(transparentHeader));
  initializeScrollState();

  try {
    const data = await loadPhotographyData();
    configureMedia(data.site);
    renderHeader(data);
    renderFooter(data);
    renderFloatingActions(data);

    if (typeof render === "function") await render(data);

    registerReveals();
    return data;
  } catch (error) {
    console.error("[photography] catalogue could not be loaded", error);
    renderFatalError();
    return null;
  }
}

function renderFatalError() {
  const main = document.querySelector(".site-main") || document.body;
  document.body.classList.remove("has-transparent-header");
  mount(main, el("div", { className: "shell section", style: { paddingTop: "8rem" } }, [
    errorBlock(() => window.location.reload()),
  ]));

  /* The header still needs to exist so the visitor can navigate away. */
  const header = document.querySelector(".site-header");
  if (header) {
    mount(header, el("div", { className: "shell" }, [
      el("a", { className: "brand", href: "index.html" }, el("span", { className: "brand-name", text: "Photography" })),
    ]));
  }
  document.querySelector(".site-footer")?.remove();
}

