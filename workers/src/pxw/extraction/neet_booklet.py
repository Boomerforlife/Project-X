"""NEET (UG) printed test booklets published by NTA (pen-and-paper exam), English-medium codes.

Layout: an instructions page, then two columns separated by a vertical rule; subject headings such as
"Section - A (Physics)"; questions numbered 1..200 at a column's left edge, each followed by options (1)-(4), often with
figures. Each question is cropped with its options exactly as printed (flowing across columns and pages); options are
labelled "1".."4" as in the booklet, which is also how NTA's answer keys refer to them.

Robustness: a marker counts only when it is the next number in sequence at a column's left edge, so option labels and
numbers inside the text are never taken for questions. Booklets with Devanagari text (Hindi/bilingual codes) are not
read: questions are English only.

Scanned booklets (2023 onwards on the mirror: one page-sized image per page, no text layer) are read with OCR when an
`ocr` function is given. The column rule is found in the image. OCR alone misses or misreads short margin numbers
("41" as "411"), so markers come from two signals: the margin numbers OCR read that form a rising sequence (anchors),
and number-sized ink blobs in each column's narrow number strip, which fill the gaps between anchors with exactly the
missing count. Headings may also read "Physics : Section-A (Q. No. 1 to 35)". Stats report OCR/marker disagreements
and gaps that could not be filled exactly; `complete` is true only when the count matches the paper.
"""

from __future__ import annotations

import itertools
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from pxw.common.hashing import sha256_hex
from pxw.common.jsonio import atomic_write_bytes
from pxw.extraction.jee_adv_crop import _png_size, _trim
from pxw.extraction.nta_cbt_image import strip_mirror_marks
from pxw.normalize.text import build_normalized_text, content_hash
from pxw.storage import keys

LAYOUT_NAME = "neet_booklet"
DPI = 200
MARKER = re.compile(r"^\s*(\d{1,3})\s*\.\s*(.*)$")
HEADING = re.compile(
    r"^\s*(?:Section\s*[-–:]?\s*[AB]\s*)?\(?\s*(?:Biology\s*[:-]\s*)?(Physics|Chemistry|Botany|Zoology|Biology)\s*\)?"
    r"\s*(?:\(?\s*Section\s*[-–:]?\s*[AB]\s*\)?)?\s*$",
    re.IGNORECASE,
)
# 2023 onwards: "Physics : Section-A (Q. No. 1 to 35)", "Botany : Section-B (Q. No. 136 to 150)".
HEADING_SECTION = re.compile(
    r"^\s*(?:Biology\s*[:-]\s*)?(Physics|Chemistry|Botany|Zoology|Biology)\s*[:\-–]?\s*\(?\s*Section\s*[-–:]?\s*[AB]\b.*$",
    re.IGNORECASE,
)
OCR_DPI = 200
# Scanned pages: a column's question-number strip (points wide, from the column's text margin; question text is
# indented about 12 pt, so only numbers reach it), and the marker placeholder line for each number-sized ink blob.
STRIP_PT = 6
STRIP_DPI = 150
BLOB = "\x00marker"
BLOB_TEXT = "\x00marker+text"
# Pages with fewer extractable characters than this are treated as scans.
SCAN_TEXT_CHARS = 40

OcrLinesFn = Callable[[bytes], list[tuple[str, tuple[float, float, float, float]]]]


def _heading(text: str) -> str | None:
    if len(text) >= 60:
        return None
    m = HEADING.match(text) or HEADING_SECTION.match(text)
    return SUBJECT_CODE[m.group(1).lower()] if m else None
