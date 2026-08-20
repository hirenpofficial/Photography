/*
 * About page. Copy, statistics, values and process all come from the JSON, so
 * the studio can rewrite its own story without touching HTML.
 */

import { el, icon, mount } from "./core/dom.js";
import { startPage, setPageMeta, whatsappLink } from "./core/layout.js";
import { createImage } from "./core/media.js";
import { getCategories } from "./core/data.js";
import { sectionHead, renderValueGrid, renderProcess, renderTestimonials, linkArrow } from "./core/components.js";

startPage({ transparentHeader: true, render });

function render(data) {
  const { about = {}, business = {}, site = {} } = data;

  setPageMeta({
    title: `About | ${business.name}`,
    description: about.story?.[0] || business.tagline,
    image: about.portrait || site.shareImage,
  });

  renderHero(data, about);
  renderStory(data, about);
  renderValues(data.whyChooseUs);
  renderProcessSection(data.process);
  renderTestimonialsSection(data.testimonials);
  renderCta(data);
}

function renderHero(data, about) {
  mount(document.getElementById("about-hero"), [
    el("div", { className: "hero-media" }, [
      createImage({ src: about.portrait || data.home?.hero?.image, alt: "", eager: true, cover: true, sizes: "100vw" }),
    ]),
    el("div", { className: "page-hero-body" }, [
      el("div", { className: "shell" }, [
        el("nav", { className: "breadcrumbs", "aria-label": "Breadcrumb" }, [
          el("a", { href: "index.html", text: "Home" }),
          el("span", { className: "sep", text: "/" }),
          el("span", { "aria-current": "page", text: "About" }),
        ]),
        el("span", { className: "eyebrow", text: about.eyebrow || "About us" }),
        el("h1", { className: "display-lg", text: about.title || "About the studio" }),
      ]),
    ]),
  ]);
}

function renderStory(data, about) {
  const section = document.getElementById("about-story");
  if (!section) return;

  const categories = getCategories(data);
  const specialisms = categories.slice(0, 6).map((category) => category.shortName).join(" · ");

  mount(section, el("div", { className: "shell" }, [
    el("div", { className: "about-grid" }, [
      el("div", { className: "about-portrait", "data-reveal": true }, [
        createImage({
          src: about.portrait,
          alt: about.portraitAlt || "The photographer at work",
          orientation: "portrait",
          cover: true,
          sizes: "(min-width: 992px) 40vw, 100vw",
        }),
      ]),
      el("div", { className: "about-copy", "data-reveal": true, style: { "--reveal-delay": "0.1s" } }, [
        ...(about.story || []).map((paragraph) => el("p", { text: paragraph })),
        about.philosophy
          /* h2, not h3: this is the first subheading under the page h1, and
             skipping a level would break the document outline. */
          ? el("div", { className: "about-quote" }, [
              el("h2", { style: { fontSize: "1.35rem" }, text: about.philosophy.title || "Our philosophy" }),
              el("p", { text: about.philosophy.text }),
            ])
          : null,
        data.business.serviceArea
          ? el("p", { style: { marginTop: "2rem" } }, [
              icon("bi-geo-alt"),
              " ",
              data.business.serviceArea,
            ])
          : null,
        specialisms
          ? el("p", { className: "stat-label", style: { marginTop: "1.5rem" }, text: specialisms })
          : null,
      ]),
    ]),
    Array.isArray(about.experience) && about.experience.length
      ? el("div", { className: "stat-row", style: { marginTop: "clamp(3rem, 6vw, 5rem)" }, "data-reveal": true },
          about.experience.map((item) => el("div", {}, [
            el("span", { className: "stat-value", text: item.value }),
            el("span", { className: "stat-label", text: item.label }),
          ])))
      : null,
  ]));
}

function renderValues(values) {
  const section = document.getElementById("about-values");
  if (!section || !Array.isArray(values?.items) || !values.items.length) { section?.remove(); return; }

  mount(section, el("div", { className: "shell" }, [
    sectionHead({ eyebrow: values.eyebrow, title: values.title }),
    renderValueGrid(values.items),
  ]));
}

function renderProcessSection(process) {
  const section = document.getElementById("about-process");
  if (!section || !Array.isArray(process?.steps) || !process.steps.length) { section?.remove(); return; }

  mount(section, el("div", { className: "shell" }, [
    sectionHead({ eyebrow: process.eyebrow, title: process.title, text: process.text }),
    renderProcess(process.steps),
  ]));
}

function renderTestimonialsSection(testimonials) {
  const section = document.getElementById("about-testimonials");
  const items = testimonials?.items;
  if (!section || !Array.isArray(items) || !items.length) { section?.remove(); return; }

  mount(section, el("div", { className: "shell" }, [
    sectionHead({ eyebrow: testimonials.eyebrow, title: testimonials.title }),
    renderTestimonials(items.slice(0, 3)),
  ]));
}

function renderCta(data) {
  const section = document.getElementById("about-cta");
  if (!section) return;
  const whatsapp = whatsappLink(data.business);

  mount(section, el("div", { className: "shell shell-narrow", style: { textAlign: "center" } }, [
    el("div", { "data-reveal": true }, [
      el("span", { className: "eyebrow", text: "Say hello" }),
      el("h2", { className: "display-lg", text: data.contact?.title || "Let us photograph your story" }),
      el("div", { style: { display: "flex", flexWrap: "wrap", gap: "0.75rem", justifyContent: "center", marginTop: "2.5rem" } }, [
        el("a", { className: "btn-solid", href: "contact.html", text: data.site?.bookingLabel || "Book a Shoot" }),
        whatsapp
          ? el("a", { className: "btn-line", href: whatsapp, target: "_blank", rel: "noopener noreferrer" }, [icon("bi-whatsapp"), "Chat on WhatsApp"])
          : null,
      ]),
      el("div", { style: { marginTop: "2rem" } }, [linkArrow("See the portfolio", "gallery.html")]),
    ]),
  ]));
}
