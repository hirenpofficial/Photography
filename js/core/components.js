/*
 * Reusable renderers.
 *
 * Rule 48: no page builds a card by hand. If a card needs to change it changes
 * once, here, and every page that uses it follows.
 */

import { el, icon, append, categoryUrl, albumUrl } from "./dom.js";
import { createImage } from "./media.js";
import { usePoster } from "./video.js";
import { countLabel, formatDate } from "./data.js";

export function sectionHead({ eyebrow, title, text, action, level = "h2", split = false, className = "" }) {
  const copy = el("div", {}, [
    eyebrow ? el("span", { className: "eyebrow", text: eyebrow }) : null,
    title ? el(level, { className: "display-lg", text: title }) : null,
    text ? el("p", { className: "lede", text }) : null,
  ]);

  return el("div", { className: `section-head${split ? " is-split" : ""} ${className}`.trim(), "data-reveal": true }, [
    copy,
    action || null,
  ]);
}

export function linkArrow(label, href, className = "") {
  return el("a", { className: `link-arrow ${className}`.trim(), href }, [label, icon("bi-arrow-right")]);
}

/* ------------------------------------------------------------ categories -- */

export function renderCategoryCard(category, index = 0) {
  const card = el("a", {
    className: "feature-card",
    href: categoryUrl(category),
    "data-reveal": true,
    style: { "--reveal-delay": `${Math.min(index, 5) * 0.08}s` },
    "aria-label": `${category.name} — view gallery`,
  });

  const frame = el("div", { className: "frame" }, [
    createImage({
      src: category.coverImage,
      alt: `${category.name} cover photograph`,
      orientation: "portrait",
      cover: true,
      sizes: "(min-width: 1200px) 33vw, (min-width: 768px) 50vw, 100vw",
      eager: index === 0,
    }),
  ]);

  append(card, [
    frame,
    el("span", { className: "feature-index", text: String(index + 1).padStart(2, "0") }),
    el("div", { className: "feature-body" }, [
      el("h3", { text: category.shortName }),
      category.tagline ? el("p", { className: "tagline", text: category.tagline }) : null,
      el("span", { className: "link-arrow" }, ["View Gallery", icon("bi-arrow-right")]),
    ]),
  ]);

  return card;
}

export function renderServiceRow(category, index) {
  const row = el("a", {
    className: "service-row",
    href: categoryUrl(category),
    "data-reveal": true,
  }, [
    el("span", { className: "num", text: String(index + 1).padStart(2, "0") }),
    el("h3", { text: category.name }),
    el("span", {
      className: "meta",
      text: category.photoCount ? countLabel(category.photoCount, "photograph", "photographs") : "Coming soon",
    }),
    category.description ? el("p", { className: "service-text", text: category.description }) : null,
  ]);

  return row;
}

/* ---------------------------------------------------------------- albums -- */

/* "8 photos" is a lie once one of them is a film. */
export function mediaCountLabel(items) {
  const films = items.filter((item) => item.type === "video").length;
  const photos = items.length - films;
  const parts = [];
  if (photos) parts.push(countLabel(photos, "photo", "photos"));
  if (films) parts.push(countLabel(films, "film", "films"));
  return parts.join(" · ") || "Coming soon";
}


export function renderAlbumCard(album, options = {}) {
  const category = album.category || options.category;
  const meta = el("div", { className: "album-meta" }, [
    album.date ? el("span", {}, [icon("bi-calendar3"), formatDate(album.date)]) : null,
    album.location ? el("span", {}, [icon("bi-geo-alt"), album.location]) : null,
    options.showCategory && category ? el("span", {}, [icon("bi-collection"), category.shortName]) : null,
  ]);

  return el("a", {
    className: "album-card",
    href: albumUrl(album),
    "data-reveal": true,
    "aria-label": `${album.title} — view album`,
  }, [
    el("div", { className: "frame" }, [
      createImage({
        src: album.coverImage,
        alt: `${album.title} cover photograph`,
        orientation: "landscape",
        cover: true,
        sizes: "(min-width: 1100px) 33vw, (min-width: 640px) 50vw, 100vw",
      }),
      el("span", { className: "album-count", text: mediaCountLabel(album.images) }),
    ]),
    el("div", { className: "album-body" }, [
      el("h3", { text: album.title }),
      album.subtitle ? el("p", { className: "subtitle", text: album.subtitle }) : null,
      meta.children.length ? meta : null,
    ]),
  ]);
}