# Subject vocabulary for booklets that print no headings (2020): voted per block of consecutive questions.
VOCAB = {
    "PHYSICS": r"velocity|acceleration|force|momentum|friction|lens|mirror|refractive|wavelength|frequency|charge|"
    r"capacitor|resistance|current|magnetic|electric|potential|photon|oscillat|gravitation|torque|kinetic|"
    r"newton|joule|ampere|ohm|tesla|\bm/s\b|\bms\b|radius|mass of",
    "CHEMISTRY": r"\bmol\b|moles?\b|reaction|compound|aqueous|solution|acid|oxidation|\bions?\b|bond|organic|"
    r"equilibrium|enthalpy|molecules?|salt|hybridi|isomer|\bpH\b|electrolys|catalyst|precipitate|alkane|alkene|"
    r"benzene|molar|electron|orbital|IUPAC|\bg/mol|atom",
    "BOTANY": r"plant|leaf|leaves|flower|root|stem\b|seed|chlorophyll|photosynth|pollen|xylem|phloem|fung|alga|"
    r"angiosperm|gymnosperm|meristem|auxin|gibberellin|cytokinin|ovule|stomata|tissue culture|bryophyt|pteridophyt|"
    r"chloroplast|crop|ecosystem|species|population",
    "ZOOLOGY": r"animal|human|blood|heart|kidney|hormone|nerve|neuron|muscle|insect|mammal|frog|cockroach|earthworm|"
    r"sperm|ovum|embryo|gland|lung|digest|enzyme|antibod|immun|disease|vaccin|chordat|vertebrat|placenta|menstru",
}
SUBJECT_CODE = {"physics": "PHYSICS", "chemistry": "CHEMISTRY", "botany": "BOTANY", "zoology": "ZOOLOGY", "biology": "BOTANY"}


@dataclass
class _Line:
    page: int
    col: int
    x0: float
    y0: float
    y1: float
    text: str


@dataclass
class _Q:
    number: int
    subject: str | None
    page: int
    col: int
    y: float
    segments: list[tuple[int, int, float, float]] = field(default_factory=list)  # (page, col, y0, y1)
    gap_after: bool = False


def _columns(page: Any) -> tuple[list[tuple[float, float]], float, float]:
    """Column x-ranges and the content band (top, bottom), from the vertical rule between the columns."""
    w, h = float(page.rect.width), float(page.rect.height)
    rule = None
    for d in page.get_drawings():
        r = d["rect"]
        if r.width < 3 and r.height > 0.4 * h and 0.35 * w < r.x0 < 0.65 * w:
            rule = r
            break
    if rule is None:
        return [(0.0, w / 2), (w / 2, w)], 0.08 * h, 0.94 * h
    # Stay 2pt clear of the rule so it never shows at a crop's edge.
    return [(0.0, float(rule.x0) - 2), (float(rule.x1) + 2, w)], float(rule.y0) - 4, float(rule.y1) + 2


def _lines(page: Any, pno: int, cols: list[tuple[float, float]]) -> list[_Line]:
    out = []
    for b in page.get_text("dict")["blocks"]:
        for ln in b.get("lines", []):
            t = "".join(s["text"] for s in ln["spans"]).replace("\xa0", " ").strip()
            if not t:
                continue
            x0, y0, _x1, y1 = ln["bbox"]
            col = 0 if x0 < cols[0][1] else 1
            out.append(_Line(pno, col, x0, y0, y1, t))
    out.sort(key=lambda ln: (ln.col, ln.y0, ln.x0))
    return out


def _image_columns(gray: Any, scale: float, w: float, h: float) -> tuple[list[tuple[float, float]], float, float] | None:
    """Column rule of a scanned page: the darkest long vertical run in the middle third. `gray` is a 1-channel pixmap,
    `scale` converts its pixels to page points."""
    pw, ph, n = gray.width, gray.height, gray.stride
    s = gray.samples
    y_lo, y_hi = int(0.05 * ph), int(0.95 * ph)
    best_x, best = -1, 0
    ink = 170  # a thin rule scans as mid-grey
    for x in range(int(0.35 * pw), int(0.65 * pw)):
        dark = sum(1 for y in range(y_lo, y_hi) if s[y * n + x] < ink)
        if dark > best:
            best_x, best = x, dark
    if best_x < 0 or best < 0.6 * (y_hi - y_lo):
        return None
    rows = [y for y in range(ph) if min(s[y * n + x] for x in range(max(best_x - 1, 0), min(best_x + 2, pw))) < ink]
    # The rule's extent: the longest run of dark rows (allowing small breaks).
    runs: list[list[int]] = []
    for y in rows:
        if runs and y - runs[-1][1] <= 4:
            runs[-1][1] = y
        else:
            runs.append([y, y])
    y0, y1 = max(runs, key=lambda r: r[1] - r[0])
    xr = best_x * scale
    return [(0.0, xr - 2), (xr + 2, w)], y0 * scale - 4, y1 * scale + 2


