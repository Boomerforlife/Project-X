"""NTA CBT papers as page pictures (CUET UG via a mirror). The PDF here is SYNTHETIC: NTA's metadata lines are drawn as
text and the question as an embedded image. The "OCR" is a stand-in that reads the text layer of the page being OCR'd,
so the tests exercise the reading-order walk, passages, language versions and mirror stripping, not an OCR engine."""

from __future__ import annotations

import io
from pathlib import Path
from typing import Any

import pymupdf
from PIL import Image, ImageDraw

from pxw.extraction import nta_cbt_scan
from pxw.extraction.nta_cbt_scan import _repair_option_ids, extract_nta_cbt_scan


def _png(text: str, w: int = 420, h: int = 80, color: str = "white") -> bytes:
    im = Image.new("RGB", (w, h), color)
    ImageDraw.Draw(im).text((8, 18), text, fill="black")
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


class _Writer:
    def __init__(self, doc: Any) -> None:
        self.doc = doc
        self.page = doc.new_page(width=612, height=792)
        self.y = 60.0
        self.logo = _png("MIRROR", 90, 30, "lightblue")

    def _room(self, h: float) -> None:
        if self.y + h > 760:
            self.page = self.doc.new_page(width=612, height=792)
            self.y = 60.0

    def text(self, t: str) -> None:
        self._room(14)
        self.page.insert_text((72, self.y), t, fontsize=8)
        self.y += 13

    def image(self, label: str) -> None:
        self._room(70)
        self.page.insert_image(pymupdf.Rect(72, self.y, 400, self.y + 60), stream=_png(label))
        self.y += 70

    def question(self, number: int, qid: str, label: str, first_option: int) -> None:
        self.text(f"Question Number : {number} Question Id : {qid} Question Type : MCQ Option Shuffling : No")
        self.text("Question Mandatory : No Single Line Question Option : No Option Orientation : Vertical")
        self.image(label)
        self.text("Options :")
        for k in range(4):
            self.text(f"{first_option + k}. {k + 1}")

    def finish(self, path: Path) -> None:
        for page in self.doc:  # a mirror's logo, same place on every page
            page.insert_image(pymupdf.Rect(514, 6, 606, 42), stream=self.logo)
        self.doc.save(str(path))


def _paper(path: Path) -> None:
    w = _Writer(pymupdf.open())
    w.text("Sub-Section Number : 1")
    w.text("Question Shuffling Allowed : Yes")
    w.question(1, "226895790001", "SYNTHETIC Q1 english stem which of the following is correct", 2268953000001)
    w.question(1, "226895790001", "SYNTHETIC Q1 hindi copy", 2268953000001)
    w.question(2, "226895790002", "SYNTHETIC Q2 english stem what is the value", 2268953000005)
    w.text("Question Id : 226895790003 Question Type : COMPREHENSION Sub Question Shuffling Allowed : Yes")
    w.text("Question Numbers : (3 to 4)")
    w.text("Question Label : Comprehension")
    w.image("SYNTHETIC passage about electrochemical cells")
    w.text("Sub questions")
    w.question(3, "226895790004", "SYNTHETIC Q3 sub-question of the passage", 2268953000009)
    w.question(4, "226895790005", "SYNTHETIC Q4 sub-question of the passage", 2268953000013)
    w.question(5, "226895790006", "SYNTHETIC Q5 after the passage", 2268953000017)
    for n in range(6, 26):  # a real paper is long enough for its watermark to repeat on 5+ pages
        w.question(n, f"2268957901{n:02d}", f"SYNTHETIC Q{n}", 2268953001000 + 4 * n)
    w.finish(path)


def _fake_ocr(pdf: Path) -> nta_cbt_scan.OcrPage:
    """Returns the text-layer lines of the next page, in the pixel space of the OCR render."""
    doc = pymupdf.open(str(pdf))
    pages = iter(range(len(doc)))
    scale = nta_cbt_scan.OCR_DPI / 72

    def run(_png: bytes) -> list[tuple[str, tuple[float, float, float, float]]]:
        page = doc[next(pages)]
        out = []
        for b in page.get_text("dict")["blocks"]:
            for ln in b.get("lines", []):
                t = "".join(s["text"] for s in ln["spans"]).strip()
                if t:
                    x0, y0, x1, y1 = ln["bbox"]
                    out.append((t, (x0 * scale, y0 * scale, x1 * scale, y1 * scale)))
        return out

    return run


def _english(png: bytes) -> tuple[str, float | None, str | None]:
    return ("which of the following is correct" if len(png) > 0 else "", 0.9, "fake")


def test_questions_ids_options_and_subject(tmp_path: Path) -> None:
    pdf = tmp_path / "paper.pdf"
    _paper(pdf)
    out = extract_nta_cbt_scan(pdf, "doc-1", tmp_path / "crops", ocr_page=_fake_ocr(pdf), section_hint="CHEMISTRY")
    qs = out["questions"]
    assert [q["external_question_id"] for q in qs][:5] == ["226895790001", "226895790002", "226895790004", "226895790005", "226895790006"]
    assert len(qs) == 25
    q1 = qs[0]
    assert q1["section_hint"] == "CHEMISTRY"
    assert [o["external_option_id"] for o in q1["options"]] == ["2268953000001", "2268953000002", "2268953000003", "2268953000004"]
    assert [o["content"][0]["text"] for o in q1["options"]] == ["(1)", "(2)", "(3)", "(4)"]
    assert [o["label"] for o in q1["options"]] == ["A", "B", "C", "D"]
    assert len(q1["content"]) == 1 and q1["content"][0]["type"] == "image"
    # the Hindi copy (same id) is one dropped language version, not a second question
    assert out["stats"]["other_language_blocks_dropped"] == 1
    # without OCR the language of a two-version question is not confirmed
    assert "LANGUAGE_NOT_CONFIRMED" in q1["extraction"]["warnings"]
    assert qs[1]["extraction"]["warnings"] == []
    for q in qs:
        for a in q["assets"]:
            assert (tmp_path / "crops" / a["r2_key"].rsplit("/", 1)[-1]).is_file()


