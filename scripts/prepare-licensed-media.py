#!/usr/bin/env python3
"""Prepare individually authorized original media in a separate local directory."""
import argparse
import csv
import hashlib
import io
import os
from pathlib import Path
import sys
import tempfile
import zipfile

REGISTER = Path(__file__).resolve().parents[1] / "docs/audit/material-register.csv"
MEDIA_EXT = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
FILE_LIMIT = 130 * 1024 * 1024
TOTAL_LIMIT = 3 * 1024**3

def approved_paths(path):
    with REGISTER.open(encoding="utf-8-sig", newline="") as f:
        entries = {row[0]: row[3] for row in list(csv.reader(f))[1:]
                   if Path(row[0]).suffix in MEDIA_EXT and row[3] and row[3] != row[4]}
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = csv.DictReader(f)
        if set(rows.fieldnames or []) != {"path", "permission_reference"}:
            raise ValueError("授权表应含 path 和 permission_reference 两列。")
        selected = {}
        for row in rows:
            p = row["path"].strip()
            if p not in entries or not row["permission_reference"].strip():
                raise ValueError("授权表中有未知的相对路径、缺少授权记录或文件类型无效。")
            selected[p] = entries[p]
        if not selected:
            raise ValueError("授权表为空。")
        return selected

def stage(source, approved, out):
    targets = {}
    for path, digest in approved.items():
        targets.setdefault(digest, []).append(path)
    found = set()
    total = 0

    def accept(data):
        digest = hashlib.sha256(data).hexdigest()
        if digest not in targets or digest in found:
            return
        for path in targets[digest]:
            dest = out / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        found.add(digest)

    def read_zip(archive, depth=0):
        nonlocal total
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            suffix = Path(entry.filename).suffix.lower()
            nested = suffix == ".zip" and depth < 2
            if not nested and suffix not in MEDIA_EXT:
                continue
            if entry.file_size > FILE_LIMIT or total + entry.file_size > TOTAL_LIMIT:
                raise ValueError("压缩包超出安全读取上限，请提供已解出的授权目录。")
            if entry.flag_bits & 1 or entry.file_size > max(8 * 1024**2, 160 * entry.compress_size):
                raise ValueError("压缩包有加密条目或异常压缩比。")
            total += entry.file_size
            data = archive.read(entry)
            if nested:
                with zipfile.ZipFile(io.BytesIO(data)) as child:
                    read_zip(child, depth + 1)
            else:
                accept(data)
            if len(found) == len(targets):
                return

    if source.is_dir():
        for p in source.rglob("*"):
            if p.is_symlink() or not p.is_file() or p.suffix.lower() not in MEDIA_EXT:
                continue
            if p.stat().st_size <= FILE_LIMIT:
                accept(p.read_bytes())
            if len(found) == len(targets):
                break
    elif source.is_file() and zipfile.is_zipfile(source):
        with zipfile.ZipFile(source) as archive:
            read_zip(archive)
    else:
        raise ValueError("原件必须是授权素材目录或历史部署包。")
    missing = [p for p, digest in approved.items() if digest not in found]
    if missing:
        raise ValueError("未找到摘要完全匹配的文件：" + "、".join(missing))

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source", required=True, type=Path)
    p.add_argument("--approvals", required=True, type=Path)
    p.add_argument("--out", required=True, type=Path)
    args = p.parse_args()
    out = args.out.expanduser().resolve()
    repo = REGISTER.parents[2].resolve()
    if out == repo or out.is_relative_to(repo) or out.exists():
        p.error("输出须为工程以外、尚不存在的目录。")
    out.parent.mkdir(parents=True, exist_ok=True)
    try:
        with tempfile.TemporaryDirectory(prefix=".geomind-media-", dir=out.parent) as temp:
            private = Path(temp) / "media"
            private.mkdir(mode=0o700)
            allowed = approved_paths(args.approvals)
            stage(args.source.resolve(), allowed, private)
            if out.exists():
                raise ValueError("输出目录已出现，操作已取消。")
            os.rename(private, out)
        print(f"已按授权清单核对并整理 {len(allowed)} 项。")
    except (ValueError, OSError, zipfile.BadZipFile) as error:
        p.exit(1, str(error) + "\n")

if __name__ == "__main__":
    main()