def _ocr_lines(page: Any, pno: int, ocr: OcrLinesFn) -> tuple[list[_Line], tuple[list[tuple[float, float]], float, float]]:
    import pymupdf

    w, h = float(page.rect.width), float(page.rect.height)
    gray = page.get_pixmap(dpi=100, colorspace=pymupdf.csGRAY, alpha=False)
    cols_band = _image_columns(gray, 72.0 / 100, w, h) or ([(0.0, w / 2), (w / 2, w)], 0.08 * h, 0.94 * h)
    cols, top, bottom = cols_band
    png = page.get_pixmap(dpi=OCR_DPI, alpha=False).tobytes("png")
    k = 72.0 / OCR_DPI
    out = []
    for text, (x0, y0, _x1, y1) in ocr(png):
        t = text.replace("\xa0", " ").strip()
        if not t:
            continue
        x0, y0, y1 = x0 * k, y0 * k, y1 * k
        out.append(_Line(pno, 0 if x0 < cols[0][1] else 1, x0, y0, y1, t))
    # Whole-page OCR can miss a short question number standing alone in the margin, or misread it ("41" as "411"). The
    # numbers are the only ink in a narrow strip at each column's left edge, so each number-sized blob of ink there is a
    # question marker; the parse numbers them in reading order and checks them against the OCR'd numbers.
    for c in (0, 1):
        xs = [ln.x0 for ln in out if ln.col == c and top <= ln.y0 <= bottom]
        if not xs:
            continue
        # The numbers' left edge, from the image (OCR boxes are a few points loose): the first x, scanning right from
        # the column's edge, with a steady amount of ink down the column.
        m = _ink_margin(page, cols[c][0] + (20 if c == 0 else 2), top, bottom) or min(xs)
        for y0, y1 in _strip_blobs(page, m, top, bottom):
            # A question's stem starts on its number's line; a figure that reaches the margin has no text beside it.
            beside = any(ln.col == c and abs(ln.y0 - y0) < 6 and ln.x0 - m < 30 and _real_text(ln.text) for ln in out)
            out.append(_Line(pno, c, m, y0, y1, BLOB_TEXT if beside else BLOB))
    out.sort(key=lambda ln: (ln.col, ln.y0, ln.x0))
    return out, cols_band


def _ink_margin(page: Any, x0: float, top: float, bottom: float) -> float | None:
    import pymupdf

    clip = pymupdf.Rect(x0, top, x0 + 90, bottom) & page.rect
    pix = page.get_pixmap(clip=clip, dpi=STRIP_DPI, colorspace=pymupdf.csGRAY, alpha=False)
    s, n, pw, ph = pix.samples, pix.stride, pix.width, pix.height
    for x in range(pw):
        if sum(1 for y in range(ph) if s[y * n + x] < 128) >= 15:
            return clip.x0 + x * 72.0 / STRIP_DPI
    return None


def _strip_blobs(page: Any, m: float, top: float, bottom: float) -> list[tuple[float, float]]:
    """Ink blobs in a column's number strip [m - 1, m + STRIP_PT]: runs of inked rows as tall as a printed number. A run
    that contains a horizontal rule (a heading box's edge) is not a number. Returns (y0, y1) in page points."""
    import pymupdf

    clip = pymupdf.Rect(m - 1, top, m + STRIP_PT, bottom) & page.rect
    pix = page.get_pixmap(clip=clip, dpi=STRIP_DPI, colorspace=pymupdf.csGRAY, alpha=False)
    s, n, pw, ph = pix.samples, pix.stride, pix.width, pix.height
    k = 72.0 / STRIP_DPI

    def inked(y: int) -> int:
        row = y * n
        return sum(1 for x in range(pw) if s[row + x] < 128)

    cover = [inked(y) for y in range(ph)]
    runs: list[list[int]] = []
    for y in range(ph):
        if not cover[y]:
            continue
        if runs and (y - runs[-1][1]) * k <= 3:  # the strip shows only a number's left edge, broken for "2", "3", "5"
            runs[-1][1] = y
        else:
            runs.append([y, y])
    out = []
    for y0, y1 in runs:
        if not (5 <= (y1 - y0) * k <= 11):
            continue  # rules, box edges and specks are not numbers
        if any(cover[y] >= pw - 1 for y in range(y0, y1 + 1)):  # a "4" crossbar fills most of the strip, a rule all of it
            continue  # a horizontal rule runs through it: a box edge, not a number
        out.append((clip.y0 + y0 * k, clip.y0 + y1 * k))
    return out


