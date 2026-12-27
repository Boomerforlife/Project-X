"""NTA JEE Main 2022 papers: English item lists whose questions and options are each one embedded picture.

Two printings of the same thing (24-30 June and 25-30 July 2022):

    Q:1                                   Topic:          Mathematics-Section A
    Topic Name:Mathematics-Section A      Item No:        1
    ItemCode:101661                       Question ID:    100101
    Question: <picture>                   Question Type:  MCQ
    A <picture>  ...  D <picture>         Question: <picture>   A: <picture> ... D: <picture>

The item code / question id is what NTA's 2022 answer keys list, so keys match by id. The pictures are taken from the PDF
as stored (not from the rendered page), so nothing a mirror draws over the page can reach them.

A question is accepted only when it has exactly one stem picture and one picture per printed option label; anything else
is kept with a warning (never auto-promoted).
"""

from __future__ import annotations

import io
import re
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from pxw.common.hashing import sha256_hex
from pxw.common.jsonio import atomic_write_bytes
from pxw.extraction.nta_cbt_image import _alt, _for_ocr
from pxw.normalize.normalize import build_normalized_text, content_hash
from pxw.storage import keys

LAYOUT_NAME = "nta_item_image"

ITEM_CODE = re.compile(r"^(?:ItemCode|Question\s*ID)\s*:\s*(\d+)$", re.IGNORECASE)
TOPIC = re.compile(r"^Topic(?:\s*Name)?\s*:\s*(MATHEMATICS|PHYSICS|CHEMISTRY)", re.IGNORECASE)
NUMBER = re.compile(r"^(?:Q|Item\s*No)\s*:\s*(\d+)$", re.IGNORECASE)
OPTION = re.compile(r"^([A-D])\s*:?$")
TEST_DATE = re.compile(r"(?:Test|Exam)\s*Date\s*:?\s*(\d{1,2})[-\s]([A-Za-z]+|\d{2})[-\s](\d{4})", re.IGNORECASE)
SHIFT = re.compile(r"(?:SLOT\s*-?|Exam\s*Shift\s*:)\s*(\d)", re.IGNORECASE)
MONTHS = {"june": 6, "july": 7}


@dataclass
class _Item:
    number: int | None = None
    code: str | None = None
    section: str | None = None
    page: int = 0
    images: list[tuple[int, float, int, tuple[float, float, float, float]]] = field(default_factory=list)  # page, y, xref, bbox
    labels: list[tuple[str, int, float]] = field(default_factory=list)  # label, page, y


def _rows(page: Any) -> list[tuple[float, float, str]]:
    """The page's text as (y centre, x, text) rows: words on one line joined left to right (the July printing is a table
    whose cells, such as "Question" / "ID:" / "100101", are separate and may wrap)."""
    cells = sorted(((w[1] + w[3]) / 2, w[0], w[4]) for w in page.get_text("words"))
    rows: list[list[tuple[float, float, str]]] = []
    for c in cells:
        if rows and c[0] - rows[-1][0][0] <= 3:
            rows[-1].append(c)
        else:
            rows.append([c])
    return [(r[0][0], min(c[1] for c in r), " ".join(c[2] for c in sorted(r, key=lambda c: c[1]))) for r in rows]


def paper_identity(doc: Any) -> dict[str, Any]:
    """Paper name, date and shift as NTA prints them on the first page (never from the file name)."""
    text = re.sub(r"\s+", " ", doc[0].get_text("text").replace("\xa0", " "))[:600]
    name = re.search(r"Paper(?:\s*Name)?\s*:?\s*(B\.\s?\w+[/_.\w ]*?)(?=\s*(?:\(|Test|Set))", text)
    d, s = TEST_DATE.search(text), SHIFT.search(text)
    date = None
    if d:
        month = int(d.group(2)) if d.group(2).isdigit() else MONTHS.get(d.group(2).lower())
        date = f"{d.group(3)}-{month:02d}-{int(d.group(1)):02d}" if month else None
    english = bool(re.search(r"Lang\w*\s*:?\s*English", text))
    return {"paper": name.group(1).strip() if name else None, "date": date, "shift": int(s.group(1)) if s else None,
            "english": english}


