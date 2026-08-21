/*
 * Poster frames for films, resolved at view time rather than stored.
 *
 * Nothing about a poster is written into photography.json, so a film always
 * shows its current thumbnail — change it on YouTube or Vimeo and the site
 * follows without an edit here.
 *
 *   YouTube  the poster URL is derivable from the video id. We try the 1280x720
 *            frame first and fall back through the smaller sizes, since
 *            maxresdefault does not exist for every upload.
 *   Vimeo    the URL is an opaque CDN hash, so it takes one public oEmbed
 *            lookup. That endpoint sends `access-control-allow-origin: *`,
 *            which is what makes this possible from a static site with no
 *            backend and no API key.
 *
 * Both are resolved lazily, only once a card is near the viewport, and cached
 * for the session so paging around the site does not repeat the work.
 */

const memory = new Map();
const CACHE_PREFIX = "poster:";

function cached(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const stored = window.sessionStorage.getItem(CACHE_PREFIX + key);
    if (stored) {
      memory.set(key, stored);
      return stored;
    }
  } catch (error) {
    /* Private browsing can refuse sessionStorage; the in-memory map still works. */
  }
  return null;
}

function remember(key, url) {
  memory.set(key, url);
  try {
    window.sessionStorage.setItem(CACHE_PREFIX + key, url);
  } catch (error) {
    /* Not worth failing a poster over. */
  }
}

/* Resolves to a usable URL, or "" if the image cannot be loaded. */
function firstLoadable(urls) {
  return urls.reduce(
    (chain, url) => chain.then((found) => found || new Promise((resolve) => {
      const probe = new Image();
      probe.onload = () => resolve(probe.naturalWidth > 120 ? url : "");
      probe.onerror = () => resolve("");
      probe.src = url;
    })),
    Promise.resolve("")
  );
}

function youtubePoster(videoId) {
  /* A missing maxresdefault still returns an image — a 120x90 grey placeholder —
     so firstLoadable checks the decoded width rather than trusting the load. */
  return firstLoadable([
    `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  ]);
}

async function vimeoPoster(videoId) {
  const endpoint = "https://vimeo.com/api/oembed.json?url="
    + encodeURIComponent(`https://vimeo.com/${videoId}`) + "&width=1280";
  const response = await fetch(endpoint, { mode: "cors" });
  if (!response.ok) throw new Error(`Vimeo oEmbed returned ${response.status}`);
  const data = await response.json();
  return data.thumbnail_url || "";
}

export async function resolvePoster(item) {
  if (!item || item.type !== "video" || !item.videoId) return "";

  const key = `${item.provider}:${item.videoId}`;
  const hit = cached(key);
  if (hit !== null) return hit;

  let url = "";
  try {
    url = item.provider === "youtube"
      ? await youtubePoster(item.videoId)
      : await vimeoPoster(item.videoId);
  } catch (error) {
    console.warn(`[photography] could not resolve a poster for ${key}`, error);
    url = "";
  }

  remember(key, url);
  return url;
}

/*
 * Swap the real poster in once the card is close to being seen. Deferring the
 * lookup keeps it off the initial page load, so a gallery of films costs
 * nothing until the visitor scrolls to them.
 */
let observer = null;
const watched = new WeakMap();

export function usePoster(image, item) {
  if (!image || !item || item.type !== "video") return;

  const apply = () => {
    resolvePoster(item).then((url) => {
      if (!url) return;
      image.dataset.posterResolved = "true";
      image.src = url;
    });
  };

  if (!("IntersectionObserver" in window)) {
    apply();
    return;
  }

  /* The element is not in the document yet when the card is built, so measure
     on the next tick. A timer rather than requestAnimationFrame on purpose:
     rAF is paused in a background tab, so a gallery opened in a new tab would
     sit on placeholders until it was focused. */
  window.setTimeout(() => {
    if (!image.isConnected) return;
    const box = image.getBoundingClientRect();
    const reach = window.innerHeight + MARGIN;
    if (box.top < reach && box.bottom > -MARGIN) {
      apply();
      return;
    }
    observeLater(image, apply);
  }, 0);
}

const MARGIN = 400;

function observeLater(image, apply) {
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const run = watched.get(entry.target);
        if (run) run();
      });
    }, { rootMargin: `${MARGIN}px 0px` });
  }
  watched.set(image, apply);
  observer.observe(image);
}