def page_data(doc: Any, ocr: OcrLinesFn | None = None) -> tuple[list[Any], list[list[_Line]], list[int]]:
    """Per page: (columns, band), its lines, and which pages were read by OCR."""
    layout, lines, ocr_pages = [], [], []
    for i, p in enumerate(doc):
        if ocr is not None and len(p.get_text().strip()) < SCAN_TEXT_CHARS:
            ls, lay = _ocr_lines(p, i, ocr)
            ocr_pages.append(i)
        else:
            lay = _columns(p)
            ls = _lines(p, i, lay[0])
        layout.append(lay)
        lines.append(ls)
    return layout, lines, ocr_pages


# Page furniture on scanned booklets that is not part of any question.
FURNITURE = re.compile(r"(?i)space for rough work|contd|_english|^\W*\d{1,3}\W*$|^\W*$")


def _real_text(text: str) -> bool:
    """A line that belongs to a question: not a marker placeholder, page number, footer or rough-work heading."""
    return text not in (BLOB, BLOB_TEXT) and not FURNITURE.search(text)


def _drop_trailing_blanks(qs: list[_Q], lines: list[list[_Line]], expected: tuple[int, ...]) -> int:
    """Scanned booklets: markers found after the last question (specks on the rough-work pages) hold no question text.
    Drop such trailing markers down to the largest expected count. Returns how many were dropped."""
    target = max((n for n in expected if n <= len(qs)), default=None)
    if target is None or target == len(qs):
        return 0
    extra = qs[target:]
    for q in extra:
        if any(_real_text(ln.text) for p, c, y0, y1 in q.segments for ln in lines[p] if ln.col == c and y0 <= ln.y0 < y1):
            return 0  # a real question among them: leave the count wrong so the booklet is flagged
    del qs[target:]
    qs[-1].gap_after = False
    return len(extra)


_NUM = re.compile(r"^\s*(\d{1,3})(?:\s|\.|$)")


