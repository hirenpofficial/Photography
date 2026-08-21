# Photography Portfolio — a JSON-driven static website

A production-ready portfolio and catalogue site for a photography studio. It is
plain HTML, CSS and vanilla JavaScript, so it runs on GitHub Pages with no build
step, no backend and no database.

**The whole point of this project:** your entire catalogue lives in one file,
[`data/photography.json`](data/photography.json). Adding a photography category,
an album or a photograph is a JSON edit plus some image files. You never touch
HTML or JavaScript to do it.

---

## Contents

- [Running it locally](#running-it-locally)
- [Project structure](#project-structure)
- [How the data drives the site](#how-the-data-drives-the-site)
- [Adding a new category](#adding-a-new-category)
- [Adding a new album](#adding-a-new-album)
- [Adding photographs](#adding-photographs)
- [Adding a video (YouTube or Vimeo)](#adding-a-video-youtube-or-vimeo)
- [Image guidance](#image-guidance)
- [Changing your business details](#changing-your-business-details)
- [Changing colours and fonts](#changing-colours-and-fonts)
- [The contact form](#the-contact-form)
- [WhatsApp](#whatsapp)
- [Behaviour you can rely on](#behaviour-you-can-rely-on)
- [Deploying to GitHub Pages](#deploying-to-github-pages)
- [Dependencies and licences](#dependencies-and-licences)
- [Security](#security)
- [Replacing the demo photographs](#replacing-the-demo-photographs)

---

## Running it locally

The site fetches `data/photography.json` at runtime. Browsers block `fetch()`
from `file://` URLs, so **opening `index.html` by double-clicking it will show
the "Unable to load the photography gallery" message**. Serve the folder over
HTTP instead — any of these work:

```bash
python -m http.server 8000
```

```bash
npx serve .
```

Or use the **Live Server** extension in VS Code (right-click `index.html` →
*Open with Live Server*).

Then open <http://localhost:8000>.

---

## Project structure

```
/
├── index.html            Homepage
├── gallery.html          Full portfolio with category filters
├── category.html         ONE page for every category   (?category=wedding)
├── album.html            ONE page for every album      (?id=wedding-rahul-priya)
├── about.html            Studio story, values, process
├── contact.html          Contact details and enquiry form
├── 404.html              Self-contained not-found page
│
├── css/
│   └── style.css         All styling, driven by CSS variables
│
├── js/
│   ├── app.js            Homepage controller
│   ├── gallery.js        Portfolio page controller
│   ├── category.js       Category page controller
│   ├── album.js          Album page controller
│   ├── about.js          About page controller
│   ├── contact.js        Contact page + form controller
│   └── core/
│       ├── data.js       Loads and normalises the JSON; all lookups live here
│       ├── dom.js        Small element helpers and URL builders
│       ├── media.js      Image creation with placeholder fallback
│       ├── components.js Reusable cards, grids, filters, empty states
│       ├── layout.js     Header, nav, footer, floating buttons, SEO, reveals
│       └── lightbox.js   Accessible full-screen photo viewer
│
├── data/
│   └── photography.json  ←  the entire catalogue
│
├── images/               Your photographs, one folder per category
│   └── CREDITS.md        Licence and source of every demo photograph
├── assets/               Favicon
├── tools/
│   └── fetch-video-posters.py   Downloads poster frames for YouTube/Vimeo films
├── robots.txt
├── sitemap.xml
└── .nojekyll             Tells GitHub Pages to serve the files as-is
```

There is deliberately **no `wedding.html`, `maternity.html` or `newborn.html`**.
One `category.html` renders them all from the slug in the query string.

---

## How the data drives the site

`data/photography.json` has these top-level keys:

| Key | What it controls |
| --- | --- |
| `business` | Studio name, phone, email, WhatsApp number, location, social links |
| `site` | Placeholder image, share image, booking button, contact form endpoint |
| `navigation` | The header and footer menu items |
| `home` | Hero, intro, and the headings for each homepage section |
| `about` | Story paragraphs, philosophy, portrait, experience figures |
| `whyChooseUs` | The benefits grid |
| `process` | The numbered process steps |
| `testimonials` | Client quotes and ratings |
| `instagram` | Handle, profile link and the grid images |
| `contact` | Contact page headings and the booking note |
| `categories` | **Your photography catalogue** |

A category flows automatically into: the header dropdown, the mobile menu, the
homepage featured grid, the homepage services index, the footer, the gallery
filter buttons, the contact form's "what are we photographing?" dropdown, and
its own category page.

---

## Adding a new category

Add one object to the `categories` array:

```json
{
  "id": "baby-shoot",
  "name": "Baby Photography",
  "slug": "baby-shoot",
  "tagline": "The first year",
  "description": "Milestone baby sessions at three, six and nine months.",
  "coverImage": "images/baby-shoot/cover.webp",
  "featured": true,
  "sortOrder": 11,
  "albums": []
}
```

Then put a cover photograph at `images/baby-shoot/cover.webp`. That is the whole
job — **no HTML or JavaScript changes are required.** Reload and Baby
Photography is in the navigation, the homepage, the footer and at
`category.html?category=baby-shoot`.

| Field | Required | Notes |
| --- | --- | --- |
| `id` | yes | Unique. Used internally. |
| `name` | yes | Full display name, e.g. "Wedding Photography". |
| `slug` | no | URL key. Defaults to `id`. |
| `shortName` | no | Used on cards and chips. Defaults to `name` minus the word "Photography". |
| `tagline` | no | Short line under the name on cards. |
| `description` | no | One or two sentences. Used as the page meta description. |
| `coverImage` | no | Falls back to the first album cover, then the first photograph. |
| `featured` | no | `true` puts it in the homepage featured grid. |
| `sortOrder` | no | See [ordering](#ordering) below. |
| `albums` | no | Missing or `[]` shows a tasteful "New stories coming soon". |

---

## Adding a new album

Albums live inside a category's `albums` array:

```json
{
  "id": "wedding-rahul-priya",
  "title": "Rahul & Priya",
  "subtitle": "A traditional winter wedding at home",
  "date": "2026-02-14",
  "location": "Surat, Gujarat",
  "coverImage": "images/wedding/rahul-priya/cover.webp",
  "featured": true,
  "images": []
}
```

`id` must be unique across the whole file — it is the album's URL:
`album.html?id=wedding-rahul-priya`. Everything except `id` and `title` is
optional; `subtitle`, `date` and `location` simply disappear if you leave them
out.

---

## Adding photographs

Each entry in an album's `images` array:

```json
{
  "src": "images/wedding/rahul-priya/01.webp",
  "thumbnail": "images/wedding/rahul-priya/thumbs/01.webp",
  "alt": "Bride and groom portrait in the courtyard",
  "orientation": "portrait"
}
```

| Field | Required | Notes |
| --- | --- | --- |
| `src` | yes | The full-resolution file. This is what the lightbox opens. |
| `thumbnail` | no | The small file the grid loads. **Falls back to `src` if missing.** |
| `alt` | no | Describe the photograph. Important for accessibility and SEO. |
| `orientation` | no | `portrait`, `landscape` or `square`. Reserves the right amount of space so the grid does not jump while photographs load. |

A plain string also works as shorthand for `{ "src": "..." }`:

```json
"images": ["images/wedding/rahul-priya/01.webp"]
```

**Always provide thumbnails for real galleries.** The grid loading sixty
full-resolution wedding photographs is the single fastest way to make a
photography site feel slow.

---

## Adding a video (YouTube or Vimeo)

A film goes in the same `images` array as the photographs — it is just another
entry in the album. Give it a `video` link instead of a `src`:

```json
{
  "video": "https://www.youtube.com/watch?v=YOUR_ID",
  "alt": "Rahul & Priya — wedding highlight film"
}
```

That is the whole change. The entry appears in the album, in the category page
and in the main gallery, with a play badge over it, and opens full screen in the
same viewer as the photographs.

### Poster frames

Nothing. There is no poster to set and nothing to keep in step: a film's
thumbnail is fetched from YouTube or Vimeo when its card comes into view, so it
is always whatever the current thumbnail is on the service. Change it there and
the site follows with no edit here.

| | How the poster is found | Cost |
| --- | --- | --- |
| YouTube | Derived from the video id. Tries the 1280x720 frame, falls back to smaller sizes for older uploads. | No lookup |
| Vimeo | One public oEmbed call, which returns the poster URL. | One request, cached for the session |

Neither needs an API key or an account, so there is nothing secret to keep out
of the repository. Vimeo's oEmbed endpoint sends `access-control-allow-origin: *`,
which is what allows a static site with no backend to call it from the browser.

Resolution is deferred until a card is within 400px of the viewport, and the
answer is cached in `sessionStorage`, so a gallery of films costs nothing on
first paint and never looks a film up twice in one visit.

If a lookup fails — Vimeo unreachable, a private or deleted video — the card
keeps the studio placeholder and logs a warning. Nothing breaks.

### Pinning a poster instead

Give an entry a `thumbnail` and that wins, with no lookup at all:

```json
{
  "video": "https://vimeo.com/123456789",
  "thumbnail": "images/events/sangeet/thumbs/film.webp",
  "alt": "Sangeet Nights — the full film"
}
```

Worth doing when you want a specific frame rather than the service's choice, or
when you want zero third-party requests. `tools/fetch-video-posters.py` will
download the current posters and write those paths in for you:

```bash
python tools/fetch-video-posters.py
```

The trade-off is the obvious one: a pinned poster is a copy, so it goes stale if
you change the thumbnail on YouTube or Vimeo later. Re-run with `--force` to
refresh.

### What this means for privacy

With posters resolved at view time, a visitor's browser does contact
`i.ytimg.com` or `vimeo.com` for the cards they actually scroll to. Pin the
posters with the tool above if you would rather it contacted nobody.

Either way, **the player itself is only created when someone presses play**, and
it is destroyed again when the viewer is closed or paged — so a film can never
keep playing behind a closed viewer. YouTube is embedded through
`youtube-nocookie.com` and Vimeo with `dnt=1`.

### Counting

Films are counted separately from photographs, so an album reads
"7 photos - 1 film" rather than claiming eight photographs.

### The demo videos

The two videos in the sample data are Blender Foundation open movies
(CC-BY) — a placeholder in exactly the way the demo photographs are. Replace
both with your own films.

---

## Image guidance

| Use | Suggested size | Format |
| --- | --- | --- |
| Hero / cover | 2400 px wide | WebP or AVIF, quality ~75 |
| Full-resolution gallery photo (`src`) | 1600–2000 px on the long edge | WebP, quality ~75 |
| Thumbnail (`thumbnail`) | 600–800 px on the long edge | WebP, quality ~70 |
| Instagram grid | 800 × 800 | WebP |

Everything below the fold already uses `loading="lazy"` and `decoding="async"`,
and each `<img>` is given a `sizes` hint so the browser downloads sensibly. If
you later generate several widths per photograph, add `srcset` in
`js/core/media.js` — it is the single place every image on the site is created.

A quick way to produce both sizes with ImageMagick:

```bash
magick input.jpg -resize 2000x2000 -quality 75 01.webp
magick input.jpg -resize 800x800   -quality 70 thumbs/01.webp
```

### What the demo ships with

The 162 files in `images/` are real photographs, every one of them licensed
**CC0 1.0 (public domain)** — free for commercial use, redistribution and
modification, with no attribution required. They came from StockSnap.io and the
WordPress Photo Directory via [Openverse](https://openverse.org/), and every
file is listed with its photographer and source in
[`images/CREDITS.md`](images/CREDITS.md).

They were prepared exactly the way the site expects yours to be:

| | Long edge | Format | Average |
| --- | --- | --- | --- |
| Full size (`src`) | up to 1400 px | WebP q80 | 32 KB |
| Thumbnail (`thumbnail`) | 500 px | WebP q72 | 13 KB |

The whole gallery of 64 photographs is 0.8 MB of thumbnails rather than the
2.0 MB it would be without them — which is the entire argument for keeping the
`thumbnail` field filled in.

---

## Changing your business details

Everything is in the `business` and `site` objects at the top of
`data/photography.json`:

```json
"business": {
  "name": "Aperture & Light",
  "phone": "+91 99999 99999",
  "email": "hello@apertureandlight.example",
  "whatsapp": "919999999999",
  "location": "Surat, Gujarat, India"
}
```

Also update the static `<title>` and `<meta name="description">` in each `.html`
file. Those are the values search engines and link previews read before
JavaScript runs; the page then refines them per category and album at runtime.

---

## Changing colours and fonts

Every colour is a CSS variable at the top of [`css/style.css`](css/style.css):

```css
:root {
  --background-color: #faf9f7;
  --primary-color: #171717;
  --text-color: #252525;
  --muted-color: #6b6b6b;
  --accent-color: #b08d57;
  --dark-color: #121212;

  --display: "Cormorant Garamond", Georgia, serif;
  --body: "Inter", system-ui, sans-serif;
}
```

Change `--accent-color` alone and the whole site re-tunes. To change fonts,
update the two variables **and** the Google Fonts `<link>` in each HTML file.

---

## The contact form

Static hosting has no server, so the form works two ways:

**1. Default — no backend.** Leave `site.contactFormEndpoint` empty. The form
validates locally and then offers to send the completed message through WhatsApp
or the visitor's email client. Nothing is lost and nothing is exposed.

**2. Optional — a static form service.** Sign up with a service such as
[Formspree](https://formspree.io/) and paste your form URL:

```json
"site": {
  "contactFormEndpoint": "https://formspree.io/f/your-form-id"
}
```

The form then posts JSON to that endpoint and shows a success or error message.
A Formspree form URL is designed to be public; a private API key is not — never
put one in this file.

---

## WhatsApp

Set the number in international format, digits only:

```json
"whatsapp": "919999999999",
"whatsappMessage": "Hello! I would like to know more about your photography packages."
```

This drives the floating WhatsApp button, the contact page, the homepage call to
action and the form hand-off. Links are built as
`https://wa.me/{number}?text={encoded message}` with `encodeURIComponent()`.

---

## Behaviour you can rely on

### Ordering

If **no** category sets `sortOrder`, the order in the JSON file is used exactly
as written. As soon as one category sets it, categories are sorted by
`sortOrder`, and any without one fall to the end keeping their original relative
order. The same rule applies to albums.

### Featured categories

`"featured": true` promotes a category to the homepage grid, whose layout adapts
to the number of featured categories (one wide card, two halves, an asymmetric
five, and so on). If nothing is marked featured, the first four categories are
shown rather than an empty section.

### Empty categories

A category with `"albums": []` renders a "New stories coming soon" panel with an
enquiry button, and is hidden from the gallery filter chips. No errors.

### Videos

A `video` link is recognised for YouTube and Vimeo and rendered as a playable
frame. The player is created on open and destroyed on close, and an unreadable
or unrecognised link simply falls back to being skipped rather than breaking
the album.

### Missing images

A photograph that fails to load is swapped for `site.placeholderImage` and a
warning is logged to the console with the offending path. If the placeholder is
missing too, a neutral block keeps the layout intact. The rest of the gallery
carries on.

### Missing or broken JSON

If `data/photography.json` cannot be fetched or parsed, every page shows
"Unable to load the photography gallery" with a *Try again* button, and the
header still works so visitors can navigate away.

### Unknown category or album

`category.html?category=nonsense` and `album.html?id=nonsense` show a friendly
"we could not find that" panel with a link back to the portfolio, and log a
warning naming the slug you asked for.

### Accessibility

Semantic landmarks, correct heading order, a skip link, visible focus rings,
44 px+ touch targets, `aria-pressed` filter buttons, and a lightbox that traps
focus, closes on <kbd>Esc</kbd>, pages with <kbd>←</kbd>/<kbd>→</kbd>, jumps with
<kbd>Home</kbd>/<kbd>End</kbd> and returns focus to the thumbnail you opened.
Entrance animations are disabled under `prefers-reduced-motion: reduce`, and if
JavaScript never runs the content stays visible rather than blank.

---

## Deploying to GitHub Pages

### Option A — deploy from a branch (simplest)

1. Push this folder to a GitHub repository.
2. **Repository → Settings → Pages**
3. **Source:** *Deploy from a branch*
4. **Branch:** `main`, **Folder:** `/ (root)`
5. Save. Your site appears at
   `https://username.github.io/repository-name/` within a minute or two.

Every path in this project is relative, so it works both at a user site
(`https://username.github.io/`) and inside a repository subfolder
(`https://username.github.io/repository-name/`) with no changes.

Three things do need your address filled in: `robots.txt`, `sitemap.xml` and
`site.baseUrl` in the JSON. Also set `SITE_ROOT` near the bottom of `404.html`
to `"/"` for a user site or `"/repository-name/"` for a project site.

### Option B — GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: .
      - id: deployment
        uses: actions/deploy-pages@v4
```

Then set **Settings → Pages → Source** to *GitHub Actions*. There is nothing to
build, so this just publishes the folder — Option A does the same thing with
less machinery.

---

## Dependencies and licences

Everything is free for commercial use and loaded from a CDN. There is no
package manager and nothing to install.

| Library | Version | Licence | Purpose |
| --- | --- | --- | --- |
| [Bootstrap](https://getbootstrap.com/) | 5.3.3 | MIT | Reset, grid utilities and the mobile offcanvas menu |
| [Bootstrap Icons](https://icons.getbootstrap.com/) | 1.11.3 | MIT | All icons, including the WhatsApp mark |
| [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) | — | SIL Open Font License 1.1 | Display typeface |
| [Inter](https://fonts.google.com/specimen/Inter) | — | SIL Open Font License 1.1 | Body typeface |

The lightbox, masonry grid, filtering, carousel and scroll animations are all
vanilla JavaScript written for this project — no gallery plugin, no jQuery, no
animation library.

---

## Security

Every file in this repository is publicly readable once published. Never put any
of the following in the JSON or the JavaScript:

- API keys or secret tokens
- Passwords or SMTP credentials
- Instagram access tokens

The Instagram section uses images you list in the JSON plus a normal link to
your profile, precisely so no token is ever needed.

---

## Replacing the demo photographs

The demo photographs are CC0, so you *may* legally publish the site as it
stands — GitHub Pages and all. But you should still replace them, for one
obvious reason: **the people in these pictures are not your clients.** A
portfolio is a claim about work you did, and these are strangers' photographs of
strangers' weddings.

To swap in your own work:

1. Drop your files into `images/<category>/<album>/` and
   `images/<category>/<album>/thumbs/`.
2. Update the `src`, `thumbnail` and `alt` values in `data/photography.json`.
3. Rewrite the `alt` text to describe your photographs — the demo alt text is
   generated from the stock libraries' own titles and is fairly generic.
4. Delete `images/CREDITS.md` once no demo photograph remains.

Any format works — the site does not care whether a path ends in `.webp`,
`.jpg` or `.avif`.