def parse_items(doc: Any) -> list[_Item]:
    seen: Counter[int] = Counter()
    infos = []
    for page in doc:
        info = [i for i in page.get_image_info(xrefs=True) if i["xref"]]
        seen.update({i["xref"] for i in info})
        infos.append(info)
    marks = {x for x, c in seen.items() if len(doc) >= 5 and c > 0.6 * len(doc)}  # a mirror's page watermark

    items: list[_Item] = []
    pending = _Item()
    cur: _Item | None = None
    for pno, page in enumerate(doc):
        # Every text row and picture of the page in reading order. A picture counts from its centre: the label beside it is
        # centred on it, and the next item's heading always lies below it.
        events: list[tuple[float, int, Any]] = [(y, 0, (x, t)) for y, x, t in _words_as_labels(page)]
        # A picture running off the foot of the page is printed again, in full, at the top of the next one.
        events += [((i["bbox"][1] + i["bbox"][3]) / 2, 1, i) for i in infos[pno]
                   if i["xref"] not in marks and i["bbox"][3] <= page.rect.height + 2]
        for y, kind, ev in sorted(events, key=lambda e: (e[0], e[1])):
            if kind == 1:
                # Drawn twice in a row (same spot, or again after a page break): one picture, not two.
                if cur is not None and not (cur.images and cur.images[-1][2] == ev["xref"]):
                    cur.images.append((pno, y, ev["xref"], tuple(ev["bbox"])))
                continue
            _x, t = ev
            if m := TOPIC.match(t):
                # The July printing gives the topic first, June the number first: either opens the next item's heading.
                if cur is not None:
                    pending, cur = _Item(), None
                pending.section = m.group(1).upper()
            elif m := NUMBER.match(t):
                if cur is not None:
                    pending, cur = _Item(), None
                pending.number = int(m.group(1))
            elif m := ITEM_CODE.match(t):
                pending.code, pending.page = m.group(1), pno
                cur = pending
                items.append(cur)
            elif (m := OPTION.match(t)) and cur is not None:
                cur.labels.append((m.group(1), pno, y))
    return items


def _words_as_labels(page: Any) -> list[tuple[float, float, str]]:
    """Rows, with the July table's wrapped heading cells ("Question" / "ID:" beside "100101") put back together."""
    rows = _rows(page)
    out: list[tuple[float, float, str]] = []
    for k, (y, x, t) in enumerate(rows):
        # The value cell is centred on the two-line label, so the three rows come out as "Question", "100101", "ID:".
        if re.fullmatch(r"\d+", t) and 0 < k < len(rows) - 1 and rows[k - 1][2] == "Question" and rows[k + 1][2] == "ID:":
            t = f"Question ID: {t}"
        out.append((y, x, t))
    return out