def _choose_markers(lines: list[list[_Line]], ocr_pages: list[int], max_q: int) -> tuple[set[int], list[str]]:
    """Scanned pages: which lines are question markers (by id()). Anchors are the margin numbers OCR read that form the
    longest rising sequence (so a misread "411" drops out); between two anchors exactly the missing count of markers
    must come from the ink blobs there (blobs with stem text beside them first). Returns the chosen line ids and notes
    on gaps that could not be filled exactly."""
    cands: list[_Line] = []
    for pno in ocr_pages:
        if pno == 0:
            continue  # the cover: numbered instructions
        pl = lines[pno]
        for c in (0, 1):
            blobs = [ln for ln in pl if ln.col == c and ln.text in (BLOB, BLOB_TEXT)]
            m = blobs[0].x0 if blobs else min((ln.x0 for ln in pl if ln.col == c), default=0.0)
            cands.extend(blobs)
            cands.extend(ln for ln in pl if ln.col == c and ln.text not in (BLOB, BLOB_TEXT) and _NUM.match(ln.text)
                         and -15 <= ln.x0 - m <= 12)
    cands.sort(key=lambda ln: (ln.page, ln.col, ln.y0))
    nums = [(i, int(_NUM.match(ln.text).group(1))) for i, ln in enumerate(cands)  # type: ignore[union-attr]
            if ln.text not in (BLOB, BLOB_TEXT)]
    nums = [(i, v) for i, v in nums if 1 <= v <= max_q]
    # Longest strictly rising run of OCR'd numbers (O(n^2), n is a few hundred).
    best: list[list[tuple[int, int]]] = []
    for k, (i, v) in enumerate(nums):
        prev = [best[j] for j in range(k) if nums[j][1] < v and nums[j][0] < i and v - nums[j][1] <= i - nums[j][0]]
        best.append((max(prev, key=len) if prev else []) + [(i, v)])
    anchors = max(best, key=len) if best else []

    def near(a: _Line, b: _Line) -> bool:
        return a.page == b.page and a.col == b.col and abs(a.y0 - b.y0) < 6

    chosen: list[int] = []  # indexes into cands
    notes: list[str] = []
    bounds = [(-1, 0)] + anchors + [(len(cands), max_q + 1)]
    for (ia, va), (ib, vb) in itertools.pairwise(bounds):
        if ia >= 0:
            # The anchor itself: use its blob when there is one, else the OCR line.
            blob = next((j for j in range(max(ia - 3, 0), min(ia + 4, len(cands)))
                         if cands[j].text in (BLOB, BLOB_TEXT) and near(cands[j], cands[ia])), ia)
            chosen.append(blob)
        need = vb - va - 1
        between = [j for j in range(ia + 1, ib) if cands[j].text in (BLOB, BLOB_TEXT)
                   and not any(near(cands[j], cands[a]) for a, _v in anchors)]
        with_text = [j for j in between if cands[j].text == BLOB_TEXT]
        if ib == len(cands):  # after the last anchor: as many as the paper still has, never more
            pick = with_text[:need]
        elif len(with_text) == need:
            pick = with_text
        elif len(between) == need:
            pick = between
        else:
            pick = with_text[:need]
            notes.append(f"{va}->{vb}: need {need}, found {len(with_text)} with text, {len(between)} blobs")
        chosen.extend(pick)
    return {id(cands[j]) for j in chosen}, notes


def _devanagari_share(text: str) -> float:
    letters = [c for c in text if c.isalpha()]
    return sum(1 for c in letters if "ऀ" <= c <= "ॿ") / len(letters) if letters else 0.0


def parse(
    doc: Any, data: tuple[list[Any], list[list[_Line]], list[int]] | None = None, max_q: int = 200,
) -> tuple[list[_Q], dict[str, Any]]:
    layout, lines, ocr_pages = data or page_data(doc)
    qs: list[_Q] = []
    subject: str | None = None
    started = False
    expected = 1
    disagree: list[tuple[int, int]] = []
    markers, marker_notes = _choose_markers(lines, ocr_pages, max_q) if ocr_pages else (set(), [])
    for pno in range(len(doc)):
        cols, top, bottom = layout[pno]
        # Each column's text margin (its leftmost line); markers sit right at it.
        margin = {c: min((ln.x0 for ln in lines[pno] if ln.col == c and top <= ln.y0 <= bottom), default=cols[c][0])
                  for c in (0, 1)}
        scanned = pno in ocr_pages
        for ln in lines[pno]:
            # A scan's first heading sits in a box above the column rule, so headings count anywhere above the footer.
            head = _heading(ln.text) if ln.y0 <= bottom and (scanned or ln.y0 >= top) else None
            if head:
                subject = head
                started = True
                continue
            if not (top <= ln.y0 <= bottom):
                continue  # running header / footer (booklet code, page number)
            if scanned:
                if id(ln) in markers:
                    started = True
                    near = [_NUM.match(o.text) for o in lines[pno]
                            if o.col == ln.col and o.text not in (BLOB, BLOB_TEXT)
                            and abs(o.y0 - ln.y0) < 6 and o.x0 - ln.x0 < 12]
                    read = next((int(x.group(1)) for x in near if x), None)
                    if read is not None and read != expected:
                        disagree.append((expected, read))
                    qs.append(_Q(expected, subject, pno, ln.col, ln.y0))
                    expected += 1
                continue
            m = MARKER.match(ln.text)
            if not started and pno >= 1 and m and int(m.group(1)) == 1 and ln.x0 - margin[ln.col] < 3:
                started = True  # booklets without subject headings (2020): questions start after the cover page
            if not started:
                continue  # instructions page(s)
            col_w = cols[ln.col][1] - cols[ln.col][0]
            if m and int(m.group(1)) == expected and ln.x0 - margin[ln.col] < 0.04 * col_w:
                qs.append(_Q(expected, subject, pno, ln.col, ln.y0))
                expected += 1
    # Regions: from each marker to the next one in reading order (column by column, page by page).
    order = [(p, c) for p in range(len(doc)) for c in (0, 1)]
    for i, q in enumerate(qs):
        nxt = qs[i + 1] if i + 1 < len(qs) else None
        start = order.index((q.page, q.col))
        top_y = q.y - 2
        for k in range(start, len(order)):
            p, c = order[k]
            _cols, top, bottom = layout[p]
            y0 = top_y if k == start else top
            y1 = bottom
            if nxt and (nxt.page, nxt.col) == (p, c):
                y1 = nxt.y - 2
            # A subject heading ends the question too.
            for ln in lines[p]:
                if ln.col == c and y0 + 4 < ln.y0 < y1 and _heading(ln.text):
                    y1 = ln.y0 - 2
                    break
            has_text = any(ln.col == c and y0 <= ln.y0 < y1 and _real_text(ln.text) for ln in lines[p])
            if y1 - y0 > 10 and (k == start or has_text):
                q.segments.append((p, c, y0, y1))
            if nxt is None or (nxt.page, nxt.col) == (p, c) or k - start >= 3:
                break
    for a, b in itertools.pairwise(qs):
        if b.number != a.number + 1:
            a.gap_after = True
    inferred = _infer_blocks(qs, lines) if qs and all(q.subject is None for q in qs) else 0
    body = " ".join(ln.text for pl in lines for ln in pl)
    return qs, {"devanagari_share": round(_devanagari_share(body), 3), "pages": len(doc), "subjects_inferred": inferred,
                "ocr_pages": len(ocr_pages), "marker_disagreements": disagree[:20],
                "marker_notes": marker_notes[:20]}


