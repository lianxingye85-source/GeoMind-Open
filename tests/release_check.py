"""Audit a release tree or its ZIP without logging file contents. Python 3.12+."""
import argparse
import base64
import collections
import hashlib
import re
import io
import xml.etree.ElementTree as ET
import stat

import zipfile
from pathlib import Path, PurePosixPath


SECRET_PATTERNS = {
    "private-key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----",
    "api-credential": rb"(?<![a-zA-Z0-9])(?:sk-[a-zA-Z0-9_-]{24,}|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{38,}|AKIA[A-Z0-9]{16})(?![a-zA-Z0-9])",
    "credential-url": rb"https?://[a-zA-Z0-9_.-]+:[^/@\s<>\"']{6,}@",
    "mobile-number": rb"(?<![a-zA-Z0-9])1[3-9]\d{9}(?![a-zA-Z0-9])",
    "id-number": rb"(?<![a-zA-Z0-9])\d{6}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:[0-2]\d|3[01])\d{3}[0-9Xx](?![a-zA-Z0-9])",
}
# Do not match random digit runs in opaque encoded images or generated hashes.
B64 = re.compile(rb"data:([\w.+/\\-]+);base64,([A-Za-z0-9+/=]{24,})", re.I)
PRIVATE_DIRS = {"__pycache__", "node_modules", ".venv", "backups", ".pytest_cache", ".git", "uploads", "logs"}
PRIVATE_EXT = {".db", ".sqlite", ".sqlite3", ".log", ".key", ".pem", ".p12", ".pyc", ".zip", ".bak", ".tgz", ".gz", ".pptx", ".docx"}
TEXT_EXT = {".txt", ".js", ".mjs", ".css", ".html", ".json", ".py", ".sh", ".md", ".yml", ".yaml", ".svg", ".csv", ".tsv", ".service", ".conf", ".example"}
LARGE = 192 * (1024**2)
ENCODED = re.compile(rb"(?<![A-Za-z0-9+/])([A-Za-z0-9+/]{240,}={0,2})(?![A-Za-z0-9+/])")
# Published sandbox engine, present twice in the inherited Three.js bundle.
ENGINE_WASM_SHA256 = "67d12d34f82ef700ec3a3795a77590252858c70330908a87ed1e73efc268cb4b"


# PDF.js 5.6.205 bundled OpenType test font and OpenJPEG data tables.
# Bind to both the reviewed resource path and the exact decoded byte digest.
PDFJS_EMBEDDED = {
    "pdf.min.mjs": [
        "1e74837c53b61f435eaea4818e8150ea09675a4d0044eee6abef5069bd8b784e"
    ],
    "openjpeg_nowasm_fallback.js": [
        "b237254ee2fee0881957a6dfe733556d54df2734070e9eb51fbfa28f175a9354",
        "60d3561fded39a3122cfd5ebd7e4022f28cdb86b39448b29337c3c1bc31d6af5",
        "ee7da7d57bd2e055523d23d420a268d9d883005c27baee427057fd5867d2759a",
        "f75e5402351c862126a6d80fc36232b7d1ac9728c4d9b7e1a36245d90a05a8bc"
    ]
}

# Only this reviewed deliverable may contain a PowerPoint archive. The four
# embedded images were matched byte-for-byte to synthetic classroom screenshots.
REVIEWED_DECK = "docs/competition/GeoMind_参赛汇报.pptx"
REVIEWED_DECK_SHA256 = "c83961a7e721847d7b3437751eebef4f1bcf6236dff4f6929ec4eb76d032b39f"

def check_deck(name, blob, issues):
    if hashlib.sha256(blob).hexdigest() != REVIEWED_DECK_SHA256:
        issues.append((name, "unreviewed-presentation"))
        return
    with zipfile.ZipFile(io.BytesIO(blob)) as deck:
        for part in deck.namelist():
            data = deck.read(part)
            if part.startswith("ppt/media/") and data.startswith(b"\x89PNG\r\n\x1a\n"):
                continue
            if part != "_rels/.rels" and PurePosixPath(part).suffix not in {".xml", ".rels"}:
                issues.append((name, "unreviewed-presentation-part"))
                continue
            root = ET.fromstring(data)
            check_text(name, " ".join(root.itertext()).encode(), issues)
            if any(node.get("TargetMode") == "External" for node in root.iter()):
                issues.append((name, "external-presentation-content"))


