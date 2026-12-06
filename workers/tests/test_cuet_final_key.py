"""NTA 'CUET (UG) : Final Answer Keys'. The PDFs here are SYNTHETIC, laid out like NTA's (two QUESTION ID / KEY pairs
per row, date/shift/subject header per page)."""

from __future__ import annotations

from pathlib import Path

import pymupdf

from pxw.answer_keys.cuet_final import (
    CuetKeyRow,
    cuet_paper_slug,
    key_by_question,
    normalize_cuet_answer,
    parse_cuet_final_key,
)


def _key_pdf(path: Path, header: str, rows: list[tuple[str, str, str, str]], language_col: bool = False) -> None:
    doc = pymupdf.open()
    page = doc.new_page(width=595, height=842)
    page.insert_text((212, 20), "NATIONAL TESTING AGENCY", fontsize=9)
    page.insert_text((201, 33), "CUET (UG) 2026 : Final Answer Keys", fontsize=9)
    page.insert_text((32, 47), header, fontsize=9)
    page.insert_text((128, 64), "Key", fontsize=9)
    page.insert_text((411, 64), "Key", fontsize=9)
    page.insert_text((44, 78), "Question Id.", fontsize=9)
    page.insert_text((327, 78), "Question Id.", fontsize=9)
    y = 98.0
    for q1, k1, q2, k2 in rows:
        page.insert_text((35, y), q1, fontsize=9)
        page.insert_text((119, y), k1, fontsize=9)
        if q2:
            page.insert_text((318, y), q2, fontsize=9)
            page.insert_text((402, y), k2, fontsize=9)
        y += 16
    doc.save(str(path))


def test_option_id_keys_with_eleven_and_thirteen_digit_ids(tmp_path: Path) -> None:
    pdf = tmp_path / "k.pdf"
    _key_pdf(pdf, "Exam Date: 06-06-2026 (First) Subject : 322 - Physics", [
        ("29472616449", "29472664043", "29472616496", "29472664221,29472664223"),
        ("226895775883", "2268953008530", "226895775891", "Drop"),
    ])
    rows = {r.external_question_id: r for r in parse_cuet_final_key(pdf)}
    assert set(rows) == {"29472616449", "29472616496", "226895775883", "226895775891"}
    r = rows["29472616496"]
    assert (r.exam_date, r.shift, r.subject_code, r.subject_name) == ("2026-06-06", 1, "322", "Physics")
    assert r.raw_answer == "29472664221,29472664223"
    assert rows["29472616449"].raw_answer == "29472664043"
    assert rows["226895775891"].raw_answer == "Drop"


def test_position_keys_and_language_only_rows(tmp_path: Path) -> None:
    pdf = tmp_path / "k.pdf"
    _key_pdf(pdf, "Exam Date:13.05.2025 (First ) Subject :306 - Chemistry", [
        ("226895668074", "3", "226895668122", "1,4"),
        ("226895668075", "1(Kannada)", "226895668123", "Drop(Bengali)"),
    ])
    rows = parse_cuet_final_key(pdf)
    assert [(r.external_question_id, r.raw_answer) for r in rows] == [("226895668074", "3"), ("226895668122", "1,4")]
    assert rows[0].exam_date == "2025-05-13" and rows[0].subject_code == "306"


def test_2024_header_without_shift(tmp_path: Path) -> None:
    pdf = tmp_path / "k.pdf"
    _key_pdf(pdf, "Exam Date : 19.07.2024 Subject :306 - Chemistry", [("1555063946", "1", "", "")])
    rows = parse_cuet_final_key(pdf)
    assert [(r.external_question_id, r.raw_answer, r.shift) for r in rows] == [("1555063946", "1", None)]
    assert cuet_paper_slug("2024-07-19", None, "chemistry") == "cuet-ug-2024-07-19-chemistry"
    assert cuet_paper_slug("2026-05-24", 1, "chemistry") == "cuet-ug-2026-05-24-shift-1-chemistry"


def test_normalize_never_guesses() -> None:
    ids = ["11", "12", "13", "14"]
    assert normalize_cuet_answer("3", ids) == {"kind": "EXTERNAL_OPTION_IDS", "ids": ["13"]}
    assert normalize_cuet_answer("1,4", ids) == {"kind": "EXTERNAL_OPTION_IDS", "ids": ["11", "14"]}
    big = ["2268953008530", "2268953008531", "2268953008532", "2268953008533"]
    assert normalize_cuet_answer("2268953008531", big) == {"kind": "EXTERNAL_OPTION_IDS", "ids": ["2268953008531"]}
    assert normalize_cuet_answer("2268953008599", big) == {"kind": "DROPPED"}  # not this question's option
    assert normalize_cuet_answer("Drop", big) == {"kind": "DROPPED"}
    assert normalize_cuet_answer("2", ["11", "12"]) == {"kind": "DROPPED"}  # position without four options
    assert normalize_cuet_answer("", ids) == {"kind": "DROPPED"}


def test_versions_that_disagree_are_dropped() -> None:
    def row(raw: str) -> CuetKeyRow:
        return CuetKeyRow("2024-05-21", None, "302", "Agriculture", "1", raw)

    assert key_by_question([row("4"), row("4")])["1"].raw_answer == "4"
    assert key_by_question([row("2"), row("Drop"), row("2")])["1"].raw_answer == "Drop"


def test_manifest_entry_carries_subject_and_expected_questions() -> None:
    import pytest
    from pydantic import ValidationError

    from pxw.common.models import PaperIn
    from pxw.fetch.fetcher import ManifestEntry

    e = ManifestEntry(source="NTA_MIRROR", url="https://cdn-images.prepp.in/x.pdf", paper_slug="cuet-ug-2026-05-24-shift-1-chemistry",
                      year=2026, exam="cuet-ug", layout="nta_cbt_scan", subject="CHEMISTRY", expected_questions=50)
    assert (e.subject, e.expected_questions) == ("CHEMISTRY", 50)
    assert ManifestEntry(source="NTA", url="u", paper_slug="p", year=2026).expected_questions is None
    with pytest.raises(ValidationError):
        ManifestEntry(source="NTA", url="u", paper_slug="p", year=2026, expected_questions=0)
    assert PaperIn(slug="p", title="t", year=2026, expected_questions=50).expected_questions == 50