/* ---------------------------------------------------------------- photos -- */

export function renderPhotoCard(photo, position, total, onOpen) {
  const isVideo = photo.type === "video";
  const poster = createImage({
    src: photo.thumbnail || photo.src,
    alt: photo.alt || photo.album?.title || "",
    orientation: photo.orientation,
    sizes: "(min-width: 1200px) 25vw, (min-width: 768px) 33vw, 50vw",
    eager: position < 4,
  });
  /* A film's poster is fetched from YouTube/Vimeo when the card nears the
     viewport, so nothing about it is stored in the catalogue. */
  if (isVideo && !photo.thumbnail) usePoster(poster, photo);
  const label = photo.alt || photo.album?.title || (isVideo ? "Video" : "Photograph");

  const card = el("button", {
    type: "button",
    className: `photo-card${isVideo ? " is-video" : ""}`,
    "data-reveal": true,
    "aria-label": isVideo
      ? `Play video ${position + 1} of ${total}: ${label}`
      : `Open photograph ${position + 1} of ${total}: ${label}`,
    onclick: (event) => onOpen(position, event.currentTarget),
  }, [
    /* The grid deliberately loads `thumbnail`; the lightbox loads `src`. */
    poster,
    isVideo ? el("span", { className: "play-badge", "aria-hidden": "true" }, icon("bi-play-fill")) : null,
    el("span", { className: "photo-caption" }, [
      photo.category ? el("span", { className: "kicker", text: photo.category.shortName }) : null,
      photo.album ? el("span", { className: "title", text: photo.album.title }) : null,
      el("span", { className: "view" }, [isVideo ? "Play film" : "View",
        icon(isVideo ? "bi-play-circle" : "bi-arrow-up-right")]),
    ]),
  ]);

  return card;
}

export function renderPhotoGrid(photos, onOpen) {
  const grid = el("div", { className: "masonry" });
  photos.forEach((photo, index) => grid.append(renderPhotoCard(photo, index, photos.length, onOpen)));
  return grid;
}

/* --------------------------------------------------------------- filters -- */

export function renderFilterBar(categories, { activeSlug = "", totalCount = 0, onSelect }) {
  const bar = el("div", { className: "filter-bar", role: "group", "aria-label": "Filter photographs by category" });

  const makeChip = (label, slug, count) => {
    const chip = el("button", {
      type: "button",
      className: "filter-chip",
      "aria-pressed": String(slug === activeSlug),
      dataset: { slug },
      onclick: () => onSelect(slug),
    }, [label, count ? el("span", { className: "count", text: count }) : null]);
    return chip;
  };

  bar.append(makeChip("All", "", totalCount));
  categories
    .filter((category) => category.mediaCount > 0)
    .forEach((category) => bar.append(makeChip(category.shortName, category.slug, category.mediaCount)));

  return bar;
}

export function setActiveChip(bar, slug) {
  bar.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.setAttribute("aria-pressed", String((chip.dataset.slug || "") === slug));
  });
}

/* ------------------------------------------------------- states and stubs -- */

export function stateBlock({ iconName = "bi-camera", title, text, actions = [] }) {
  return el("div", { className: "state-block", role: "status" }, [
    icon(iconName),
    el("h3", { text: title }),
    text ? el("p", { text }) : null,
    actions.length ? el("div", { className: "actions" }, actions) : null,
  ]);
}

export function emptyCategoryBlock(category) {
  return stateBlock({
    iconName: "bi-hourglass-split",
    title: "New stories coming soon",
    text: `We are editing our latest ${(category?.shortName || "").toLowerCase()} work right now. Get in touch and we will share it with you first.`,
    actions: [el("a", { className: "btn-line btn-sm", href: "contact.html", text: "Enquire" })],
  });
}

