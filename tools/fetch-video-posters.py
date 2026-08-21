#!/usr/bin/env python3
"""
Download a local poster frame for every YouTube/Vimeo film in the catalogue.

Why bother, when the site can derive a YouTube poster on its own?

  * Privacy - a derived poster is fetched from Google by the visitor's browser
    on every page view, so Google sees the visitor before they press play.
    A local file means no third-party request until they choose to watch.
  * Quality - YouTube's guessable poster is 480x360 with 4:3 letterboxing;
    maxresdefault is 1280x720.
  * Consistency - every other image on the site is a locally optimised WebP.

Vimeo has no guessable poster URL, but its public oEmbed endpoint returns one
without an API key. That lookup belongs here, at build time, rather than in the
visitor's browser.

Usage:
    python tools/fetch-video-posters.py            # fill in missing posters
    python tools/fetch-video-posters.py --force    # re-download everything

Requires Pillow. No API keys, no accounts.
"""

import argparse
import collections
import io
import json
import os
import re
import subprocess
import sys
import urllib.parse

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "photography.json")

POSTER_WIDTH = 640          # 16:9 card poster; photo thumbnails are 500 long-edge
POSTER_QUALITY = 72

YOUTUBE = re.compile(
    r"(?:youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|embed/|shorts/|v/)|youtu\.be/)([A-Za-z0-9_-]{6,})", re.I)
VIMEO = re.compile(r"vimeo\.com/(?:video/|channels/[^/]+/|groups/[^/]+/videos/)?(\d{6,})", re.I)


def curl(url, out_path=None, timeout=40):
    cmd = ["curl", "-sS", "-L", "--compressed", "--max-time", str(timeout)]
    if out_path:
        cmd += ["-o", out_path, "-w", "%{http_code}"]
    proc = subprocess.run(cmd + [url], capture_output=True)
    if out_path:
        return proc.stdout.decode("utf-8", "replace").strip()
    return proc.stdout


def parse_video(url):
    value = str(url or "")
    match = YOUTUBE.search(value)
    if match:
        return "youtube", match.group(1)
    match = VIMEO.search(value)
    if match:
        return "vimeo", match.group(1)
    return None, None


def youtube_poster_urls(video_id):
    """Best first: maxresdefault is 1280x720 but is not present on every video."""
    return ["https://img.youtube.com/vi/%s/%s.jpg" % (video_id, name)
            for name in ("maxresdefault", "sddefault", "hqdefault")]


def vimeo_poster_urls(video_id):
    """One public oEmbed lookup; no API key, no account."""
    query = urllib.parse.urlencode({"url": "https://vimeo.com/%s" % video_id, "width": 1280})
    raw = curl("https://vimeo.com/api/oembed.json?" + query)
    try:
        meta = json.loads(raw.decode("utf-8"))
    except Exception:
        return []
    url = meta.get("thumbnail_url")
    return [url] if url else []


def download_poster(urls, target):
    """Try each candidate until one yields a usable image."""
    tmp = target + ".tmp"
    for url in urls:
        if not url:
            continue
        code = curl(url, out_path=tmp)
        if code != "200" or not os.path.exists(tmp) or os.path.getsize(tmp) < 4000:
            continue
        try:
            with Image.open(tmp) as im:
                im = ImageOps.exif_transpose(im).convert("RGB")
                # YouTube's smaller sizes are 4:3 with black bars baked in; crop
                # back to 16:9 so the card does not show letterboxing.
                if abs(im.width / float(im.height) - 16 / 9.0) > 0.06:
                    im = ImageOps.fit(im, (im.width, int(round(im.width * 9 / 16.0))),
                                      method=Image.LANCZOS, centering=(0.5, 0.5))
                if im.width > POSTER_WIDTH:
                    im = im.resize((POSTER_WIDTH, int(round(POSTER_WIDTH * im.height / im.width))),
                                   Image.LANCZOS)
                os.makedirs(os.path.dirname(target), exist_ok=True)
                im.save(target, "WEBP", quality=POSTER_QUALITY, method=5)
            os.remove(tmp)
            return url, im.size
        except Exception:
            continue
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)
    return None, None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true",
                        help="re-download posters that already exist locally")
    args = parser.parse_args()

    data = json.load(io.open(DATA, encoding="utf-8"), object_pairs_hook=collections.OrderedDict)
    written = skipped = failed = 0

    for category in data.get("categories", []):
        slug = category.get("slug") or category.get("id")
        for album in category.get("albums", []) or []:
            album_dir = album["id"]
            if album_dir.startswith(slug + "-"):
                album_dir = album_dir[len(slug) + 1:]

            for item in album.get("images", []) or []:
                if not isinstance(item, dict):
                    continue
                provider, video_id = parse_video(
                    item.get("video") or item.get("youtube") or item.get("vimeo") or item.get("src"))
                if not provider:
                    continue

                rel = "images/%s/%s/thumbs/poster-%s-%s.webp" % (slug, album_dir, provider, video_id)
                target = os.path.join(ROOT, rel.replace("/", os.sep))

                if os.path.exists(target) and not args.force:
                    item["thumbnail"] = rel
                    skipped += 1
                    continue

                urls = youtube_poster_urls(video_id) if provider == "youtube" else vimeo_poster_urls(video_id)
                source, size = download_poster(urls, target)
                if not source:
                    print("  FAILED  %s %s" % (provider, video_id))
                    failed += 1
                    continue

                item["thumbnail"] = rel
                written += 1
                print("  %-7s %-12s %sx%s  <- %s" % (provider, video_id, size[0], size[1],
                                                     source.split("/")[-1][:44]))

    io.open(DATA, "w", encoding="utf-8").write(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print("posters written: %d, already present: %d, failed: %d" % (written, skipped, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
