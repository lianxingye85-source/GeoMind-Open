"""Check the registered release bytes; optional publish-time screen of images and PDFs."""
import argparse
import csv
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "frontend/assets"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inspect", action="store_true", help="also inspect metadata using Pillow and PyMuPDF")
    args = parser.parse_args()
    count = images = documents = 0
    with (ROOT/"docs/audit/material-register.csv").open(encoding="utf-8-sig", newline="") as file:
        rows = csv.reader(file)
        next(rows)
        seen = set()
        for rel, _, _, _, expected in rows:
            media = (ASSETS/rel).resolve()
            if not media.is_relative_to(ASSETS) or media in seen:
                raise ValueError(f"路径无效或重复：{rel}")
            seen.add(media)
            with media.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                    raise ValueError(f"素材摘要不一致：{rel}")
            count += 1
    if args.inspect:
        import fitz
        from PIL import Image
        for path in ASSETS.rglob("*"):
            if path.suffix.lower() in {".gif", ".jpg", ".jpeg", ".png", ".webp"}:
                with Image.open(path) as image:
                    image.load()
                    if image.getexif():
                        raise ValueError(f"需要审核 EXIF：{path.name}")
                images += 1
            if path.suffix == ".pdf":
                with fitz.open(path) as pdf:
                    if pdf.needs_pass or pdf.embfile_count():
                        raise ValueError(f"需要审核加密或附件：{path.name}")
                    subject = "".join((pdf.metadata.get("subject") or "").split())
                    page_text = "".join("".join(page.get_text() for page in pdf).split())
                    if pdf.metadata.get("keywords") or subject not in page_text:
                        raise ValueError(f"需要复核 PDF 属性：{path.name}")
                    if pdf.metadata.get("author") not in (None, "", "GeoMind 竞赛工程"):
                        raise ValueError(f"需要复核 PDF 作者：{path.name}")
                    for page in pdf:
                        if not page.get_text().strip() and not page.get_images():
                            raise ValueError(f"未找到图文内容：{path.name}")
                documents += 1
    print(f"素材登记与摘要通过 {count} 项")
    if args.inspect:
        print(f"位图解码与 EXIF 复核 {images} 项，PDF 结构与指定属性复核 {documents} 项")


if __name__ == "__main__":
    main()
