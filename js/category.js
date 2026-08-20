/*
 * One reusable page for every photography category.
 *
 *     category.html?category=wedding
 *     category.html?slug=maternity      (both parameter names work)
 *
 * There is deliberately no wedding.html, no maternity.html and no switch
 * statement anywhere in this file — the slug is looked up in the JSON and the
 * page renders whatever it finds.
 */

import { el, icon, mount, queryParam, categoryUrl, galleryUrl } from "./core/dom.js";
import { startPage, registerReveals, setPageMeta, whatsappLink } from "./core/layout.js";
import { createImage } from "./core/media.js";
import { getCategories, getCategoryBySlug, getPhotos, countLabel } from "./core/data.js";
import { initializeLightbox } from "./core/lightbox.js";
import {
  sectionHead,
  renderAlbumCard,
  renderCategoryCard,
  renderPhotoGrid,
  renderSkeletonCards,
  stateBlock,
  emptyCategoryBlock,
  toLightboxItem,
} from "./core/components.js";

const albumHost = document.getElementById("category-albums");
mount(albumHost, renderSkeletonCards(3));

startPage({ transparentHeader: true, render });

function render(data) {
  const slug = queryParam(["category", "slug", "id"]);
  const category = getCategoryBySlug(data, slug);

  /* No slug at all: rather than error, show the full category index. This is
     what a visitor gets if they land on category.html directly. */
  if (!slug) return renderIndex(data);
  if (!category) return renderNotFound(data, slug);

  setPageMeta({
    title: `${category.name} | ${data.business.name}`,
    description: category.description || `${category.name} by ${data.business.name}.`,
    image: category.coverImage,
  });

  renderHero(data, category);
  renderAlbums(data, category);
  renderCategoryNav(data, category);
}

/* ------------------------------------------------------------------ hero -- */

function renderHero(data, category) {
  const hero = document.getElementById("category-hero");
  if (!hero) return;

  const albumCount = category.albums.length;

  mount(hero, [
    el("div", { className: "hero-media" }, [
      createImage({ src: category.coverImage, alt: "", eager: true, cover: true, sizes: "100vw" }),
    ]),
    el("div", { className: "page-hero-body" }, [
      el("div", { className: "shell" }, [
        el("nav", { className: "breadcrumbs", "aria-label": "Breadcrumb" }, [
          el("a", { href: "index.html", text: "Home" }),
          el("span", { className: "sep", text: "/" }),
          el("a", { href: galleryUrl(), text: "Portfolio" }),
          el("span", { className: "sep", text: "/" }),
          el("span", { "aria-current": "page", text: category.shortName }),
        ]),
        category.tagline ? el("span", { className: "eyebrow", text: category.tagline }) : null,
        el("h1", { className: "display-lg", text: category.name }),
        category.description ? el("p", { className: "lede", text: category.description }) : null,
        el("div", { className: "page-hero-meta" }, [
          el("span", {}, [icon("bi-collection"), countLabel(albumCount, "album", "albums")]),
          el("span", {}, [icon("bi-images"), countLabel(category.photoCount, "photograph", "photographs")]),
        ]),
      ]),
    ]),
  ]);
}

/* ---------------------------------------------------------------- albums -- */

function renderAlbums(data, category) {
  if (!albumHost) return;

  if (!category.albums.length) {
    /* Rule 34: an empty category is a normal state, not an error. */
    mount(albumHost, emptyCategoryBlock(category));
    mount(document.getElementById("category-albums-head"), sectionHead({
      eyebrow: "Albums",
      title: "Nothing published yet",
    }));
    document.getElementById("category-photos")?.remove();
    return;
  }

  mount(document.getElementById("category-albums-head"), sectionHead({
    eyebrow: "Albums",
    title: "Recent stories",
    text: `Every ${category.shortName.toLowerCase()} shoot we have shared, most recent first.`,
  }));

  const grid = el("div", { className: "album-grid" });
  category.albums.forEach((album) => grid.append(renderAlbumCard(album, { category })));
  mount(albumHost, grid);

  renderAllPhotos(data, category);
  registerReveals(albumHost);
}

