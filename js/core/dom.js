/*
 * Small DOM helpers. Everything on this site is built with createElement rather
 * than innerHTML, so catalogue text can never be interpreted as markup.
 */

export function el(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  const { className, text, html, dataset, style, ...attributes } = options;

  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (html) node.innerHTML = html; // only ever called with markup we author
  if (dataset) Object.entries(dataset).forEach(([key, value]) => { node.dataset[key] = value; });
  if (style) Object.assign(node.style, style);

  Object.entries(attributes).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      node.setAttribute(key, "");
    } else {
      node.setAttribute(key, String(value));
    }
  });

  append(node, children);
  return node;
}

export function append(parent, children) {
  const list = Array.isArray(children) ? children : [children];
  list.flat().forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    parent.append(child.nodeType ? child : document.createTextNode(String(child)));
  });
  return parent;
}

export function clear(node) {
  if (node) node.replaceChildren();
  return node;
}

export function mount(node, children) {
  if (!node) return null;
  clear(node);
  append(node, children);
  return node;
}

export function icon(name, options = {}) {
  return el("i", { className: `bi ${name}`, "aria-hidden": "true", ...options });
}

/* Query-string reader shared by category.html and album.html. Accepts several
   parameter names so an old bookmark keeps working. */
export function queryParam(names) {
  const params = new URLSearchParams(window.location.search);
  for (const name of [names].flat()) {
    const value = params.get(name);
    if (value) return value.trim();
  }
  return "";
}

export function categoryUrl(category) {
  return `category.html?category=${encodeURIComponent(category.slug)}`;
}

export function albumUrl(album) {
  return `album.html?id=${encodeURIComponent(album.id)}`;
}

export function galleryUrl(category) {
  return category ? `gallery.html?category=${encodeURIComponent(category.slug)}` : "gallery.html";
}

export function currentPage() {
  const file = window.location.pathname.split("/").pop() || "index.html";
  return file === "" ? "index.html" : file;
}
