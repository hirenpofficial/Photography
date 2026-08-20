/*
 * Homepage.
 *
 * Nothing here knows the name of a single photography category. Every section
 * below is built from data/photography.json, so adding a category to the JSON
 * adds it to the featured grid, the services index and the navigation at once.
 */

import { el, icon, mount, galleryUrl } from "./core/dom.js";
import { startPage, registerReveals, setPageMeta, whatsappLink, prefersReducedMotion } from "./core/layout.js";
import { createImage } from "./core/media.js";
import { getFeaturedCategories, getCategories, getPhotos } from "./core/data.js";
import { initializeLightbox } from "./core/lightbox.js";
import {
  sectionHead,
  linkArrow,
  renderCategoryCard,
  renderServiceRow,
  renderPhotoGrid,
  renderSkeletonGrid,
  renderProcess,
  renderTestimonials,
  renderInstagramGrid,
  stateBlock,
  toLightboxItem,
} from "./core/components.js";

/* Skeletons go in before the fetch resolves so the page never flashes empty. */
mount(document.getElementById("selected-work-grid"), renderSkeletonGrid(8));

startPage({ transparentHeader: true, render });

function render(data) {
  const { business, site, home = {} } = data;

  setPageMeta({
    title: `${business.name} — ${business.tagline}`,
    description: home.intro?.text || business.tagline,
    image: site.shareImage || home.hero?.image,
  });

  renderHero(home.hero, business);
  renderIntro(home.intro);
  renderFeatured(data, home.featured);
  renderServices(data, home.services);
  renderSelectedWork(data, home.selectedWork);
  renderAboutPreview(data.about);
  renderProcessSection(data.process);
  renderTestimonialsSection(data.testimonials);
  renderInstagram(data.instagram);
  renderContactCta(data);
}

/* ------------------------------------------------------------------ hero -- */

function renderHero(hero = {}, business = {}) {
  const section = document.getElementById("hero");
  if (!section) return;

  const actions = (hero.actions || []).map((action) => el("a", {
    className: action.style === "ghost" ? "btn-ghost" : "btn-solid",
    href: action.href || "#",
    text: action.label,
  }));

  mount(section, [
    el("div", { className: "hero-media" }, [
      createImage({
        src: hero.image,
        alt: `${business.name} photography`,
        eager: true,
        cover: true,
        sizes: "100vw",
      }),
    ]),
    el("div", { className: "hero-body" }, [
      el("div", { className: "shell" }, [
        hero.eyebrow ? el("span", { className: "eyebrow", text: hero.eyebrow }) : null,
        el("h1", { className: "display-xl" }, [
          hero.title || business.tagline,
          hero.titleAccent ? el("em", { text: hero.titleAccent }) : null,
        ]),
        hero.subtitle ? el("p", { className: "hero-subtitle", text: hero.subtitle }) : null,
        actions.length ? el("div", { className: "hero-actions" }, actions) : null,
      ]),
    ]),
    el("span", { className: "hero-scroll", "aria-hidden": "true", text: "Scroll" }),
  ]);
}

/* ----------------------------------------------------------------- intro -- */

function renderIntro(intro) {
  const section = document.getElementById("intro");
  if (!section || !intro) return;

  mount(section, el("div", { className: "shell" }, [
    el("div", { className: "intro-grid" }, [
      el("div", { "data-reveal": true }, [
        intro.eyebrow ? el("span", { className: "eyebrow", text: intro.eyebrow }) : null,
        el("h2", { text: intro.title }),
      ]),
      el("div", { "data-reveal": true, style: { "--reveal-delay": "0.1s" } }, [
        intro.text ? el("p", { className: "lede", style: { marginTop: 0 }, text: intro.text }) : null,
        Array.isArray(intro.stats) && intro.stats.length
          ? el("div", { className: "stat-row", style: { marginTop: "2.5rem" } }, intro.stats.map((stat) => el("div", {}, [
              el("span", { className: "stat-value", text: stat.value }),
              el("span", { className: "stat-label", text: stat.label }),
            ])))
          : null,
      ]),
    ]),
  ]));
}

