/*
 * Catalogue access layer.
 *
 * Every page reads the site through this module and nothing else touches the
 * JSON directly. The normalisation step below is the reason a new category can
 * be added with three lines of JSON: the rest of the code only ever sees fully
 * populated objects, so no renderer needs to know which optional fields the
 * author happened to fill in.
 */

const DATA_URL = "./data/photography.json";

/* One fetch per page load, shared by every module that asks. */
let pending = null;

export async function loadPhotographyData() {
  if (!pending) {
    pending = fetch(DATA_URL, { cache: "no-cache" })
      .then((response) => {
        if (!response.ok) throw new Error(`Catalogue request failed (${response.status})`);
        return response.json();
      })
      .then(normalise)
      .catch((error) => {
        pending = null; // let a retry actually retry
        throw error;
      });
  }
  return pending;
}

function normalise(raw) {
  if (!raw || typeof raw !== "object") throw new Error("Catalogue data is not an object");

  const categories = (Array.isArray(raw.categories) ? raw.categories : [])
    .filter((category) => category && (category.id || category.slug))
    .map((category, index) => normaliseCategory(category, index));

  return {
    ...raw,
    business: raw.business || {},
    site: raw.site || {},
    navigation: Array.isArray(raw.navigation) ? raw.navigation : [],
    categories: sortByOrder(categories),
  };
}

function normaliseCategory(category, index) {
  const slug = String(category.slug || category.id).trim();
  const albums = (Array.isArray(category.albums) ? category.albums : [])
    .filter(Boolean)
    .map((album, albumIndex) => normaliseAlbum(album, slug, albumIndex));

  return {
    ...category,
    id: String(category.id || slug),
    slug,
    name: category.name || titleise(slug),
    shortName: category.shortName || stripSuffix(category.name || titleise(slug)),
    description: category.description || "",
    tagline: category.tagline || "",
    coverImage: category.coverImage || albums[0]?.coverImage || albums[0]?.images[0]?.src || "",
    featured: category.featured === true,
    sortOrder: Number.isFinite(category.sortOrder) ? category.sortOrder : null,
    originalIndex: index,
    albums,
    photoCount: albums.reduce(
      (total, album) => total + album.images.filter((item) => item.type !== "video").length, 0),
    videoCount: albums.reduce(
      (total, album) => total + album.images.filter((item) => item.type === "video").length, 0),
    mediaCount: albums.reduce((total, album) => total + album.images.length, 0),
  };
}

function normaliseAlbum(album, categorySlug, index) {
  const images = (Array.isArray(album.images) ? album.images : [])
    .map(normaliseImage)
    .filter((image) => image.src || image.embedUrl);

  return {
    ...album,
    id: String(album.id || `${categorySlug}-${index + 1}`),
    title: album.title || "Untitled story",
    subtitle: album.subtitle || "",
    date: album.date || "",
    location: album.location || "",
    categorySlug,
    coverImage: album.coverImage || images.find((item) => item.src)?.src || images[0]?.thumbnail || "",
    featured: album.featured === true,
    sortOrder: Number.isFinite(album.sortOrder) ? album.sortOrder : null,
    originalIndex: index,
    images,
  };
}

/*
 * Video support.
 *
 * A catalogue entry becomes a video when it carries a YouTube or Vimeo link.
 * Nothing else in the site needs to know: a video flows through the same
 * albums, grids, filters and lightbox as a photograph.
 */
const VIDEO_PATTERNS = [
  { provider: "youtube", pattern: /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i },
  { provider: "vimeo", pattern: /vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d{6,})/i },
];

function parseVideo(url) {
  const value = String(url || "").trim();
  if (!value) return null;
  for (const { provider, pattern } of VIDEO_PATTERNS) {
    const match = value.match(pattern);
    if (match) return { provider, videoId: match[1] };
  }
  return null;
}

function embedUrl({ provider, videoId }) {
  /* youtube-nocookie and Vimeo's dnt=1 keep the viewer out of the ad-tracking
     graph until they actually press play. */
  if (provider === "youtube") {
    return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  }
  return `https://player.vimeo.com/video/${videoId}?autoplay=1&dnt=1`;
}