def _infer_blocks(qs: list[_Q], lines: list[list[_Line]], block: int = 45) -> int:
    """No headings (2020): physics and chemistry each fill one contiguous run of 45 questions; biology fills 90 with
    botany and zoology mixed. Vote each run between PHYSICS, CHEMISTRY and BIOLOGY; physics/chemistry must win clearly
    and go to one run only. Biology runs keep no subject (botany vs zoology is decided per question later)."""
    if len(qs) % block:
        return 0
    groups = {
        "PHYSICS": VOCAB["PHYSICS"],
        "CHEMISTRY": VOCAB["CHEMISTRY"],
        "BIOLOGY": VOCAB["BOTANY"] + "|" + VOCAB["ZOOLOGY"],
    }
    runs = [qs[i:i + block] for i in range(0, len(qs), block)]
    picks = []
    for run in runs:
        text = " ".join(ln.text for q in run for p, c, y0, y1 in q.segments for ln in lines[p] if ln.col == c and y0 <= ln.y0 < y1)
        scores = sorted(((len(re.findall(rx, text, re.IGNORECASE)), s) for s, rx in groups.items()), reverse=True)
        picks.append(scores[0][1] if scores[0][0] >= 20 and scores[0][0] >= 1.4 * scores[1][0] else None)
    n = 0
    for run, sub in zip(runs, picks, strict=True):
        if sub in ("PHYSICS", "CHEMISTRY") and picks.count(sub) == 1:
            for q in run:
                q.subject = sub
                n += 1
    return n


