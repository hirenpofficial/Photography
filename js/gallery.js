/*
 * Portfolio page — every photograph in the catalogue, filtered client-side.
 *
 * The filter buttons are generated from the categories in the JSON, so a new
 * category becomes a new filter automatically. Filtering never reloads the
 * page; it only rewrites the query string so the view stays linkable.
 */

import { el, mount, queryParam } from "./core/dom.js";
import { startPage, registerReveals, setPageMeta } from "./core/layout.js";
import { createImage } from "./core/media.js";
import { getCategories, getCategoryBySlug, getPhotos, getAlbums, countLabel } from "./core/data.js";
import { initializeLightbox } from "./core/lightbox.js";
import {
  renderPhotoGrid,
  renderSkeletonGrid,
  renderFilterBar,
  setActiveChip,
  stateBlock,
  emptyCategoryBlock,
  toLightboxItem,
} from "./core/components.js";

const gridHost = document.getElementById("gallery-grid");
mount(gridHost, renderSkeletonGrid(12));

startPage({ transparentHeader: true, render });

function render(data) {
  const categories = getCategories(data);
  const requested = queryParam(["category", "slug"]);
  const initial = getCategoryBySlug(data, requested);
  let activeSlug = initial ? initial.slug : "";

  const lightbox = initializeLightbox();
  const resultLine = document.getElementById("gallery-count");
  const totalPhotos = getPhotos(data).length;

  const filterBar = renderFilterBar(categories, {
    activeSlug,
    totalCount: totalPhotos,
    onSelect: (slug) => {
      if (slug === activeSlug) return;
      activeSlug = slug;
      setActiveChip(filterBar, slug);
      syncUrl(slug);
      paint();
    },
  });
  mount(document.getElementById("gallery-filters"), filterBar);

  renderHero(data, initial);

  function paint() {
    const category = activeSlug ? getCategoryBySlug(data, activeSlug) : null;
    const photos = getPhotos(data, { categorySlug: activeSlug });
    const albums = getAlbums(data, activeSlug);

    if (resultLine) {
      mount(resultLine, [
        el("span", { text: photos.length
          ? `${countLabel(photos.length, "photograph", "photographs")} · ${countLabel(albums.length, "album", "albums")}`
          : "No photographs yet" }),
        el("span", { text: category ? category.name : "All photography" }),
      ]);
    }

    if (!photos.length) {
      mount(gridHost, category ? emptyCategoryBlock(category) : stateBlock({
        title: "The gallery is being prepared",
        text: "Photographs will appear here as soon as the first albums are published.",
      }));
      return;
    }

    const items = photos.map(toLightboxItem);
    mount(gridHost, renderPhotoGrid(photos, (index, trigger) => lightbox.open(items, index, trigger)));
    registerReveals(gridHost);

    setPageMeta({
      title: category
        ? `${category.name} Gallery | ${data.business.name}`
        : `Portfolio | ${data.business.name}`,
      description: category?.description || "Browse the full photography portfolio, album by album.",
      image: category?.coverImage || data.site.shareImage,
    });
  }

  paint();
}

function renderHero(data, category) {
  const hero = document.getElementById("gallery-hero");
  if (!hero) return;

  const image = category?.coverImage || data.home?.hero?.image || data.site?.shareImage;

  mount(hero, [
    el("div", { className: "hero-media" }, [
      createImage({ src: image, alt: "", eager: true, cover: true, sizes: "100vw" }),
    ]),
    el("div", { className: "page-hero-body" }, [
      el("div", { className: "shell" }, [
        el("nav", { className: "breadcrumbs", "aria-label": "Breadcrumb" }, [
          el("a", { href: "index.html", text: "Home" }),
          el("span", { className: "sep", text: "/" }),
          el("span", { "aria-current": "page", text: "Portfolio" }),
        ]),
        el("span", { className: "eyebrow", text: "Portfolio" }),
        el("h1", { className: "display-lg", text: "Every frame we have shared" }),
        el("p", { className: "lede", text: "Filter by the kind of photography you are looking for, then open any frame to view it full screen." }),
      ]),
    ]),
  ]);
}

/* Keeps the address bar in step with the active filter without a page load,
   so a filtered view can be copied, bookmarked and shared. */
function syncUrl(slug) {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set("category", slug);
  else url.searchParams.delete("category");
  window.history.replaceState({}, "", url);
}