function normaliseImage(image) {
  /* A bare string is allowed as a shorthand for { src }, and works for a video
     URL too. Non-developers write that far more often than the full object. */
  if (typeof image === "string") image = { src: image };
  if (!image || typeof image !== "object") return { src: "", thumbnail: "", alt: "" };

  const src = String(image.src || "").trim();
  const video = parseVideo(image.video || image.youtube || image.vimeo || src);

  if (video) {
    /* No poster is derived here. Deriving the YouTube URL meant every page view
       fetched an image from Google before the visitor showed any interest in
       the film; js/core/video.js resolves the real poster only once the card
       nears the viewport. An explicit `thumbnail` still wins if one is given. */
    const thumbnail = String(image.thumbnail || "").trim();
    return {
      ...image,
      type: "video",
      provider: video.provider,
      videoId: video.videoId,
      embedUrl: embedUrl(video),
      src: "",
      thumbnail,
      alt: typeof image.alt === "string" ? image.alt : "",
      orientation: ["portrait", "landscape", "square"].includes(image.orientation) ? image.orientation : "landscape",
    };
  }

  return {
    ...image,
    type: "photo",
    src,
    /* Rule 31: the grid loads `thumbnail`, the lightbox loads `src`. A missing
       thumbnail simply means both are the same file. */
    thumbnail: String(image.thumbnail || "").trim() || src,
    alt: typeof image.alt === "string" ? image.alt : "",
    orientation: ["portrait", "landscape", "square"].includes(image.orientation) ? image.orientation : "",
  };
}

/*
 * Sorting rule (spec 35): if nobody has set sortOrder, the JSON order is the
 * intended order and we leave it alone. As soon as one entry declares a
 * sortOrder we sort by it, and anything still missing one falls to the end in
 * its original relative position.
 */
function sortByOrder(items) {
  if (!items.some((item) => item.sortOrder !== null)) return items;
  return [...items].sort((a, b) => {
    const left = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const right = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    return left === right ? a.originalIndex - b.originalIndex : left - right;
  });
}

function stripSuffix(name) {
  return name.replace(/\s+photography$/i, "").trim() || name;
}

function titleise(slug) {
  return String(slug).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ------------------------------------------------------------- selectors -- */

export function getCategories(data) {
  return data?.categories ?? [];
}

export function getFeaturedCategories(data) {
  const featured = getCategories(data).filter((category) => category.featured);
  /* Never render an empty homepage section because nobody ticked "featured". */
  return featured.length ? featured : getCategories(data).slice(0, 4);
}

export function getCategoryBySlug(data, slug) {
  if (!slug) return null;
  const needle = String(slug).trim().toLowerCase();
  return getCategories(data).find(
    (category) => category.slug.toLowerCase() === needle || category.id.toLowerCase() === needle
  ) || null;
}

export function getAlbums(data, categorySlug) {
  const categories = categorySlug ? [getCategoryBySlug(data, categorySlug)].filter(Boolean) : getCategories(data);
  return categories.flatMap((category) =>
    sortByOrder(category.albums).map((album) => ({ ...album, category }))
  );
}

export function getAlbumById(data, albumId) {
  if (!albumId) return null;
  const needle = String(albumId).trim().toLowerCase();
  for (const category of getCategories(data)) {
    const album = category.albums.find((entry) => entry.id.toLowerCase() === needle);
    if (album) return { ...album, category };
  }
  return null;
}

/*
 * Flattens the catalogue into one photo stream for the gallery and the
 * homepage. Each entry carries its album and category so a card can label
 * itself without looking anything back up.
 */
export function getPhotos(data, { categorySlug = "", limit = 0, featuredFirst = false } = {}) {
  const albums = getAlbums(data, categorySlug);
  const ordered = featuredFirst
    ? [...albums].sort((a, b) => Number(b.featured) - Number(a.featured) || compareDates(b.date, a.date))
    : albums;

  const photos = ordered.flatMap((album) =>
    album.images.map((image, index) => ({
      ...image,
      index,
      album,
      category: album.category,
      caption: buildCaption(image, album),
    }))
  );

  return limit > 0 ? photos.slice(0, limit) : photos;
}

function buildCaption(image, album) {
  const parts = [album.title, album.location].filter(Boolean);
  return image.alt || parts.join(" · ");
}

function compareDates(a, b) {
  return String(a || "").localeCompare(String(b || ""));
}

export function formatDate(value, locale = "en-IN") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
}

export function countLabel(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}