def scan(entries, require_root=False):
    issues, counts = [], collections.Counter()
    by_suffix = collections.Counter()
    seen = set()
    for name, blob in entries:
        path = PurePosixPath(name)
        counts["files"] += 1
        counts["bytes"] += len(blob)
        if name in seen or path.is_absolute() or ".." in path.parts or "\\" in name:
            issues.append((name, "invalid-or-duplicate-path"))
        seen.add(name)
        if require_root and (not path.parts or path.parts[0] != "GeoMind"):
            issues.append((name, "unexpected-root"))
        ext = path.suffix.lower()
        by_suffix[ext or "(none)"] += 1
        if name.removeprefix("GeoMind/") == REVIEWED_DECK:
            check_deck(name, blob, issues)
            continue
        if (PRIVATE_DIRS.intersection(path.parts) or ext in PRIVATE_EXT or
                path.name.startswith(".env") and path.name != ".env.example" or
                blob.startswith((b"SQLite format 3\0", b"PK\x03\x04", b"\x1f\x8b"))):
            issues.append((name, "private-file-or-unreviewed-container"))
        if ext in TEXT_EXT or path.name in {"LICENSE", "Dockerfile", ".gitignore"}:
            def unpack(match):
                counts["inline_payloads"] += 1
                mime = match.group(1).replace(b"\\", b"").lower()
                try:
                    raw = base64.b64decode(match.group(2), validate=True)
                except ValueError:
                    issues.append((name, "invalid-base64"))
                    return b""
                if mime not in {b"image/jpeg", b"image/png", b"image/webp", b"image/svg+xml"}:
                    issues.append((name, "unreviewed-embedded-document"))
                if mime == b"image/svg+xml":
                    check_text(name, raw, issues)
                return b""
            clean = B64.sub(unpack, blob)
            for match in ENCODED.finditer(clean):
                counts["bare_payloads"] += 1
                try:
                    raw = base64.b64decode(match.group(), validate=True)
                except ValueError:
                    continue
                digest = hashlib.sha256(raw).hexdigest()
                vendor = "/frontend/assets/reading-room/pdfjs/"
                reviewed = (vendor in "/" + name and digest in PDFJS_EMBEDDED.get(path.name, []))
                if digest != ENGINE_WASM_SHA256 and not reviewed:
                    issues.append((name, "unreviewed-bare-base64"))
            check_text(name, clean, issues)
    if not seen:
        issues.append(("(archive)", "empty"))
    for name, reason in sorted(set(issues)):
        print(f"{reason}\t{name}")
    print(f"files={counts['files']} bytes={counts['bytes']} inline_payloads={counts['inline_payloads']} bare_payloads={counts['bare_payloads']} findings={len(set(issues))}")
    print("extensions=" + " ".join(f"{k}:{v}" for k, v in sorted(by_suffix.items())))
    return int(bool(issues))


def check_text(name, blob, issues):
    for label, pattern in SECRET_PATTERNS.items():
        if re.search(pattern, blob):
            issues.append((name, label))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("release", type=Path)
    args = parser.parse_args()
    path = args.release
    if path.is_dir():
        def entries():
            for file in sorted(path.rglob("*")):
                rel = file.relative_to(path)
                if ".git" in rel.parts:
                    continue  # metadata is checked on the final ZIP
                if file.is_symlink():
                    raise ValueError(f"symlink: {rel}")
                if file.is_file():
                    yield rel.as_posix(), file.read_bytes()
        return scan(entries())
    with zipfile.ZipFile(path) as archive:
        bad = archive.testzip()
        if bad:
            raise ValueError(f"CRC mismatch: {bad}")
        def members():
            for info in archive.infolist():
                if info.is_dir():
                    continue
                if stat.S_ISLNK(info.external_attr >> 16) or info.file_size > LARGE:
                    raise ValueError(f"unexpected member: {info.filename}")
                yield info.filename, archive.read(info)
        with path.open("rb") as handle:
            print("sha256=" + hashlib.file_digest(handle, "sha256").hexdigest())
        return scan(members(), require_root=True)


if __name__ == "__main__":
    raise SystemExit(main())