/* ------------------------------------------------------ featured grid ----- */

function renderFeatured(data, copy = {}) {
  const section = document.getElementById("featured");
  if (!section) return;

  const categories = getFeaturedCategories(data);
  if (!categories.length) { section.remove(); return; }

  /* The layout class adapts to however many categories are flagged featured
     (rule 36) — one wide card, two halves, an asymmetric five, and so on. */
  const grid = el("div", { className: `feature-grid count-${categories.length}` });
  categories.forEach((category, index) => grid.append(renderCategoryCard(category, index)));

  mount(section, el("div", { className: "shell" }, [
    sectionHead({
      eyebrow: copy.eyebrow,
      title: copy.title,
      text: copy.text,
      split: true,
      action: linkArrow("All galleries", galleryUrl()),
    }),
    grid,
  ]));
}

/* --------------------------------------------------------- services index -- */

function renderServices(data, copy = {}) {
  const section = document.getElementById("services");
  if (!section) return;

  const categories = getCategories(data);
  if (!categories.length) { section.remove(); return; }

  /* Desktop-only flourish: the category's cover photograph follows the cursor
     down the index. It is created once and simply moved. */
  const preview = el("div", { className: "service-preview", "aria-hidden": "true" });
  const previewImage = createImage({ src: categories[0].coverImage, alt: "", cover: true });
  preview.append(previewImage);
  document.body.append(preview);

  let pointerBound = false;
  const movePreview = (event) => {
    preview.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%) scale(1)`;
  };

  const onPreview = (category, event) => {
    if (prefersReducedMotion() || window.matchMedia("(hover: none)").matches) return;
    if (!category) {
      preview.classList.remove("is-visible");
      if (pointerBound) { window.removeEventListener("pointermove", movePreview); pointerBound = false; }
      return;
    }
    previewImage.src = category.coverImage;
    preview.classList.add("is-visible");
    if (event) movePreview(event);
    if (!pointerBound) { window.addEventListener("pointermove", movePreview, { passive: true }); pointerBound = true; }
  };

  const index = el("div", { className: "service-index" });
  categories.forEach((category, position) => index.append(renderServiceRow(category, position, onPreview)));

  mount(section, el("div", { className: "shell" }, [
    sectionHead({ eyebrow: copy.eyebrow, title: copy.title, text: copy.text }),
    index,
  ]));
}

/* ---------------------------------------------------------- selected work -- */

function renderSelectedWork(data, copy = {}) {
  const section = document.getElementById("selected-work");
  const container = document.getElementById("selected-work-grid");
  if (!section || !container) return;

  const photos = getPhotos(data, { limit: copy.limit || 12, featuredFirst: true });
  if (!photos.length) {
    mount(container, stateBlock({
      title: "Our portfolio is being prepared",
      text: "New photographs are on their way. Do come back soon.",
    }));
    return;
  }

  const lightbox = initializeLightbox();
  const items = photos.map(toLightboxItem);

  mount(document.getElementById("selected-work-head"), sectionHead({
    eyebrow: copy.eyebrow,
    title: copy.title,
    text: copy.text,
    split: true,
    action: linkArrow("Open full gallery", galleryUrl()),
  }));

  mount(container, renderPhotoGrid(photos, (index, trigger) => lightbox.open(items, index, trigger)));
  registerReveals(section);
}

/* --------------------------------------------------------- about preview -- */

function renderAboutPreview(about) {
  const section = document.getElementById("about");
  if (!section || !about) return;

  mount(section, el("div", { className: "shell" }, [
    el("div", { className: "about-grid" }, [
      el("div", { className: "about-portrait", "data-reveal": true }, [
        createImage({
          src: about.portrait,
          alt: about.portraitAlt || "The photographer",
          orientation: "portrait",
          cover: true,
          sizes: "(min-width: 992px) 40vw, 100vw",
        }),
      ]),
      el("div", { className: "about-copy", "data-reveal": true, style: { "--reveal-delay": "0.1s" } }, [
        about.eyebrow ? el("span", { className: "eyebrow", text: about.eyebrow }) : null,
        el("h2", { className: "display-md", text: about.title }),
        ...(about.story || []).slice(0, 2).map((paragraph) => el("p", { text: paragraph })),
        el("div", { style: { marginTop: "2rem" } }, [linkArrow("Read our story", "about.html")]),
      ]),
    ]),
  ]));
}

/* --------------------------------------------------------------- process -- */

function renderProcessSection(process) {
  const section = document.getElementById("process");
  if (!section || !Array.isArray(process?.steps) || !process.steps.length) { section?.remove(); return; }

  mount(section, el("div", { className: "shell" }, [
    sectionHead({ eyebrow: process.eyebrow, title: process.title, text: process.text }),
    renderProcess(process.steps),
  ]));
}

/* ---------------------------------------------------------- testimonials -- */

function renderTestimonialsSection(testimonials) {
  const section = document.getElementById("testimonials");
  const items = testimonials?.items;
  if (!section || !Array.isArray(items) || !items.length) { section?.remove(); return; }

  const track = renderTestimonials(items);
  const prev = el("button", { type: "button", "aria-label": "Previous testimonial" }, icon("bi-arrow-left"));
  const next = el("button", { type: "button", "aria-label": "Next testimonial" }, icon("bi-arrow-right"));

  const page = (direction) => {
    const step = track.firstElementChild?.getBoundingClientRect().width || 320;
    track.scrollBy({ left: direction * (step + 24), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };
  prev.addEventListener("click", () => page(-1));
  next.addEventListener("click", () => page(1));

  mount(section, el("div", { className: "shell" }, [
    sectionHead({
      eyebrow: testimonials.eyebrow,
      title: testimonials.title,
      split: true,
      action: el("div", { className: "carousel-controls" }, [prev, next]),
    }),
    track,
  ]));
}

/* ------------------------------------------------------------- instagram -- */

function renderInstagram(instagram) {
  const section = document.getElementById("instagram");
  const grid = renderInstagramGrid(instagram);
  if (!section || !grid) { section?.remove(); return; }

  mount(section, [
    el("div", { className: "shell" }, [
      sectionHead({
        eyebrow: instagram.eyebrow,
        title: instagram.handle,
        text: instagram.text,
        split: true,
        action: el("a", {
          className: "btn-line btn-sm",
          href: instagram.url,
          target: "_blank",
          rel: "noopener noreferrer",
        }, [icon("bi-instagram"), "Follow"]),
      }),
    ]),
    grid,
  ]);
}

/* --------------------------------------------------------------- contact -- */

function renderContactCta(data) {
  const section = document.getElementById("contact-cta");
  if (!section) return;
  const { contact = {}, business = {}, site = {} } = data;
  const whatsapp = whatsappLink(business);

  mount(section, el("div", { className: "shell shell-narrow", style: { textAlign: "center" } }, [
    el("div", { "data-reveal": true }, [
      contact.eyebrow ? el("span", { className: "eyebrow", text: contact.eyebrow }) : null,
      el("h2", { className: "display-lg", text: contact.title }),
      contact.text ? el("p", { className: "lede", style: { margin: "1.5rem auto 0" }, text: contact.text }) : null,
      el("div", {
        style: { display: "flex", flexWrap: "wrap", gap: "0.75rem", justifyContent: "center", marginTop: "2.5rem" },
      }, [
        el("a", { className: "btn-solid", href: site.bookingHref || "contact.html", text: site.bookingLabel || "Book a Shoot" }),
        whatsapp ? el("a", {
          className: "btn-line",
          href: whatsapp,
          target: "_blank",
          rel: "noopener noreferrer",
        }, [icon("bi-whatsapp"), "Chat on WhatsApp"]) : null,
      ]),
      contact.note ? el("p", { style: { marginTop: "1.75rem", fontSize: "0.85rem" }, className: "lede", text: contact.note }) : null,
    ]),
  ]));
}