def _png(doc: Any, xref: int) -> bytes:
    """The stored picture, on white, as PNG (greyscale when it has no colour: half the size, same look)."""
    import pymupdf
    from PIL import Image, ImageChops

    raw = doc.extract_image(xref)
    pix = pymupdf.Pixmap(doc, xref)
    if raw.get("smask"):
        pix = pymupdf.Pixmap(pymupdf.Pixmap(pix, 0) if pix.alpha else pix, pymupdf.Pixmap(doc, raw["smask"]))
    if pix.colorspace is None or pix.colorspace.n > 3:
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    im = Image.open(io.BytesIO(pix.tobytes("png")))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        white = Image.new("RGBA", im.size, "white")
        white.alpha_composite(im)
        im = white
    im = im.convert("RGB")
    r, g, b = im.split()
    if max(ImageChops.difference(r, g).getextrema()[1], ImageChops.difference(g, b).getextrema()[1]) <= 24:
        im = im.convert("L")
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def extract_nta_item_image(
    pdf_path: str | Path,
    source_document_id: str,
    crops_dir: Path,
    *,
    ocr: Callable[[bytes], tuple[str, float | None, str | None]] | None = None,
) -> dict[str, Any]:
    """Return {"layout", "questions": [NormalizedQuestion dict], "stats"}; pictures are written to crops_dir."""
    import pymupdf

    crops_dir.mkdir(parents=True, exist_ok=True)
    out: list[dict[str, Any]] = []
    stats: dict[str, Any] = {"questions": 0, "mcq": 0, "numerical": 0, "flagged": 0}
    with pymupdf.open(str(pdf_path)) as doc:
        stats["identity"] = paper_identity(doc)
        for it in parse_items(doc):
            labels = [lb for lb, _p, _y in it.labels]
            numerical = not labels
            warnings: list[str] = []
            if not it.images:
                warnings.append("EMPTY_QUESTION_TEXT")
            if labels and labels != ["A", "B", "C", "D"]:
                warnings.append("OPTION_COUNT_UNUSUAL")
            if labels and len(it.images) != 1 + len(labels):
                warnings.append("EMPTY_OPTION" if len(it.images) <= len(labels) else "FIGURE_NOT_CAPTURED")
            if numerical and len(it.images) > 1:
                warnings.append("FIGURE_NOT_CAPTURED")
            # On one page, an option's picture must sit beside its own label.
            for (_lb, lp, ly), (ip, _iy, _x, bb) in zip(it.labels, it.images[1:], strict=False):
                if lp == ip and not bb[1] - 6 <= ly <= bb[3] + 6:
                    warnings.append("EMPTY_OPTION")
                    break
            if not it.section:
                warnings.append("SUBJECT_UNKNOWN")

            assets: list[dict[str, Any]] = []
            for n, (page_no, _y, xref, bbox) in enumerate(it.images, start=1):
                png = _png(doc, xref)
                key = keys.derived_crop(source_document_id, str(it.number), n)
                atomic_write_bytes(crops_dir / key.rsplit("/", 1)[-1], png)
                w, h = int.from_bytes(png[16:20], "big"), int.from_bytes(png[20:24], "big")
                ref = f"q{it.number}-stem1" if n == 1 else f"q{it.number}-opt{labels[n - 2]}" if n - 2 < len(labels) else f"q{it.number}-extra{n}"
                assets.append({
                    "asset_ref": ref, "kind": "IMAGE", "page": page_no + 1, "bbox": [round(v, 2) for v in bbox],
                    "sha256": sha256_hex(png), "mime_type": "image/png", "width": w, "height": h, "r2_key": key,
                    "_png": png,
                })

            text, conf, engine = "", None, None
            if assets and ocr is not None:
                text, conf, engine = ocr(_for_ocr(assets[0]["_png"]))
            for a in assets:
                a.pop("_png")
            stem = text.strip()
            stem_sha = assets[0]["sha256"] if assets else ""
            content = [{"type": "image", "asset_ref": assets[0]["asset_ref"], "alt": _alt(stem, f"Question {it.number}")}] if assets else []
            options = []
            for k, lb in enumerate(labels):
                a = assets[k + 1] if k + 1 < len(assets) else None
                options.append({
                    "label": lb,
                    "external_option_id": None,  # NTA's 2022 keys name options by letter / position, not by id
                    "content": [{"type": "image", "asset_ref": a["asset_ref"], "alt": f"Option {lb}"}] if a else [],
                })
            opt_texts = [(o["label"], f"image {assets[k + 1]['sha256'][:24]}") for k, o in enumerate(options) if k + 1 < len(assets)]
            normalized = build_normalized_text(stem or f"image {stem_sha}", opt_texts)
            out.append({
                "schema_version": 1,
                "question_number": str(it.number),
                "external_question_id": it.code,
                "section_hint": it.section,
                "question_type_guess": "NUMERICAL" if numerical else "SINGLE_MCQ",
                "content": content,
                "options": options,
                "assets": assets,
                "page_start": it.page + 1,
                "page_end": max([a["page"] for a in assets] or [it.page + 1]),
                "question_text": stem or f"Question {it.number} (image {stem_sha[:12]})",
                "normalized_text": normalized,
                "content_hash": content_hash(normalized + " || " + " ".join(a["sha256"][:16] for a in assets)),
                "extraction": {"method": "OCR", "ocr_engine": engine,
                               "mean_confidence": round(conf, 3) if conf is not None else None, "warnings": sorted(set(warnings))},
            })
            stats["questions"] += 1
            stats["numerical" if numerical else "mcq"] += 1
            stats["flagged"] += bool(warnings)
    return {"layout": LAYOUT_NAME, "questions": out, "stats": stats}