/* Below the albums, the whole category as one continuous masonry — useful for
   visitors who would rather browse photographs than folders. */
function renderAllPhotos(data, category) {
  const host = document.getElementById("category-photos-grid");
  if (!host) return;

  const photos = getPhotos(data, { categorySlug: category.slug });
  if (!photos.length) { document.getElementById("category-photos")?.remove(); return; }

  const lightbox = initializeLightbox();
  const items = photos.map(toLightboxItem);

  mount(document.getElementById("category-photos-head"), sectionHead({
    eyebrow: "Every frame",
    title: `${category.shortName} photographs`,
    text: `${countLabel(photos.length, "photograph", "photographs")} from this collection.`,
  }));

  mount(host, renderPhotoGrid(photos, (index, trigger) => lightbox.open(items, index, trigger)));
  registerReveals(host);
}

/* ------------------------------------------------------- category paging -- */

function renderCategoryNav(data, category) {
  const host = document.getElementById("category-nav");
  if (!host) return;

  const categories = getCategories(data);
  const position = categories.findIndex((entry) => entry.slug === category.slug);
  const previous = categories[position - 1];
  const next = categories[position + 1];

  mount(host, el("div", { className: "shell" }, [
    el("div", {
      style: { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem" },
    }, [
      previous
        ? el("a", { className: "link-arrow", href: categoryUrl(previous) }, [icon("bi-arrow-left"), previous.shortName])
        : el("span"),
      el("a", { className: "btn-line btn-sm", href: galleryUrl(), text: "All photography" }),
      next
        ? el("a", { className: "link-arrow", href: categoryUrl(next) }, [next.shortName, icon("bi-arrow-right")])
        : el("span"),
    ]),
  ]));
}

/* ----------------------------------------------------------- fallbacks --- */

function renderIndex(data) {
  const categories = getCategories(data);

  setPageMeta({
    title: `Photography services | ${data.business.name}`,
    description: "Every kind of photography we offer.",
    image: data.site.shareImage,
  });

  mount(document.getElementById("category-hero"), el("div", { className: "page-hero-body" }, [
    el("div", { className: "shell" }, [
      el("span", { className: "eyebrow", text: "Portfolio" }),
      el("h1", { className: "display-lg", text: "Photography categories" }),
      el("p", { className: "lede", text: "Choose a collection to explore." }),
    ]),
  ]));
  document.getElementById("category-hero")?.classList.add("section-dark");

  const grid = el("div", { className: `feature-grid count-${categories.length}` });
  categories.forEach((category, index) => grid.append(renderCategoryCard(category, index)));
  mount(albumHost, grid);
  document.getElementById("category-photos")?.remove();
  registerReveals(albumHost);
}

function renderNotFound(data, slug) {
  setPageMeta({ title: `Category not found | ${data.business.name}` });
  document.body.classList.remove("has-transparent-header");
  document.getElementById("category-hero")?.remove();
  document.getElementById("category-photos")?.remove();
  document.getElementById("category-nav")?.remove();

  console.warn(`[photography] no category matches "${slug}"`);

  mount(albumHost, stateBlock({
    iconName: "bi-signpost-2",
    title: "We could not find that collection",
    text: "It may have been renamed. Browse the full portfolio instead, or send us a message and we will point you in the right direction.",
    actions: [
      el("a", { className: "btn-solid btn-sm", href: galleryUrl(), text: "View portfolio" }),
      whatsappLink(data.business)
        ? el("a", {
            className: "btn-line btn-sm",
            href: whatsappLink(data.business),
            target: "_blank",
            rel: "noopener noreferrer",
          }, [icon("bi-whatsapp"), "Ask us"])
        : null,
    ].filter(Boolean),
  }));
}