export function errorBlock(retry) {
  return stateBlock({
    iconName: "bi-exclamation-circle",
    title: "Unable to load the photography gallery",
    text: "Please try again later. If you are viewing this locally, make sure the site is being served over http:// rather than opened as a file.",
    actions: retry
      ? [el("button", { type: "button", className: "btn-line btn-sm", text: "Try again", onclick: retry })]
      : [],
  });
}

/* Skeletons stand in for photographs while the JSON and images arrive.
   Heights vary so the placeholder already looks like a masonry grid. */
export function renderSkeletonGrid(count = 8) {
  const grid = el("div", { className: "masonry", "aria-hidden": "true" });
  const heights = [320, 240, 400, 280, 360, 220, 300, 380];
  for (let index = 0; index < count; index += 1) {
    grid.append(el("div", { className: "skeleton skeleton-photo", style: { height: `${heights[index % heights.length]}px` } }));
  }
  return grid;
}

export function renderSkeletonCards(count = 3) {
  const grid = el("div", { className: "album-grid", "aria-hidden": "true" });
  for (let index = 0; index < count; index += 1) {
    grid.append(el("div", {}, [
      el("div", { className: "skeleton", style: { aspectRatio: "3 / 2" } }),
      el("div", { className: "skeleton skeleton-text", style: { width: "60%" } }),
      el("div", { className: "skeleton skeleton-text", style: { width: "40%" } }),
    ]));
  }
  return grid;
}

/* ---------------------------------------------------- shared page blocks -- */

export function renderValueGrid(items) {
  return el("div", { className: "value-grid" }, items.map((item, index) => el("div", {
    className: "value-cell",
    "data-reveal": true,
    style: { "--reveal-delay": `${(index % 3) * 0.08}s` },
  }, [
    el("span", { className: "num", text: String(index + 1).padStart(2, "0") }),
    item.icon ? icon(item.icon) : null,
    el("h3", { text: item.title }),
    item.text ? el("p", { text: item.text }) : null,
  ])));
}

export function renderProcess(steps) {
  return el("div", { className: "process-list" }, steps.map((step, index) => el("article", {
    className: "process-step",
    "data-reveal": true,
  }, [
    el("span", { className: "num", text: String(index + 1).padStart(2, "0") }),
    el("h3", { text: step.title }),
    step.text ? el("p", { text: step.text }) : null,
  ])));
}

export function renderTestimonials(items) {
  const track = el("div", { className: "testimonial-track" }, items.map((item) => el("figure", { className: "testimonial" }, [
    item.rating ? el("div", { className: "stars", "aria-label": `${item.rating} out of 5` }, "★".repeat(Math.max(1, Math.min(5, item.rating)))) : null,
    el("blockquote", { text: `“${item.text}”` }),
    el("figcaption", {}, [
      el("cite", { text: item.name }),
      item.context ? el("span", { className: "context", text: item.context }) : null,
    ]),
  ])));

  return track;
}

export function renderInstagramGrid(instagram) {
  const images = Array.isArray(instagram?.images) ? instagram.images : [];
  if (!images.length) return null;

  return el("div", { className: "insta-grid" }, images.map((item) => el("a", {
    className: "insta-cell",
    href: instagram.url || "#",
    target: "_blank",
    rel: "noopener noreferrer",
    "aria-label": item.alt || "Open our Instagram profile",
  }, [
    createImage({ src: item.src, alt: item.alt || "", orientation: "square", cover: true, sizes: "(min-width: 1200px) 12vw, (min-width: 640px) 25vw, 50vw" }),
  ])));
}

/* Maps a catalogue photo onto the shape the lightbox expects. The grid shows
   `thumbnail`; this is where the full-resolution `src` is handed over. */
export function toLightboxItem(photo) {
  return {
    type: photo.type,
    embedUrl: photo.embedUrl,
    src: photo.src,
    alt: photo.alt,
    title: photo.album ? `${photo.album.title}${photo.category ? ` \u00b7 ${photo.category.shortName}` : ""}` : "",
    caption: photo.caption,
  };
}
