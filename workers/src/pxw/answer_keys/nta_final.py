"""NTA 'Final Answer Key' PDFs (JEE Main CBT): QUESTION ID -> CORRECT OPTION ID tables, per exam date and shift.

Layout (2025-2026): each page starts with "Exam Date : 02.04.2026", "Exam Shift : First|Second", then subject headings
"( MATHEMATICS )" and a table with up to three QUESTION ID / CORRECT OPTION ID column pairs per row. The answer cell is
an option id for MCQs (several ids if more than one option was accepted), a number for numerical questions, or a word
such as "Drop" / "Bonus" when the question was dropped.

Parsing is positional (words grouped into rows by y, cells paired left to right) so it doesn't depend on the order in
which the PDF text layer lists the three columns.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

DATE = re.compile(r"Exam Date\s*:\s*(\d{2})[./-](\d{2})[./-](\d{4})")  # 24.02.2021, 27-01-2024
SHIFT = re.compile(r"(?:Exam\s+)?Shift\s*:\s*(First|Second|1|2)", re.IGNORECASE)  # 2019/2025 print "Shift : First"
SUBJECT = re.compile(r"\(\s*(MATHEMATICS|PHYSICS|CHEMISTRY)\s*\)", re.IGNORECASE)
QID = re.compile(r"^\d{6,14}$")
NUMBER = re.compile(r"^-?\d+(\.\d+)?$")
MULTI_ID = re.compile(r"^\d{6,14}(,\s*\d{6,14})+,?$")  # more than one accepted option
QID_SLACK = 30  # how far left of its "QUESTION" header a question id may start
RANGE = re.compile(r"^\s*(-?\d+(?:\.\d+)?)\s*to\s*(-?\d+(?:\.\d+)?)\s*$", re.IGNORECASE)  # "189000.00 to 189000.00"
DROPPED = re.compile(r"^(drop|dropped|bonus|deleted|cancel)", re.IGNORECASE)


@dataclass
class KeyRow:
    exam_date: str  # YYYY-MM-DD
    shift: int
    subject: str | None
    external_question_id: str
    raw_answer: str


def _shift(v: str) -> int:
    return 1 if v.lower() in {"first", "1"} else 2


def parse_nta_final_key(pdf_path: str | Path, qid_pattern: re.Pattern[str] = QID) -> list[KeyRow]:
    """qid_pattern: how question ids look in this key (2022 item codes can be as short as three digits)."""
    import pymupdf

    rows: list[KeyRow] = []
    last_cols: list[tuple[float, float]] = []
    with pymupdf.open(str(pdf_path)) as doc:
        for page in doc:
            text = page.get_text("text")
            m_date = DATE.search(text)
            m_shift = SHIFT.search(text)
            if not (m_date and m_shift):
                continue
            date = f"{m_date.group(3)}-{m_date.group(2)}-{m_date.group(1)}"
            shift = _shift(m_shift.group(1))
            # Subject headings with their y position, so each cell takes the nearest heading above it.
            subjects: list[tuple[float, str]] = []
            for b in page.get_text("dict")["blocks"]:
                for ln in b.get("lines", []):
                    t = "".join(s["text"] for s in ln["spans"])
                    m = SUBJECT.search(t)
                    if m:
                        subjects.append((ln["bbox"][1], m.group(1).upper()))
            subjects.sort()
            words = page.get_text("words")  # x0, y0, x1, y1, word, block, line, wordno
            # Column layout from the headers: "QUESTION ID" starts each id column, "CORRECT OPTION ID" each answer column.
            # Every answer is read from its own column, whatever it contains (an id, a number, or words such as
            # "Any non-negative Integer"), so one unusual cell can never shift the pairs that follow it.
            # Only the header row counts: the 2021 keys also print "QUESTION" in their footer.
            correct_y = [w[1] for w in words if w[4].upper() == "CORRECT"]
            header_y = min(correct_y) if correct_y else None
            def in_header(w: Any, hy: float | None = header_y) -> bool:
                return hy is not None and abs(w[1] - hy) < 6
            qcols = sorted(w[0] for w in words if w[4].upper() == "QUESTION" and in_header(w))
            acols = sorted(w[0] for w in words if w[4].upper() == "CORRECT" and in_header(w))
            if qcols and len(qcols) == len(acols):
                cols = list(zip(qcols, acols, strict=True))
            elif last_cols:
                cols = last_cols
            else:
                continue
            last_cols = cols
            header_bottom = max((w[3] for w in words if w[4].upper() in {"QUESTION", "CORRECT"} and in_header(w)), default=0.0)
            body = sorted((w for w in words if w[1] >= header_bottom - 1), key=lambda w: ((w[1] + w[3]) / 2, w[0]))
            grouped: list[list[Any]] = []
            for w in body:
                cy = (w[1] + w[3]) / 2
                if grouped and abs(cy - (grouped[-1][0][1] + grouped[-1][0][3]) / 2) <= 3:
                    grouped[-1].append(w)
                else:
                    grouped.append([w])
            for ri, r in enumerate(grouped):
                # Each column's question id, found first so an answer cell can stop where the next id begins: in 2025
                # keys an id starts ~17pt left of its "QUESTION" header, which a fixed offset cut into.
                def qid_of(k: int, r: list[Any] = r, cols: list[tuple[float, float]] = cols) -> Any | None:
                    qx, ax = cols[k]
                    hits = [w for w in r if qx - QID_SLACK <= w[0] < (qx + ax) / 2 and qid_pattern.match(w[4])]
                    return hits[0] if len(hits) == 1 else None
                for k, (qx, ax) in enumerate(cols):
                    nxt = cols[k + 1][0] if k + 1 < len(cols) else float("inf")
                    nxt_qid = qid_of(k + 1) if k + 1 < len(cols) else None
                    end = min(nxt - 15, nxt_qid[0]) if nxt_qid is not None else nxt - 15
                    # Split each pair at the midpoint of its two headers: in 2024 keys the answer column starts left of
                    # its "CORRECT" header, inside a window keyed to the header itself.
                    mid = (qx + ax) / 2
                    q = qid_of(k)
                    qid_words = [q] if q is not None else []
                    ans_words = sorted((w for w in r if mid <= w[0] < end), key=lambda w: w[0])
                    if len(qid_words) != 1 or not ans_words:
                        continue
                    if ans_words[-1][4].lower() == "to":
                        # A range wrapped onto the next line ("189000.00 to" / "190000.00"): take the upper bound from
                        # the same answer cell just below (other columns' rows may sit in between), stopping at the
                        # next question of this column.
                        y0 = (ans_words[-1][1] + ans_words[-1][3]) / 2
                        for below in grouped[ri + 1 : ri + 4]:
                            if (below[0][1] + below[0][3]) / 2 - y0 > 22 or any(qx - QID_SLACK <= w[0] < mid and qid_pattern.match(w[4]) for w in below):
                                break
                            nums = sorted((w for w in below if mid <= w[0] < end and NUMBER.match(w[4])), key=lambda w: w[0])
                            if nums:
                                ans_words += nums
                                break
                    y = (qid_words[0][1] + qid_words[0][3]) / 2
                    subj = next((s for sy, s in reversed(subjects) if sy <= y), None)
                    rows.append(KeyRow(date, shift, subj, qid_words[0][4], " ".join(w[4] for w in ans_words)))
    return rows


SITE_STAMP = re.compile(r"[a-z]{3,}\.[a-z]", re.IGNORECASE)


def refuse_stamped_key(rows: list[KeyRow]) -> None:
    """Some copies of NTA's keys carry the hosting site's address across the page. It runs into the answer cells ("16
    example.com") and can also shift neighbouring answers, so no answer in such a file can be relied on."""
    hit = [r for r in rows if SITE_STAMP.search(r.raw_answer)]
    if hit:
        raise ValueError(
            f"answer key is stamped with a site address in {len(hit)} cells (first: {hit[0].external_question_id} "
            f"{hit[0].raw_answer!r}); use a clean copy"
        )


def normalize_answer(raw: str, option_ids: set[str] | None) -> dict[str, Any]:
    """Map a raw cell to the OfficialAnswer shape used by link_official_answer_keys."""
    parts = [p for p in re.split(r"[,\s/]+", raw.strip()) if p]
    if not parts or DROPPED.match(parts[0]):
        return {"kind": "DROPPED"}
    if option_ids is not None:
        # Multiple-choice: only this question's own option ids count; anything else is unreadable, never a number.
        if all(p in option_ids for p in parts):
            return {"kind": "EXTERNAL_OPTION_IDS", "ids": parts}
        return {"kind": "DROPPED"}
    m = RANGE.match(raw)
    if m:  # an accepted numeric range (2020 keys)
        lo, hi = sorted((m.group(1), m.group(2)), key=float)
        return {"kind": "NUMERIC", "accepted_ranges": [{"min": lo, "max": hi}]}
    values = [p for p in parts if p.lower() not in {"or", "and"}]
    if values and all(NUMBER.match(v) for v in values):
        # "41 or 42": every listed value is accepted.
        return {"kind": "NUMERIC", "accepted_ranges": [{"min": v, "max": v} for v in values]}
    return {"kind": "DROPPED"}  # unreadable: never guess an answer


ITEM_CODE = re.compile(r"^\d{3,14}$")  # 2022 keys: "131", "101601"
LABELS = {"A": "A", "B": "B", "C": "C", "D": "D", "1": "A", "2": "B", "3": "C", "4": "D"}


def normalize_label_answer(raw: str, multiple_choice: bool) -> dict[str, Any]:
    """2022 keys name the correct option by its letter (June: "C") or position (July: "2" = B), "1 or 4" when two were
    accepted. Whether a digit is an option or a value depends on the question, so the caller says which it is."""
    if not multiple_choice:
        return normalize_answer(raw, None)
    parts = [p for p in re.split(r"[,\s/]+", raw.strip().upper()) if p and p not in {"OR", "AND"}]
    if parts and all(p in LABELS for p in parts):
        return {"kind": "OPTION_LABELS", "labels": sorted({LABELS[p] for p in parts})}
    return {"kind": "DROPPED"}  # dropped by NTA, or unreadable: never guess an answer


def paper_slug(exam: str, exam_date: str, shift: int) -> str:
    """Same convention as workers/manifests: jee-main-2026-04-02-shift-1."""
    return f"{exam}-{exam_date}-shift-{shift}"
