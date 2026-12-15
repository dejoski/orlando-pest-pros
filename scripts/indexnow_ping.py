#!/usr/bin/env python3
"""Submit sitemap URLs to IndexNow (Bing, Yandex, Seznam, Naver, ...).

Fetches the live sitemap (following a <sitemapindex> into its child
sitemaps), collects every <loc>, and POSTs them to the shared IndexNow
endpoint in batches of <= 10,000 URLs:

    POST https://api.indexnow.org/indexnow
    {"host": ..., "key": ..., "keyLocation": ..., "urlList": [...]}

The key is the 32-hex-char file committed at public/<key>.txt, which
serves at https://orlandopestcontrol.top/<key>.txt. It is auto-discovered
from site/public (override with --key or INDEXNOW_KEY). Before a live ping
the script confirms the key file is actually served with the exact key, so
it never pings against a deploy that doesn't carry the key yet.

Usage:
    python3 tools/indexnow_ping.py --dry-run      # fetch + list, no POST
    python3 tools/indexnow_ping.py                # live ping (post-deploy)
    python3 tools/indexnow_ping.py --changed-within-days 2   # only recently changed URLs
    python3 tools/indexnow_ping.py --sitemap-url https://orlandopestcontrol.top/sitemap-0.xml

Stdlib only, so it runs on any runner without extra installs.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
import json
import os
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public"
DEFAULT_SITE = "https://orlandopestcontrol.top"
DEFAULT_ENDPOINT = "https://api.indexnow.org/indexnow"
MAX_BATCH = 10000
MAX_SITEMAP_DEPTH = 3
KEY_RE = re.compile(r"^[0-9a-f]{32}$")
USER_AGENT = "orlando-pest-indexnow/1.0 (+https://orlandopestcontrol.top/)"
TIMEOUT = 30


def discover_key(public_dir: Path = PUBLIC_DIR) -> str:
    """Return the single <32-hex>.txt key whose file content equals its name."""
    found = []
    for path in sorted(public_dir.glob("*.txt")):
        stem = path.stem
        if KEY_RE.match(stem) and path.read_text(encoding="utf-8").strip() == stem:
            found.append(stem)
    if len(found) != 1:
        raise SystemExit(f"expected exactly one IndexNow key file in {public_dir}, found {len(found)}")
    return found[0]


def http_get(url: str) -> tuple[int, str]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as res:
            return res.status, res.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode("utf-8", errors="replace")


def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def parse_sitemap(xml_text: str) -> tuple[str, list[str]]:
    """Return ("index"|"urlset", [loc, ...]) for a sitemap document."""
    root = ET.fromstring(xml_text.strip().encode("utf-8"))
    kind = "index" if _local(root.tag) == "sitemapindex" else "urlset"
    locs = []
    for el in root.iter():
        if _local(el.tag) == "loc" and el.text and el.text.strip():
            locs.append(el.text.strip())
    return kind, locs


def parse_lastmods(xml_text: str) -> dict[str, str]:
    """Return {loc: YYYY-MM-DD} for <url> entries that carry a <lastmod>."""
    root = ET.fromstring(xml_text.strip().encode("utf-8"))
    out = {}
    for url_el in root.iter():
        if _local(url_el.tag) != "url":
            continue
        loc = lastmod = None
        for child in url_el:
            if _local(child.tag) == "loc" and child.text:
                loc = child.text.strip()
            elif _local(child.tag) == "lastmod" and child.text:
                lastmod = child.text.strip()[:10]
        if loc and lastmod:
            out[loc] = lastmod
    return out


def changed_since(urls: list[str], lastmods: dict[str, str], since: str) -> list[str]:
    """Keep URLs whose sitemap lastmod (YYYY-MM-DD) is on or after `since`.

    URLs without a lastmod are kept: there is no way to tell they are unchanged,
    and dropping them would mean a new undated page is never submitted.
    """
    return [u for u in urls if u not in lastmods or lastmods[u] >= since]


def collect_urls(sitemap_url: str, fetch=None, depth: int = 0, seen: set | None = None,
                 lastmods: dict | None = None) -> list[str]:
    fetch = fetch or http_get
    seen = seen if seen is not None else set()
    if sitemap_url in seen:
        return []
    seen.add(sitemap_url)
    status, body = fetch(sitemap_url)
    if status != 200:
        raise SystemExit(f"sitemap fetch failed: {sitemap_url} -> HTTP {status}")
    kind, locs = parse_sitemap(body)
    if kind == "urlset":
        if lastmods is not None:
            lastmods.update(parse_lastmods(body))
        return locs
    if depth >= MAX_SITEMAP_DEPTH:
        raise SystemExit(f"sitemap index nesting too deep at {sitemap_url}")
    urls: list[str] = []
    for child in locs:
        urls.extend(collect_urls(child, fetch, depth + 1, seen, lastmods))
    return urls


def filter_urls(urls: list[str], host: str) -> list[str]:
    """Dedupe (order-preserving) and keep only URLs on the submitted host."""
    out, seen = [], set()
    for url in urls:
        if urlparse(url).hostname != host or url in seen:
            continue
        seen.add(url)
        out.append(url)
    return out


def batches(items: list[str], size: int) -> list[list[str]]:
    size = max(1, min(size, MAX_BATCH))
    return [items[i:i + size] for i in range(0, len(items), size)]


def build_payload(host: str, key: str, key_location: str, url_list: list[str]) -> dict:
    return {"host": host, "key": key, "keyLocation": key_location, "urlList": url_list}


def post_batch(endpoint: str, payload: dict) -> tuple[int, str]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=data,
        method="POST",
        headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": USER_AGENT},
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as res:
            return res.status, res.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode("utf-8", errors="replace")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--site", default=DEFAULT_SITE, help="site origin (default %(default)s)")
    ap.add_argument("--sitemap-url", default=None, help="sitemap or sitemap index URL (default <site>/sitemap.xml)")
    ap.add_argument("--endpoint", default=DEFAULT_ENDPOINT)
    ap.add_argument("--key", default=os.environ.get("INDEXNOW_KEY") or None)
    ap.add_argument("--batch-size", type=int, default=MAX_BATCH)
    ap.add_argument("--dry-run", action="store_true", help="fetch and list URLs; do not POST")
    ap.add_argument("--skip-key-check", action="store_true", help="don't verify the live key file first")
    ap.add_argument("--changed-within-days", type=int, default=None,
                    help="only submit URLs whose sitemap <lastmod> is within N days (UTC); "
                         "IndexNow asks for changed URLs, not the whole site on every deploy")
    args = ap.parse_args(argv)

    site = args.site.rstrip("/")
    host = urlparse(site).hostname
    key = args.key or discover_key()
    if not KEY_RE.match(key):
        raise SystemExit("IndexNow key must be 32 lowercase hex chars")
    key_location = f"{site}/{key}.txt"
    sitemap_url = args.sitemap_url or f"{site}/sitemap.xml"

    lastmods: dict[str, str] = {}
    urls = filter_urls(collect_urls(sitemap_url, lastmods=lastmods), host)
    if args.changed_within_days is not None:
        since = (datetime.now(timezone.utc).date() - timedelta(days=args.changed_within_days)).isoformat()
        total = len(urls)
        urls = changed_since(urls, lastmods, since)
        print(f"changed since {since}: {len(urls)} of {total} sitemap URLs")
        if not urls:
            print("nothing changed in the window; nothing to submit")
            return 0
    groups = batches(urls, args.batch_size)
    print(f"host={host} key={key} keyLocation={key_location}")
    print(f"sitemap={sitemap_url} urls={len(urls)} batches={len(groups)}")
    if not urls:
        print("no URLs collected; nothing to submit")
        return 1

    if not args.skip_key_check:
        status, body = http_get(key_location)
        key_live = status == 200 and body.strip() == key
        print(f"key file check: HTTP {status} {'ok' if key_live else 'MISSING/MISMATCH'}")
        if not key_live and not args.dry_run:
            print("abort: key file not served with the exact key; deploy first", file=sys.stderr)
            return 2

    if args.dry_run:
        for url in urls[:10]:
            print(f"  {url}")
        if len(urls) > 10:
            print(f"  ... (+{len(urls) - 10} more)")
        print("dry run: no POST sent")
        return 0

    rc = 0
    for i, group in enumerate(groups, 1):
        status, body = post_batch(args.endpoint, build_payload(host, key, key_location, group))
        # 200 = accepted, 202 = accepted / key validation pending.
        ok = status in (200, 202)
        print(f"batch {i}/{len(groups)}: {len(group)} urls -> HTTP {status}{'' if ok else ' ' + body[:300]}")
        if not ok:
            rc = 1
    return rc


if __name__ == "__main__":
    sys.exit(main())
