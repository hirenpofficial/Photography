/*
 * One reusable page for every album.
 *
 *     album.html?id=wedding-rahul-priya
 *
 * Like the category page it is entirely JSON driven: the id is looked up in the
 * catalogue and whatever comes back is rendered.
 */

import { el, icon, mount, queryParam, albumUrl, categoryUrl, galleryUrl } from "./core/dom.js";
import { startPage, registerReveals, setPageMeta } from "./core/layout.js";
import { createImage } from "./core/media.js";
import { getAlbumById, formatDate, countLabel } from "./core/data.js";
import { initializeLightbox } from "./core/lightbox.js";
import {
  sectionHead,
  renderPhotoGrid,
  renderSkeletonGrid,
  renderAlbumCard,
  stateBlock,
  toLightboxItem,
} from "./core/components.js";

const gridHost = document.getElementById("album-grid");
mount(gridHost, renderSkeletonGrid(9));

startPage({ transparentHeader: true, render });

function render(data) {
  const albumId = queryParam(["id", "album"]);
  const album = getAlbumById(data, albumId);

  if (!album) return renderNotFound(data, albumId);

  const { category } = album;
  setPageMeta({
    title: `${album.title} — ${category.name} | ${data.business.name}`,
    description: album.subtitle || `${category.name} by ${data.business.name}${album.location ? ` in ${album.location}` : ""}.`,
    image: album.coverImage,
  });

  renderHero(album, category);
  renderPhotos(album, category);
  renderRelated(data, album, category);
}

/* ------------------------------------------------------------------ hero -- */

function renderHero(album, category) {
  const hero = document.getElementById("album-hero");
  if (!hero) return;

  mount(hero, [
    el("div", { className: "hero-media" }, [
      createImage({ src: album.coverImage, alt: "", eager: true, cover: true, sizes: "100vw" }),
    ]),
    el("div", { className: "page-hero-body" }, [
      el("div", { className: "shell" }, [
        el("nav", { className: "breadcrumbs", "aria-label": "Breadcrumb" }, [
          el("a", { href: "index.html", text: "Home" }),
          el("span", { className: "sep", text: "/" }),
          el("a", { href: galleryUrl(), text: "Portfolio" }),
          el("span", { className: "sep", text: "/" }),
          el("a", { href: categoryUrl(category), text: category.shortName }),
          el("span", { className: "sep", text: "/" }),
          el("span", { "aria-current": "page", text: album.title }),
        ]),
        el("span", { className: "eyebrow", text: category.name }),
        el("h1", { className: "display-lg", text: album.title }),
        album.subtitle ? el("p", { className: "lede", text: album.subtitle }) : null,
        el("div", { className: "page-hero-meta" }, [
          album.date ? el("span", {}, [icon("bi-calendar3"), formatDate(album.date)]) : null,
          album.location ? el("span", {}, [icon("bi-geo-alt"), album.location]) : null,
          el("span", {}, [icon("bi-images"), countLabel(album.images.length, "photograph", "photographs")]),
        ]),
      ]),
    ]),
  ]);
}

/* ---------------------------------------------------------------- photos -- */

function renderPhotos(album, category) {
  if (!gridHost) return;

  if (!album.images.length) {
    mount(gridHost, stateBlock({
      iconName: "bi-hourglass-split",
      title: "This album is still being edited",
      text: "The photographs will appear here shortly.",
      actions: [el("a", { className: "btn-line btn-sm", href: categoryUrl(category), text: `Back to ${category.shortName}` })],
    }));
    return;
  }

  const lightbox = initializeLightbox();
  const photos = album.images.map((image, index) => ({
    ...image,
    index,
    album,
    category,
    caption: image.alt || [album.title, album.location].filter(Boolean).join(" · "),
  }));
  const items = photos.map(toLightboxItem);

  mount(document.getElementById("album-head"), sectionHead({
    eyebrow: "The album",
    title: "Every photograph",
    text: "Select any frame to view it full screen. Use the arrow keys to move through the set.",
    split: true,
    action: shareButton(album),
  }));

  mount(gridHost, renderPhotoGrid(photos, (index, trigger) => lightbox.open(items, index, trigger)));
  registerReveals(gridHost);
}

/* Web Share where the browser offers it, clipboard everywhere else. Both are
   built into the browser — no sharing widget, no third-party script. */
function shareButton(album) {
  const button = el("button", { type: "button", className: "btn-line btn-sm" }, [icon("bi-share"), "Share album"]);

  button.addEventListener("click", async () => {
    const url = new URL(albumUrl(album), window.location.href).href;
    const payload = { title: album.title, text: album.subtitle || album.title, url };

    try {
      if (navigator.share) {
        await navigator.share(payload);
        return;
      }
      await navigator.clipboard.writeText(url);
      const original = button.textContent;
      mount(button, [icon("bi-check2"), "Link copied"]);
      window.setTimeout(() => mount(button, [icon("bi-share"), original.trim() || "Share album"]), 2200);
    } catch (error) {
      /* AbortError just means the visitor closed the share sheet. */
      if (error?.name !== "AbortError") console.warn("[photography] share failed", error);
    }
  });

  return button;
}

/* --------------------------------------------------------------- related -- */

function renderRelated(data, album, category) {
  const host = document.getElementById("album-related");
  if (!host) return;

  const siblings = category.albums.filter((entry) => entry.id !== album.id);
  const position = category.albums.findIndex((entry) => entry.id === album.id);
  const next = category.albums[position + 1] || category.albums[0];

  if (!siblings.length) {
    mount(host, el("div", { className: "shell" }, [
      el("div", { style: { display: "flex", justifyContent: "center" } }, [
        el("a", { className: "btn-line btn-sm", href: categoryUrl(category), text: `More ${category.shortName.toLowerCase()} photography` }),
      ]),
    ]));
    return;
  }

  const grid = el("div", { className: "album-grid" });
  siblings.slice(0, 3).forEach((entry) => grid.append(renderAlbumCard(entry, { category })));

  mount(host, el("div", { className: "shell" }, [
    sectionHead({
      eyebrow: "More from this collection",
      title: `Other ${category.shortName.toLowerCase()} stories`,
      split: true,
      action: next && next.id !== album.id
        ? el("a", { className: "link-arrow", href: albumUrl(next) }, ["Next album", icon("bi-arrow-right")])
        : null,
    }),
    grid,
  ]));
  registerReveals(host);
}

function renderNotFound(data, albumId) {
  document.body.classList.remove("has-transparent-header");
  document.getElementById("album-hero")?.remove();
  document.getElementById("album-related")?.remove();
  setPageMeta({ title: `Album not found | ${data.business.name}` });

  console.warn(`[photography] no album matches "${albumId}"`);

  mount(gridHost, stateBlock({
    iconName: "bi-images",
    title: "We could not find that album",
    text: "The link may be out of date. The full portfolio is the best place to pick up where you left off.",
    actions: [el("a", { className: "btn-solid btn-sm", href: galleryUrl(), text: "View portfolio" })],
  }));
  mount(document.getElementById("album-head"), null);
}