def test_passage_is_shown_above_its_sub_questions_only(tmp_path: Path) -> None:
    pdf = tmp_path / "paper.pdf"
    _paper(pdf)
    out = extract_nta_cbt_scan(pdf, "doc-1", tmp_path / "crops", ocr_page=_fake_ocr(pdf))
    by = {q["external_question_id"]: q for q in out["questions"]}
    for sub in ("226895790004", "226895790005"):
        refs = [c["asset_ref"] for c in by[sub]["content"]]
        assert refs[0].endswith("passage1") and refs[1].endswith("stem1")
    assert [c["asset_ref"] for c in by["226895790006"]["content"]] == ["q5-stem1"]
    assert out["stats"]["passages"] == 1 and out["stats"]["with_passage"] == 2
    assert "226895790003" not in by  # the passage itself is not a question


def test_mirror_logo_is_removed_and_never_cropped(tmp_path: Path) -> None:
    pdf = tmp_path / "paper.pdf"
    _paper(pdf)
    out = extract_nta_cbt_scan(pdf, "doc-1", tmp_path / "crops", ocr_page=_fake_ocr(pdf))
    assert out["stats"]["mark_images"] >= 2
    for q in out["questions"]:
        for a in q["assets"]:
            assert a["bbox"][0] < 500  # no crop of the corner logo


def test_ocr_text_picks_english_version(tmp_path: Path) -> None:
    pdf = tmp_path / "paper.pdf"
    _paper(pdf)
    out = extract_nta_cbt_scan(pdf, "doc-1", tmp_path / "crops", ocr_page=_fake_ocr(pdf), ocr=_english)
    q1 = out["questions"][0]
    assert "LANGUAGE_NOT_CONFIRMED" not in q1["extraction"]["warnings"]
    assert "which of the following" in q1["question_text"]
    assert q1["extraction"]["ocr_engine"] == "fake"


def test_option_ids_repaired_from_their_sequence() -> None:
    assert _repair_option_ids(["2268953063789", "2268953063790", "2268953063761", "2268953063792"]) == [
        "2268953063789", "2268953063790", "2268953063791", "2268953063792"]
    two_bad = ["2268953063789", "2268953063700", "2268953063761", "2268953063792"]
    assert _repair_option_ids(two_bad) == two_bad  # not enough evidence: left for the key match to reject


def test_without_option_lines_options_are_positions(tmp_path: Path) -> None:
    """CUET 2024 re-test: header, "Correct Marks : 5 Wrong Marks : 1", the question image, no option id lines."""
    w = _Writer(pymupdf.open())
    for n in range(1, 26):
        w.text(f"Question Number : {845 + n} Question Id : {4641992349 + n} Question Type : MCQ Option Shuffling : No")
        w.text("Correct Marks : 5 Wrong Marks : 1")
        w.image(f"SYNTHETIC 2024 question {n} with options (1)-(4) printed")
    pdf = tmp_path / "p2024.pdf"
    w.finish(pdf)
    out = extract_nta_cbt_scan(pdf, "doc-1", tmp_path / "crops", ocr_page=_fake_ocr(pdf))
    assert len(out["questions"]) == 25
    q = out["questions"][0]
    assert q["external_question_id"] == "4641992350"
    assert [o["external_option_id"] for o in q["options"]] == ["1", "2", "3", "4"]
    assert q["extraction"]["warnings"] == []


def test_garbled_header_is_reread_above_the_mandatory_line(tmp_path: Path, monkeypatch: Any) -> None:
    """Page-level OCR can garble a header line ("Question Number : 393 Question Id : ...") into noise while the
    "Question Mandatory" line under it reads fine (2026 Biology lost 7 of 50 questions so). The strip above that line is
    read again at a higher resolution; without that the question's images would join the question before it."""
    pdf = tmp_path / "paper.pdf"
    _paper(pdf)
    page_ocr = _fake_ocr(pdf)
    garbled = ("226895790002", "226895790110")

    def noisy(png: bytes) -> list[tuple[str, tuple[float, float, float, float]]]:
        return [("un d n :  s  : a g on : tn uuutt" if any(g in t for g in garbled) else t, b) for t, b in page_ocr(png)]

    reread: list[float] = []

    def text_layer(page: Any, top: float, bottom: float, _ocr: Any) -> str:
        reread.append(top)
        return " ".join(page.get_textbox(pymupdf.Rect(0, top, page.rect.width, bottom)).split())

    monkeypatch.setattr(nta_cbt_scan, "_reread_line", text_layer)
    out = extract_nta_cbt_scan(pdf, "doc-1", tmp_path / "crops", ocr_page=noisy)
    ids = [q["external_question_id"] for q in out["questions"]]
    assert len(ids) == 25 and set(garbled) <= set(ids)
    q2 = next(q for q in out["questions"] if q["external_question_id"] == "226895790002")
    assert [o["external_option_id"] for o in q2["options"]] == [str(2268953000005 + k) for k in range(4)]
    assert out["stats"]["headers_recovered"] == 2
    assert len(reread) == out["stats"]["headers_reread"] == 2  # only where the line above is not a readable header
