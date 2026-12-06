"""NTA 'CUET (UG) <year> : Final Answer Keys' PDFs: QUESTION ID -> KEY tables, one subject and shift per page.

Layout (2024-2026): every page starts with "Exam Date: 13.05.2025 (First)" (or 11-05-2026) and "Subject : 101 - English"
(NTA's three-digit subject code; 2024 prints no shift), then rows holding up to two QUESTION ID / KEY pairs. The key is
- 2026: the correct option's NTA option id (13 digits), several ids when more than one option was accepted;
- 2024-2025: the correct option's position, 1-4 ("1,4" when two were accepted);
- a word such as "Drop" / "Bonus" when the question was dropped.

Parsing is positional (words grouped into rows by y; a word under a "Question Id." header is a question id and the words
up to the next question id are its key; ids are 11-13 digits depending on the shift, so length cannot tell them apart), so it does not depend on the order of the PDF's text layer. Question ids are unique
across NTA's papers, so a key row is matched to our questions by id alone; the date, shift and subject printed above it
describe the paper it belongs to (used to name and check papers, never to guess an answer).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

DATE = re.compile(r"Date\s*:\s*(\d{2})[./-](\d{2})[./-](\d{4})", re.IGNORECASE)
SHIFT = re.compile(r"\(\s*(First|Second|Third|Fourth)\s*\)", re.IGNORECASE)
SUBJECT = re.compile(r"Subject\s*:\s*(\d{3})\s*-\s*(.+?)\s*$", re.IGNORECASE)
ID = re.compile(r"^\d{6,15},?$")
OPTION_ID = re.compile(r"^\d{6,15}$")
# "1(Kannada)", "Drop(Bengali)": the answer for one regional-language version only. We keep the English version, whose
# key is the row without a language.
LANGUAGE_ONLY = re.compile(r"\(\s*[A-Za-z]+\s*\)\s*$")
QID_SLACK = 30.0  # how far left of its "Question" header a question id may start
POSITION = re.compile(r"^[1-4]$")
DROPPED = re.compile(r"^(drop|dropped|bonus|deleted|cancel)", re.IGNORECASE)
SHIFTS = {"first": 1, "second": 2, "third": 3, "fourth": 4}
ROW = 3.0  # pt


@dataclass
class CuetKeyRow:
    exam_date: str  # YYYY-MM-DD
    shift: int | None  # 2024 keys print no shift
    subject_code: str  # NTA's three-digit subject code, e.g. "306"
    subject_name: str
    external_question_id: str
    raw_answer: str


def parse_cuet_final_key(pdf_path: str | Path) -> list[CuetKeyRow]:
    import pymupdf

    rows: list[CuetKeyRow] = []
    with pymupdf.open(str(pdf_path)) as doc:
        for page in doc:
            date = shift = code = name = None
            lines: list[list[tuple[float, float, str]]] = []
            for w in sorted(page.get_text("words"), key=lambda w: ((w[1] + w[3]) / 2, w[0])):
                cy = (w[1] + w[3]) / 2
                if lines and abs(cy - lines[-1][0][0]) <= ROW:
                    lines[-1].append((cy, w[0], w[4]))
                else:
                    lines.append([(cy, w[0], w[4])])
            qcols: list[float] = []
            for line in lines:
                ws = sorted(line, key=lambda r: r[1])
                words = [t for _cy, _x, t in ws]
                text = " ".join(words)
                if m := DATE.search(text):
                    date = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
                if m := SHIFT.search(text):
                    shift = SHIFTS[m.group(1).lower()]
                if m := SUBJECT.search(text):
                    code, name = m.group(1), m.group(2)
                if "Question" in words and not qcols:
                    qcols = [x for _cy, x, t in ws if t == "Question"]
                    continue
                if date is None or code is None or not qcols:
                    continue
                qid: str | None = None
                ans: list[str] = []
                for _cy, x, t in ws + [(0.0, -1.0, "")]:
                    starts = t != "" and ID.match(t) and any(c - QID_SLACK <= x <= c + 4 for c in qcols)
                    if t == "" or starts:
                        if qid is not None:
                            raw = "".join(a for a in ans if not a.isalpha() or DROPPED.match(a))
                            # a language word beside the key (2024's Language column) marks a regional-language row
                            lang = any(a.isalpha() and not DROPPED.match(a) for a in ans)
                            if not lang and not LANGUAGE_ONLY.search(raw):
                                rows.append(CuetKeyRow(date, shift, code, name or "", qid, raw))
                        qid, ans = (t.rstrip(","), []) if t else (None, [])
                    elif qid is not None:
                        ans.append(t)
    return rows


def normalize_cuet_answer(raw: str, option_ids: list[str]) -> dict[str, Any]:
    """Map a key cell to the OfficialAnswer shape used by link_official_answer_keys. `option_ids` are the question's
    own NTA option ids in printed order (1-4). Anything unreadable is DROPPED, never guessed."""
    parts = [p for p in re.split(r"[,\s/]+", raw.strip()) if p]
    if not parts or DROPPED.match(parts[0]):
        return {"kind": "DROPPED"}
    if all(OPTION_ID.match(p) for p in parts):
        return {"kind": "EXTERNAL_OPTION_IDS", "ids": parts} if all(p in option_ids for p in parts) else {"kind": "DROPPED"}
    if all(POSITION.match(p) for p in parts) and len(option_ids) == 4:
        return {"kind": "EXTERNAL_OPTION_IDS", "ids": [option_ids[int(p) - 1] for p in parts]}
    return {"kind": "DROPPED"}


def cuet_paper_slug(exam_date: str, shift: int | None, segment: str) -> str:
    """cuet-ug-2026-05-24-shift-1-chemistry: the JEE convention plus the subject (a CUET shift has many papers)."""
    return f"cuet-ug-{exam_date}-shift-{shift}-{segment}" if shift else f"cuet-ug-{exam_date}-{segment}"


def key_by_question(rows: list[CuetKeyRow]) -> dict[str, CuetKeyRow]:
    """One row per question id. NTA's 2024 key lists every medium of a question separately; when the versions agree that
    is the key, when they disagree (one medium dropped, or different keys) the question is treated as dropped: we can't
    tell which row is the English version, and an answer is never guessed."""
    out: dict[str, CuetKeyRow] = {}
    for r in rows:
        prev = out.get(r.external_question_id)
        if prev is None:
            out[r.external_question_id] = r
        elif prev.raw_answer.replace(" ", "") != r.raw_answer.replace(" ", ""):
            out[r.external_question_id] = CuetKeyRow(prev.exam_date, prev.shift, prev.subject_code, prev.subject_name,
                                                     prev.external_question_id, "Drop")
    return out
