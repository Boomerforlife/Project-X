"""JEE Main 2022 item lists and their keys. The PDFs are SYNTHETIC, laid out like NTA's two 2022 printings."""

from __future__ import annotations

import io
from pathlib import Path

import pymupdf
import pytest
from PIL import Image, ImageDraw

from pxw.answer_keys.nta_final import ITEM_CODE, normalize_label_answer, parse_nta_final_key
from pxw.extraction.nta_item_image import extract_nta_item_image, paper_identity


def _pic(text: str, w: int = 300, h: int = 40) -> bytes:
    im = Image.new("RGB", (w, h), "white")
    ImageDraw.Draw(im).text((4, 10), text, fill="black")
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


def _june(path: Path) -> None:
    doc = pymupdf.open()
    p = doc.new_page(width=595, height=842)
    for y, t in ((20, "Joint Entrance Examination (Main) - JEE(Main)"), (34, "Paper Name   B.E/B.Tech.(Paper I)"),
                 (48, "Test Date   24-06-2022"), (62, "Slot   SLOT - 1"), (76, "Lang   English")):
        p.insert_text((20, y), t, fontsize=8)
    y = 100
    for t in ("Q:1", "Topic Name:Mathematics-Section A", "ItemCode:101661"):
        p.insert_text((20, y), t, fontsize=8)
        y += 14
    p.insert_image(pymupdf.Rect(60, y, 260, y + 30), stream=_pic("stem one"))
    p.insert_text((20, y + 28), "Question:", fontsize=8)
    y += 40
    for lb in "ABC":
        p.insert_text((20, y + 12), lb, fontsize=8)
        p.insert_image(pymupdf.Rect(40, y, 240, y + 25), stream=_pic(f"option {lb}"))
        y += 32
    # Option D runs off the foot of the page and is printed in full on the next one.
    p.insert_image(pymupdf.Rect(40, 830, 240, 870), stream=_pic("option D, cut"))
    p2 = doc.new_page(width=595, height=842)
    p2.insert_text((20, 32), "D", fontsize=8)
    d = _pic("option D")
    p2.insert_image(pymupdf.Rect(40, 20, 240, 45), stream=d)
    p2.insert_image(pymupdf.Rect(40, 20, 240, 45), stream=d)  # drawn twice at the same spot
    y = 80
    for t in ("Q:2", "Topic Name:Physics-Section B", "ItemCode:101662"):
        p2.insert_text((20, y), t, fontsize=8)
        y += 14
    p2.insert_image(pymupdf.Rect(60, y, 260, y + 30), stream=_pic("stem two"))
    doc.save(str(path))
    doc.close()


def _july(path: Path, options: int = 4) -> None:
    doc = pymupdf.open()
    p = doc.new_page(width=595, height=842)
    for y, t in ((20, "Paper: B.E_B.Tech"), (34, "Set Name: Set 1"), (48, "Exam Date: 26 July 2022"), (62, "Exam Shift: 2"),
                 (76, "Langauge: English")):
        p.insert_text((20, y), t, fontsize=8)
    p.insert_text((20, 110), "Topic:   Chemistry-Section A", fontsize=8)
    p.insert_text((20, 126), "Item No:   1", fontsize=8)
    p.insert_text((20, 140), "Question", fontsize=8)  # a wrapped label cell, its value centred beside it
    p.insert_text((90, 145), "100101", fontsize=8)
    p.insert_text((20, 150), "ID:", fontsize=8)
    p.insert_image(pymupdf.Rect(90, 190, 290, 220), stream=_pic("stem"))
    y = 230
    for lb in "ABCD":
        p.insert_text((20, y + 12), f"{lb}:", fontsize=8)
        if "ABCD".index(lb) < options:
            p.insert_image(pymupdf.Rect(90, y, 290, y + 25), stream=_pic(f"o{lb}"))
        y += 32
    doc.save(str(path))
    doc.close()


