"""NTA computer-based-test papers that reach us as page *pictures* (CUET UG 2024+, re-hosted by a mirror).

NTA's candidate response sheets print, for every question, a metadata header and the option ids as text, and the
question itself (stem with its four printed options, "1. ... 4. ...") as one embedded image:

    Question Number : 676 Question Id : 226895790048 Question Type : MCQ Option Shuffling : No ...
    [image: stem + options 1-4]
    Options :
    2268953063789. 1
    2268953063790. 2   ...

In these copies even the metadata is drawn as outlines, so there is no text layer. This module

1. removes what the mirror added (its repeated logo/watermark images and name), with `strip_mirror_marks`;
2. OCRs each page with the question images painted out, so only the short printed metadata lines are read;
3. walks lines and images in reading order: a header starts a question, images after it are its stem, "Options :"
   starts its option ids; a COMPREHENSION header starts a passage whose images are shown above each of its
   sub-questions ("Question Numbers : (716 to 720)");
4. keeps one language version per question (papers print each question again in Hindi with the same id): the one whose
   stem OCR reads as English, else the first;
5. crops each kept image at high resolution from the cleaned page. Students see NTA's own picture of the question; OCR
   text is only search/alt text. Options are "(1)".."(4)" as printed, carrying NTA's option ids, which is how the
   official final keys name answers.

The subject is not printed per question: the caller passes the paper's subject code (`section_hint`).
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from pxw.common.hashing import sha256_hex
from pxw.common.jsonio import atomic_write_bytes
from pxw.extraction.nta_cbt_image import _alt, _crop, _english_score, _for_ocr, _png_size, _union, strip_mirror_marks
from pxw.normalize.text import build_normalized_text, content_hash
from pxw.storage import keys

LAYOUT_NAME = "nta_cbt_scan"
OCR_DPI = 110  # metadata is 9-10pt Times: legible at this size, and OCR stays ~4 s a page on CPU
OCR_WIDTH = 0.65  # the metadata we need (number, id, type, options) lies in the left 65% of a page
ROW_SLACK = 4.0  # pt: OCR boxes whose centres are this close vertically are one printed line

# Patterns run on a line with all whitespace removed (OCR spacing is unreliable); ":" may be read as ";" or dropped.
HEAD = re.compile(r"QuestionNumber[:;.]?(\d{1,4})QuestionId[:;.]?(\d{9,15})(?:QuestionType[:;.]?([A-Za-z]+))?")
PASSAGE_HEAD = re.compile(r"^QuestionId[:;.]?(\d{9,15})QuestionType[:;.]?COMPREHENSION", re.IGNORECASE)
PASSAGE_RANGE = re.compile(r"QuestionNumbers[:;.]?\(?(\d{1,4})to(\d{1,4})\)?", re.IGNORECASE)
SUB_QUESTIONS = re.compile(r"^Subquestions[:;.]?$", re.IGNORECASE)
OPTIONS = re.compile(r"^Options[:;.]?$", re.IGNORECASE)
OPTION_ID = re.compile(r"^(\d{9,15})[.,:]?([1-4])?$")
MANDATORY = re.compile(r"^QuestionMandatory", re.IGNORECASE)  # the second header line, printed under every question's
HEADER_DPI = 220  # a garbled header line is read again from the page at this resolution

OcrPage = Callable[[bytes], list[tuple[str, tuple[float, float, float, float]]]]
OcrText = Callable[[bytes], tuple[str, float | None, str | None]]
Rect = tuple[float, float, float, float]


@dataclass
class _Block:
    """One printed version of a question or passage: its images, in order, as (page, rect)."""

    qid: str
    number: int | None
    header_page: int
    rects: list[tuple[int, Rect]] = field(default_factory=list)
    option_ids: list[str] = field(default_factory=list)
    options_line: bool = False  # an "Options :" line was printed (2024's re-test prints none: options by position)
    passage: str | None = None  # passage qid this sub-question belongs to
    ocr: str | None = None
    engine: str | None = None


@dataclass
class _Passage:
    versions: list[_Block] = field(default_factory=list)
    first: int | None = None
    last: int | None = None


def looks_like(pdf_path: str | Path) -> bool:
    """A picture-only paper: (almost) no text layer, many embedded images. Detection only; the layout is chosen by the
    manifest, never guessed for publication."""
    import pymupdf

    with pymupdf.open(str(pdf_path)) as d:
        pages = list(d)[:6]
        text = sum(len(p.get_text("text").strip()) for p in pages)
        images = sum(len(p.get_images()) for p in pages)
    return text < 200 * len(pages) and images >= len(pages)


def _page_lines(
    page: Any, rects: list[Rect], ocr_page: OcrPage, width: float = OCR_WIDTH
) -> list[tuple[float, float, str]]:
    """OCR the left `width` of the page with its content images painted white; returns printed lines as (y0, y1, text) in
    page points."""
    import io

    import numpy as np
    from PIL import Image

    scale = OCR_DPI / 72
    pix = page.get_pixmap(dpi=OCR_DPI)
    a = np.array(Image.frombytes("RGB", (pix.width, pix.height), pix.samples))
    for x0, y0, x1, y1 in rects:
        a[max(0, int(y0 * scale) - 2): int(y1 * scale) + 2, max(0, int(x0 * scale) - 2): int(x1 * scale) + 2] = 255
    a = a[:, : int(a.shape[1] * width)]  # every line we read starts in the left part of the page
    buf = io.BytesIO()
    Image.fromarray(a).save(buf, format="PNG")
    boxes = sorted(
        ((b[1] / scale, b[3] / scale, b[0] / scale, t) for t, b in ocr_page(buf.getvalue()) if t.strip()),
        key=lambda r: ((r[0] + r[1]) / 2, r[2]),
    )
    rows: list[list[tuple[float, float, float, str]]] = []
    for box in boxes:
        cy = (box[0] + box[1]) / 2
        if rows and abs(cy - (rows[-1][0][0] + rows[-1][0][1]) / 2) <= ROW_SLACK:
            rows[-1].append(box)
        else:
            rows.append([box])
    out = []
    for row in rows:
        row.sort(key=lambda r: r[2])
        out.append((min(r[0] for r in row), max(r[1] for r in row), " ".join(r[3] for r in row)))
    return out


def _reread_line(page: Any, top: float, bottom: float, ocr_page: OcrPage) -> str:
    """OCR one strip of the page (page points, left OCR_WIDTH of it) at HEADER_DPI; its text in reading order."""
    import pymupdf

    clip = pymupdf.Rect(0, max(0.0, top), page.rect.width * OCR_WIDTH, bottom)
    pix = page.get_pixmap(dpi=HEADER_DPI, clip=clip)
    return " ".join(t for _x, t in sorted((b[0], t) for t, b in ocr_page(pix.tobytes("png")) if t.strip()))


def _recover_headers(
    page: Any, lines: list[tuple[float, float, str]], ocr_page: OcrPage, stats: dict[str, int]
) -> list[tuple[float, float, str]]:
    """At OCR_DPI the engine now and then reads a whole header line as noise ("un d n : s : a g on"), while the
    "Question Mandatory" line printed right under it reads fine. Without its header a question is lost and its images
    join the question before it. So where a Mandatory line does not follow a readable header, the strip above it is read
    again at HEADER_DPI; a header found there replaces whatever was read in that strip."""
    out = list(lines)
    i = 0
    while i < len(out):
        y0, y1, t = out[i]
        if MANDATORY.match(re.sub(r"\s+", "", t)) and not (i and HEAD.search(re.sub(r"\s+", "", out[i - 1][2]))):
            stats["headers_reread"] += 1
            top = y0 - max(12.0, 1.4 * (y1 - y0))
            text = _reread_line(page, top, y0 - 0.5, ocr_page)
            if HEAD.search(re.sub(r"\s+", "", text)):
                stats["headers_recovered"] += 1
                keep = [ln for ln in out[:i] if not top <= (ln[0] + ln[1]) / 2 < y0]
                out = [*keep, (top, y0 - 0.5, text), *out[i:]]
                i = len(keep) + 1
        i += 1
    return out


def _content_rects(page: Any, skip_xrefs: frozenset[int]) -> list[Rect]:
    out = []
    for info in page.get_image_info(xrefs=True):
        if info.get("xref") in skip_xrefs:
            continue
        x0, y0, x1, y1 = info["bbox"]
        if (x1 - x0) > 8 and (y1 - y0) > 8:
            out.append((x0, y0, x1, y1))
    return out


def _repair_option_ids(ids: list[str]) -> list[str]:
    """NTA option ids of one question are consecutive. If OCR misread one digit of one id, the other three fix it."""
    if len(ids) != 4 or not all(i.isdigit() for i in ids):
        return ids
    for anchor in range(4):
        base = int(ids[anchor]) - anchor
        expect = [str(base + k) for k in range(4)]
        if sum(a == b for a, b in zip(ids, expect, strict=True)) >= 3 and all(len(e) == len(ids[anchor]) for e in expect):
            return expect
    return ids


def parse_scan(doc: Any, skip_xrefs: frozenset[int], ocr_page: OcrPage) -> tuple[list[list[_Block]], dict[str, _Passage], dict[str, int]]:
    """Walk the pages once. Returns question versions grouped by question id (in paper order), passages, stats."""
    groups: dict[str, list[_Block]] = {}
    order: list[str] = []
    passages: dict[str, _Passage] = {}
    stats = {"pages_read": 0, "stray_images": 0, "option_lines_unmatched": 0, "headers_reread": 0, "headers_recovered": 0}
    cur: _Block | None = None
    cur_passage: _Block | None = None
    open_passage: str | None = None  # passage whose sub-questions are being read
    mode = "none"  # stem | options | passage | none

    for pno, page in enumerate(doc):
        rects = _content_rects(page, skip_xrefs)
        lines = _recover_headers(page, _page_lines(page, rects, ocr_page), ocr_page, stats)
        stats["pages_read"] += 1
        events: list[tuple[float, int, Any]] = [(y0, 0, (y0, y1, t)) for y0, y1, t in lines]
        events += [(r[1], 1, r) for r in rects]
        events.sort(key=lambda e: (e[0], e[1]))
        for _y, kind, ev in events:
            if kind == 1:
                if mode == "stem" and cur is not None:
                    cur.rects.append((pno, ev))
                elif mode == "passage" and cur_passage is not None:
                    cur_passage.rects.append((pno, ev))
                else:
                    stats["stray_images"] += 1
                continue
            t = re.sub(r"\s+", "", ev[2])
            m = HEAD.search(t)
            if m:
                number, qid = int(m.group(1)), m.group(2)
                cur = _Block(qid, number, pno)
                p = passages.get(open_passage) if open_passage else None
                if p and p.first is not None and p.last is not None and p.first <= number <= p.last:
                    cur.passage = open_passage
                elif p and p.first is not None and number > (p.last or 0):
                    open_passage = None
                if qid not in groups:
                    groups[qid] = []
                    order.append(qid)
                groups[qid].append(cur)
                cur_passage = None
                mode = "stem"
                continue
            m = PASSAGE_HEAD.search(t)
            if m:
                qid = m.group(1)
                cur_passage = _Block(qid, None, pno)
                passages.setdefault(qid, _Passage()).versions.append(cur_passage)
                open_passage = qid
                cur = None
                mode = "passage"
                continue
            m = PASSAGE_RANGE.search(t)
            if m and open_passage:
                p = passages[open_passage]
                p.first, p.last = int(m.group(1)), int(m.group(2))
                continue
            if SUB_QUESTIONS.match(t):
                mode = "none"
                continue
            if OPTIONS.match(t) and cur is not None:
                cur.options_line = True
                mode = "options"
                continue
            m = OPTION_ID.match(t)
            if m and mode == "options" and cur is not None:
                cur.option_ids.append(m.group(1))
                if len(cur.option_ids) == 4:
                    cur.option_ids = _repair_option_ids(cur.option_ids)
                    mode = "none"
                continue
            if m and mode != "options":
                stats["option_lines_unmatched"] += 1
            # anything else is metadata (section ids, shuffling flags ...): never question content
    return [groups[q] for q in order], passages, stats


def _ocr_block(doc: Any, b: _Block, ocr: OcrText | None) -> str:
    if ocr is None:
        return ""
    if b.ocr is None:
        text = []
        for pno, r in b.rects:
            t, _conf, engine = ocr(_for_ocr(_crop(doc[pno], r)))
            text.append(t)
            b.engine = b.engine or engine
        b.ocr = " ".join(t for t in text if t).strip()
    return b.ocr


def _pick(doc: Any, versions: list[_Block], ocr: OcrText | None) -> tuple[_Block, bool]:
    """(kept version, language confirmed). One version: kept as is. Several: the one that reads most like English."""
    usable = [v for v in versions if v.rects] or versions
    if len(usable) == 1:
        return usable[0], True
    if ocr is None:
        return usable[0], False
    scored = [(_english_score(_ocr_block(doc, v, ocr)), -i, v) for i, v in enumerate(usable)]
    best = max(scored, key=lambda s: (s[0], s[1]))
    return best[2], best[0] > 0


def extract_nta_cbt_scan(
    pdf_path: str | Path,
    source_document_id: str,
    crops_dir: Path,
    *,
    ocr_page: OcrPage,
    ocr: OcrText | None = None,
    section_hint: str | None = None,
) -> dict[str, Any]:
    """Return {"layout", "questions": [NormalizedQuestion dict], "stats"}; crops are written to crops_dir."""
    import pymupdf

    crops_dir.mkdir(parents=True, exist_ok=True)
    out: list[dict[str, Any]] = []
    stats: dict[str, Any] = {"questions": 0, "passages": 0, "with_passage": 0, "other_language_blocks_dropped": 0,
                             "without_image": 0, "option_count_unusual": 0}
    with pymupdf.open(str(pdf_path)) as doc:
        marks = strip_mirror_marks(doc)
        skip = frozenset(marks.pop("xrefs"))
        stats.update(marks)
        groups, passages, walk = parse_scan(doc, skip, ocr_page)
        stats.update(walk)
        stats["passages"] = len(passages)
        chosen_passage = {pid: _pick(doc, p.versions, ocr)[0] for pid, p in passages.items()}

        for versions in groups:
            q, confirmed = _pick(doc, versions, ocr)
            stats["other_language_blocks_dropped"] += len(versions) - 1
            number = q.number if q.number is not None else 0
            assets: list[dict[str, Any]] = []
            content: list[dict[str, Any]] = []
            n = 0

            def add(pno: int, rect: Rect, ref: str, alt: str, q: _Block = q, assets: list[dict[str, Any]] = assets,
                    content: list[dict[str, Any]] = content) -> None:
                nonlocal n
                n += 1
                png = _crop(doc[pno], rect)
                key = keys.derived_crop(source_document_id, q.qid, n)
                atomic_write_bytes(crops_dir / key.rsplit("/", 1)[-1], png)
                w, h = _png_size(png)
                assets.append({"asset_ref": ref, "kind": "IMAGE", "page": pno + 1, "bbox": [round(v, 2) for v in rect],
                               "sha256": sha256_hex(png), "mime_type": "image/png", "width": w, "height": h, "r2_key": key})
                content.append({"type": "image", "asset_ref": ref, "alt": alt})

            passage = chosen_passage.get(q.passage) if q.passage else None
            if passage is not None and passage.rects:
                stats["with_passage"] += 1
                ptext = _ocr_block(doc, passage, ocr)
                for k, (pno, r) in enumerate(_by_page(passage.rects), start=1):
                    add(pno, r, f"q{number}-passage{k}", _alt(ptext, "Passage"))
            stem_text = _ocr_block(doc, q, ocr)
            for k, (pno, r) in enumerate(_by_page(q.rects), start=1):
                add(pno, r, f"q{number}-stem{k}", _alt(stem_text, f"Question {number}"))

            warnings: list[str] = []
            if not q.rects:
                warnings.append("EMPTY_QUESTION_TEXT")
                stats["without_image"] += 1
            # 2024's CBT re-test prints no option ids: the options are the printed (1)-(4), named by position, which is how
            # that year's key gives answers. Otherwise NTA's option ids, which the key names (2025+).
            option_ids = q.option_ids[:4] if q.options_line else ["1", "2", "3", "4"]
            if q.options_line and len(q.option_ids) != 4:
                warnings.append("OPTION_COUNT_UNUSUAL")
                stats["option_count_unusual"] += 1
            if not confirmed:
                warnings.append("LANGUAGE_NOT_CONFIRMED")
            if not content:
                continue  # nothing a student could read: not a question
            options = [{"label": "ABCD"[i], "external_option_id": oid, "content": [{"type": "paragraph", "text": f"({i + 1})"}]}
                       for i, oid in enumerate(option_ids)]
            fingerprint = " ".join(a["sha256"][:16] for a in assets)
            stem_sha = next((a["sha256"] for a in assets if "-stem" in a["asset_ref"]), assets[0]["sha256"])
            normalized = build_normalized_text(stem_text or f"image {stem_sha}", [(o["label"], o["external_option_id"]) for o in options])
            if passage is not None:
                ptext = _ocr_block(doc, passage, ocr)
                stem_text = f"{ptext} {stem_text}".strip()
            out.append({
                "schema_version": 1,
                "question_number": str(number),
                "external_question_id": q.qid,
                "section_hint": section_hint,
                "question_type_guess": "SINGLE_MCQ",
                "content": content,
                "options": options,
                "assets": assets,
                "page_start": q.header_page + 1,
                "page_end": max(a["page"] for a in assets),
                "question_text": (stem_text or f"Question {number} (image {stem_sha[:12]})")[:20000],
                "normalized_text": normalized,
                "content_hash": content_hash(normalized + " || " + fingerprint),
                "extraction": {"method": "OCR", "ocr_engine": q.engine, "mean_confidence": None,
                               "warnings": warnings},
            })
            stats["questions"] += 1
    return {"layout": LAYOUT_NAME, "questions": out, "stats": stats}


def _by_page(rects: list[tuple[int, Rect]]) -> list[tuple[int, Rect]]:
    """One crop per page: images of the same block on one page are cropped together (keeps the printed layout)."""
    pages: dict[int, list[Rect]] = {}
    for pno, r in rects:
        pages.setdefault(pno, []).append(r)
    return [(pno, _union(rs)) for pno, rs in sorted(pages.items())]
