/*
 * Image creation with a single, consistent failure path.
 *
 * Rule 32: a missing photograph must never break a page. Every <img> on the
 * site is built here, so one broken path degrades to the studio placeholder and
 * — if even that is missing — to a quiet icon block, with a console warning for
 * whoever is editing the JSON.
 */

import { el, icon } from "./dom.js";

let placeholderImage = "images/site/placeholder.svg";

export function configureMedia(site = {}) {
  if (site.placeholderImage) placeholderImage = site.placeholderImage;
}

/* Intrinsic sizes used purely to reserve layout space before a photograph
   arrives. They come from the optional `orientation` hint in the JSON. */
const RATIOS = {
  portrait: [1000, 1500],
  landscape: [1600, 1067],
  square: [1200, 1200],
};

export function createImage({
  src,
  alt = "",
  className = "",
  orientation = "",
  eager = false,
  sizes = "",
  cover = false,
} = {}) {
  const node = el("img", {
    src: src || placeholderImage,
    alt,
    className,
    loading: eager ? "eager" : "lazy",
    decoding: "async",
    fetchpriority: eager ? "high" : undefined,
    sizes: sizes || undefined,
  });

  /* Width/height attributes stop the masonry columns jumping while photographs
     stream in. They are hints only — the CSS keeps height:auto so the real
     aspect ratio always wins once the file is decoded. */
  const ratio = RATIOS[orientation];
  if (ratio && !cover) {
    node.width = ratio[0];
    node.height = ratio[1];
  }

  node.addEventListener("error", handleImageError);
  return node;
}

function handleImageError(event) {
  const node = event.currentTarget;
  node.removeEventListener("error", handleImageError);

  if (node.dataset.fallbackApplied) {
    /* Even the placeholder is gone. Replace the image with a neutral block so
       the surrounding layout keeps its shape. */
    node.replaceWith(el("div", { className: "image-fallback", "aria-hidden": "true" }, icon("bi-image")));
    return;
  }

  console.warn(`[photography] image not found: ${node.getAttribute("src")}`);
  node.dataset.fallbackApplied = "true";
  node.addEventListener("error", handleImageError);
  node.src = placeholderImage;
}

/* Preloads a file without inserting it, used to make lightbox paging feel
   instant. Failures are deliberately ignored — the lightbox has its own
   error handling when the image is actually shown. */
export function preloadImage(src) {
  if (!src) return;
  const image = new Image();
  image.decoding = "async";
  image.src = src;
}
