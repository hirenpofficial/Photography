/*
 * A small accessible lightbox — no third-party dependency, no licence to track.
 *
 * Keyboard: Escape closes, arrows page, Home/End jump, Tab is trapped inside
 * the dialog and focus returns to the thumbnail that opened it. Touch: a
 * horizontal swipe pages. The full-resolution `src` is loaded here; the grid
 * behind it only ever loaded `thumbnail`.
 */

import { el, icon } from "./dom.js";
import { preloadImage } from "./media.js";

let instance = null;

export function initializeLightbox() {
  if (instance) return instance;

  const counter = el("span", { className: "lightbox-counter" });
  const title = el("span", { className: "lightbox-title" });
  const closeButton = el("button", { type: "button", className: "lightbox-close", "aria-label": "Close viewer" }, icon("bi-x-lg"));
  const prevButton = el("button", { type: "button", className: "lightbox-nav lightbox-prev", "aria-label": "Previous photograph" }, icon("bi-chevron-left"));
  const nextButton = el("button", { type: "button", className: "lightbox-nav lightbox-next", "aria-label": "Next photograph" }, icon("bi-chevron-right"));
  const spinner = el("div", { className: "lightbox-loading", hidden: true, "aria-hidden": "true" });
  const image = el("img", { alt: "", decoding: "async" });
  const caption = el("p", { className: "lightbox-caption" });

  /* Videos are played in an iframe that is created on open and destroyed on
     close or page. Leaving it in the DOM keeps YouTube playing — and audible —
     behind a closed viewer. */
  const videoWrap = el("div", { className: "lightbox-video", hidden: true });
  const stage = el("div", { className: "lightbox-stage" }, [prevButton, image, videoWrap, spinner, nextButton]);
  const root = el(
    "div",
    { className: "lightbox", role: "dialog", "aria-modal": "true", "aria-label": "Photograph viewer" },
    [el("div", { className: "lightbox-bar" }, [counter, title, closeButton]), stage, caption]
  );

  document.body.append(root);

  let items = [];
  let current = 0;
  let lastFocused = null;

  function clearVideo() {
    videoWrap.hidden = true;
    videoWrap.replaceChildren();
  }

  function show(index) {
    if (!items.length) return;
    current = (index + items.length) % items.length;
    const item = items[current];

    clearVideo();

    if (item.type === "video" && item.embedUrl) {
      image.hidden = true;
      image.removeAttribute("src");
      spinner.hidden = true;
      videoWrap.hidden = false;
      videoWrap.append(el("iframe", {
        src: item.embedUrl,
        title: item.alt || item.title || "Video",
        frameborder: "0",
        allow: "autoplay; fullscreen; picture-in-picture; encrypted-media",
        allowfullscreen: true,
        referrerpolicy: "strict-origin-when-cross-origin",
      }));
    } else {
      image.hidden = false;
      image.classList.remove("is-ready");
      spinner.hidden = false;
      image.src = item.src;
      image.alt = item.alt || item.caption || "";
    }

    counter.textContent = `${current + 1} / ${items.length}`;
    title.textContent = item.title || "";
    caption.textContent = item.caption || "";

    const multiple = items.length > 1;
    prevButton.hidden = !multiple;
    nextButton.hidden = !multiple;

    /* Rule 53: the next frame is already in the browser cache by the time the
       viewer presses the arrow. */
    if (multiple) {
      const next = items[(current + 1) % items.length];
      const prev = items[(current - 1 + items.length) % items.length];
      if (next.type !== "video") preloadImage(next.src);
      if (prev.type !== "video") preloadImage(prev.src);
    }
  }

  image.addEventListener("load", () => {
    spinner.hidden = true;
    image.classList.add("is-ready");
  });

  image.addEventListener("error", () => {
    spinner.hidden = true;
    image.classList.add("is-ready");
    console.warn(`[photography] lightbox image not found: ${image.getAttribute("src")}`);
    caption.textContent = "This photograph could not be loaded.";
  });

  function open(list, index = 0, trigger = null) {
    /* A video carries an embedUrl and no local src, so filtering on src alone
       silently dropped every film from the viewer. */
    items = (Array.isArray(list) ? list : []).filter((item) => item && (item.src || item.embedUrl));
    if (!items.length) return;

    lastFocused = trigger || document.activeElement;
    document.body.classList.add("is-locked");
    root.classList.add("is-open");
    show(index);
    /* The dialog is still visibility:hidden in this frame, and a hidden element
       cannot take focus. Wait for the class to be painted first. */
    window.requestAnimationFrame(() => closeButton.focus({ preventScroll: true }));
  }

  function close() {
    if (!root.classList.contains("is-open")) return;
    root.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    /* Release the file so a long gallery session does not pin every full-size
       photograph in memory, and destroy any iframe so its audio stops. */
    image.removeAttribute("src");
    clearVideo();
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus({ preventScroll: true });
    lastFocused = null;
  }

  closeButton.addEventListener("click", close);
  prevButton.addEventListener("click", () => show(current - 1));
  nextButton.addEventListener("click", () => show(current + 1));

  /* Clicking the backdrop closes; clicking the photograph itself does not. */
  stage.addEventListener("click", (event) => {
    if (event.target === stage) close();
  });

  document.addEventListener("keydown", (event) => {
    if (!root.classList.contains("is-open")) return;

    switch (event.key) {
      case "Escape":
        event.preventDefault();
        close();
        break;
      case "ArrowLeft":
        event.preventDefault();
        show(current - 1);
        break;
      case "ArrowRight":
        event.preventDefault();
        show(current + 1);
        break;
      case "Home":
        event.preventDefault();
        show(0);
        break;
      case "End":
        event.preventDefault();
        show(items.length - 1);
        break;
      case "Tab":
        trapFocus(event);
        break;
      default:
        break;
    }
  });

  function trapFocus(event) {
    const focusable = [prevButton, nextButton, closeButton].filter((node) => !node.hidden);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || !root.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* Swipe. Vertical drags are ignored so the gesture never fights scrolling. */
  let touchStartX = 0;
  let touchStartY = 0;
  stage.addEventListener("touchstart", (event) => {
    touchStartX = event.changedTouches[0].clientX;
    touchStartY = event.changedTouches[0].clientY;
  }, { passive: true });

  stage.addEventListener("touchend", (event) => {
    const deltaX = event.changedTouches[0].clientX - touchStartX;
    const deltaY = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
      show(deltaX < 0 ? current + 1 : current - 1);
    }
  }, { passive: true });

  instance = { open, close };
  return instance;
}