def test_june_items_pictures_and_page_breaks(tmp_path: Path) -> None:
    pdf = tmp_path / "june.pdf"
    _june(pdf)
    with pymupdf.open(str(pdf)) as d:
        assert paper_identity(d) == {"paper": "B.E/B.Tech.", "date": "2022-06-24", "shift": 1, "english": True}
    r = extract_nta_item_image(pdf, "doc", tmp_path / "crops")
    q1, q2 = r["questions"]
    assert (q1["external_question_id"], q1["section_hint"], q1["question_type_guess"]) == ("101661", "MATHEMATICS", "SINGLE_MCQ")
    assert [o["label"] for o in q1["options"]] == list("ABCD") and all(o["content"] for o in q1["options"])
    assert len(q1["assets"]) == 5 and q1["extraction"]["warnings"] == []
    assert (q2["external_question_id"], q2["section_hint"], q2["question_type_guess"]) == ("101662", "PHYSICS", "NUMERICAL")
    assert q2["options"] == [] and len(q2["assets"]) == 1 and q2["extraction"]["warnings"] == []


def test_july_table_with_wrapped_labels(tmp_path: Path) -> None:
    pdf = tmp_path / "july.pdf"
    _july(pdf)
    with pymupdf.open(str(pdf)) as d:
        assert paper_identity(d) == {"paper": "B.E_B.Tech", "date": "2022-07-26", "shift": 2, "english": True}
    (q,) = extract_nta_item_image(pdf, "doc", tmp_path / "crops")["questions"]
    assert (q["external_question_id"], q["section_hint"], q["question_number"]) == ("100101", "CHEMISTRY", "1")
    assert len(q["options"]) == 4 and q["extraction"]["warnings"] == []


def test_a_missing_option_picture_is_held(tmp_path: Path) -> None:
    pdf = tmp_path / "short.pdf"
    _july(pdf, options=3)
    (q,) = extract_nta_item_image(pdf, "doc", tmp_path / "crops")["questions"]
    assert q["extraction"]["warnings"]  # any warning blocks auto-promotion


def test_2022_key_short_item_codes(tmp_path: Path) -> None:
    doc = pymupdf.open()
    p = doc.new_page(width=595, height=842)
    p.insert_text((35, 60), "Exam Date : 24.06.2022", fontsize=8)
    p.insert_text((500, 60), "Shift : 2", fontsize=8)
    for x in (39, 200):
        p.insert_text((x, 74), "Question", fontsize=8)
        p.insert_text((x + 65, 74), "Correct", fontsize=8)
        p.insert_text((x + 18, 86), "ID", fontsize=8)
        p.insert_text((x + 60, 86), "Option ID", fontsize=8)
    for y, row in ((98, ("131", "C", "1321", "1221 or 1222")), (112, ("132", "Drop", "1322", "2"))):
        for x, t in zip((40, 120, 201, 270), row, strict=True):
            p.insert_text((x, y), t, fontsize=8)
    pdf = tmp_path / "key.pdf"
    doc.save(str(pdf))
    doc.close()
    rows = {r.external_question_id: r for r in parse_nta_final_key(pdf, ITEM_CODE)}
    assert {k: v.raw_answer for k, v in rows.items()} == {"131": "C", "132": "Drop", "1321": "1221 or 1222", "1322": "2"}
    assert {(r.exam_date, r.shift) for r in rows.values()} == {("2022-06-24", 2)}


@pytest.mark.parametrize(
    ("raw", "mcq", "want"),
    [
        ("C", True, {"kind": "OPTION_LABELS", "labels": ["C"]}),
        ("2", True, {"kind": "OPTION_LABELS", "labels": ["B"]}),
        ("1 or 4", True, {"kind": "OPTION_LABELS", "labels": ["A", "D"]}),
        ("2", False, {"kind": "NUMERIC", "accepted_ranges": [{"min": "2", "max": "2"}]}),
        ("Drop", True, {"kind": "DROPPED"}),
        ("Drop", False, {"kind": "DROPPED"}),
        ("7", True, {"kind": "DROPPED"}),
    ],
)
def test_2022_answers_depend_on_the_question_type(raw: str, mcq: bool, want: dict) -> None:
    assert normalize_label_answer(raw, mcq) == want