def extract_neet_booklet(
    pdf_path: str | Path,
    source_document_id: str,
    crops_dir: Path,
    *,
    strip_marks: bool = True,
    expected_questions: tuple[int, ...] = (180, 200),
    ocr: OcrLinesFn | None = None,
) -> dict[str, Any]:
    import pymupdf

    crops_dir.mkdir(parents=True, exist_ok=True)
    out: list[dict[str, Any]] = []
    stats: dict[str, Any] = {}
    with pymupdf.open(str(pdf_path)) as doc:
        if strip_marks:
            marks = strip_mirror_marks(doc)
            marks.pop("xrefs", None)
            stats.update(marks)
        data = page_data(doc, ocr)
        layout, all_lines, ocr_pages = data
        qs, info = parse(doc, data, max_q=max(expected_questions))
        if ocr_pages:
            info["trailing_markers_dropped"] = _drop_trailing_blanks(qs, all_lines, expected_questions)
        stats.update(info)
        if info["devanagari_share"] > 0.05:
            # Hindi or bilingual booklet code: questions are English only, so this booklet is not read.
            stats.update({"questions": 0, "skipped": "not an English-medium booklet"})
            return {"layout": LAYOUT_NAME, "questions": [], "stats": stats}
        complete = len(qs) in expected_questions
        for q in qs:
            assets, content, texts = [], [], []
            for k, (pno, col, y0, y1) in enumerate(q.segments, start=1):
                page = doc[pno]
                cols, _t, _b = layout[pno]
                x0, x1 = cols[col]
                clip = pymupdf.Rect(x0, y0, x1, y1) & page.rect
                png = _trim(page.get_pixmap(clip=clip, dpi=DPI, alpha=False).tobytes("png"))
                key = keys.derived_crop(source_document_id, str(q.number), k)
                atomic_write_bytes(crops_dir / key.rsplit("/", 1)[-1], png)
                w, h = _png_size(png)
                ref = f"q{q.number}-part{k}"
                assets.append({"asset_ref": ref, "kind": "IMAGE", "page": pno + 1,
                               "bbox": [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)],
                               "sha256": sha256_hex(png), "mime_type": "image/png", "width": w, "height": h, "r2_key": key})
                seg = " ".join(ln.text for ln in all_lines[pno] if ln.col == col and y0 <= ln.y0 < y1 and _real_text(ln.text))
                texts.append(re.sub(r"\s+", " ", seg).strip())
            if not assets:
                continue
            text = re.sub(r"^\s*\d{1,3}\s*\.\s*", "", " ".join(texts)).strip()
            for k, a in enumerate(assets):
                content.append({"type": "image", "asset_ref": a["asset_ref"], "alt": (texts[k] or f"Question {q.number}")[:300]})
            # Labels A-D (the platform's option labels); the booklet's own numbers stay visible as "(1)".."(4)" and are
            # the external ids, which is how NTA's NEET answer keys name options.
            options = [{"label": "ABCD"[i], "external_option_id": str(i + 1),
                        "content": [{"type": "paragraph", "text": f"({i + 1})"}]} for i in range(4)]
            fingerprint = " ".join(a["sha256"][:16] for a in assets)
            normalized = build_normalized_text(text or f"image {assets[0]['sha256']}", [(o["label"], o["external_option_id"]) for o in options])
            warnings: list[str] = []
            if q.subject is None:
                warnings.append("SUBJECT_UNKNOWN")
            if q.gap_after or not complete:
                warnings.append("POSSIBLE_MERGED_QUESTIONS")
            out.append({
                "schema_version": 1,
                "question_number": str(q.number),
                "external_question_id": str(q.number),
                "section_hint": q.subject,
                "question_type_guess": "SINGLE_MCQ",
                "content": content,
                "options": options,
                "assets": assets,
                "page_start": q.segments[0][0] + 1,
                "page_end": q.segments[-1][0] + 1,
                "question_text": text or f"NEET question {q.number} (image {assets[0]['sha256'][:12]})",
                "normalized_text": normalized,
                "content_hash": content_hash(normalized + " || " + fingerprint),
                "extraction": {"method": "OCR" if q.segments[0][0] in ocr_pages else "TEXT", "ocr_engine": None,
                               "mean_confidence": None, "warnings": warnings},
            })
    stats.update({
        "questions": len(out),
        "complete": complete,
        "by_subject": {s: sum(1 for q in out if q["section_hint"] == s) for s in ("PHYSICS", "CHEMISTRY", "BOTANY", "ZOOLOGY")},
        "multi_part": sum(1 for q in out if len(q["assets"]) > 1),
    })
    return {"layout": LAYOUT_NAME, "questions": out, "stats": stats}


ExtractFn = Callable[..., dict[str, Any]]
