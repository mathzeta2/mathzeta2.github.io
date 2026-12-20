"""Incrementally mirror the public Yanshu catalog; run from the repository root."""
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.request import HTTPRedirectHandler, Request, build_opener

DIRECTORY = Path("yanshu-math-papers/community")
ORIGINS = ("https://yanshu-math-papers.mathzeta2.workers.dev",
           "https://yanshu-papers-upload.pages.dev")
MAX_PDF = 15 * 1024 * 1024
MAX_ARCHIVE = 800 * 1024 * 1024  # Leave room for the rest of this Pages site.
KEYS = ("title", "year", "subject", "school", "courseCode", "kind",
        "createdAt", "sourceName", "id", "size")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(path, limit, decode):
    for origin in ORIGINS:
        try:
            request = Request(origin + "/api/papers" + path, headers={
                "Origin": "https://mathzeta2.github.io", "User-Agent": "YanshuBackup/1.0"})
            with build_opener(NoRedirect()).open(request, timeout=30) as response:
                data = response.read(limit + 1)
                if response.status != 200 or len(data) > limit:
                    raise ValueError("Invalid response")
                return decode(data)
        except (OSError, ValueError, KeyError, TypeError) as error:
            print(f"{origin} {path} failed ({type(error).__name__})", file=sys.stderr)
    raise RuntimeError(f"Both origins failed for {path or 'catalog'}")


def catalog(data):
    papers = json.loads(data)["papers"]
    if not isinstance(papers, list):
        raise ValueError("Missing paper list")
    return papers


def normalize(row):
    item = {key: row[key] for key in KEYS}
    if not re.fullmatch(r"[a-f0-9]{64}", item["id"]):
        raise ValueError("Invalid paper ID")
    if type(item["size"]) is not int or not 0 < item["size"] <= MAX_PDF:
        raise ValueError("Invalid size")
    if type(item["year"]) is not int:
        raise ValueError("Invalid year")
    for key in KEYS:
        if key not in ("size", "year") and not isinstance(item[key], str):
            raise ValueError("Invalid paper metadata")
    item["downloadUrl"] = "/api/papers/" + item["id"]
    return item


def verified(data, item):
    if (len(data) != item["size"] or not data.startswith(b"%PDF-")
            or b"%%EOF" not in data[-2048:]
            or hashlib.sha256(data).hexdigest() != item["id"]):
        raise ValueError("PDF integrity check failed")
    return data


def sync(directory=DIRECTORY):
    index = directory / "index.json"
    existing = catalog(index.read_bytes())
    records = {normalize(item)["id"]: item for item in existing}
    used = sum(path.stat().st_size for path in directory.glob("*.pdf"))
    added = failed = 0
    for row in fetch("", 8 * 1024 * 1024, catalog):
        try:
            item = normalize(row)
            key = item["id"]
            path = directory / (key + ".pdf")
            if path.is_symlink():
                raise ValueError("Unexpected symlink")
            if path.exists():
                if key in records:
                    continue
                verified(path.read_bytes(), item)
            else:
                if used + item["size"] > MAX_ARCHIVE:
                    raise ValueError("Pages backup capacity reached")
                data = fetch("/" + key, item["size"], lambda raw: verified(raw, item))
                temp = path.with_suffix(".part")
                temp.write_bytes(data)
                temp.replace(path)
                used += len(data)
            records[key] = item
            added += 1
        except (KeyError, TypeError, ValueError, RuntimeError) as error:
            print(f"Skipped paper ({type(error).__name__})", file=sys.stderr)
            failed += 1
    papers = sorted(records.values(), key=lambda item: item["createdAt"], reverse=True)
    # Keep the frequently polled index small and deterministic.
    body = json.dumps({"papers": papers}, ensure_ascii=False, separators=(",", ":")) + "\n"
    if body != index.read_text(encoding="utf-8"):
        temp = index.with_suffix(".part")
        temp.write_text(body, encoding="utf-8")
        temp.replace(index)
    print(f"Mirrored {added}, total {len(records)}, skipped {failed}")
    return failed


if __name__ == "__main__":
    sys.exit(int(bool(sync())))
