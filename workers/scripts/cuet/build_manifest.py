"""Build the CUET UG question-paper manifest from a structure survey (scripts/cuet/survey.py) and NTA's final keys.

A downloaded paper is listed only when NTA's own key identifies it: at least 90% of the question ids we read must
belong to one key paper (exam date, shift, subject), and we must have read at least 90% of that key paper's questions.
Its date, shift and subject then come from the key, never from the mirror's file name. Papers of subjects that are not
in CUET UG's current 37 are left out, and two files of the same key paper are listed once. Papers before FIRST_YEAR
are left out (their pattern differs: see below).

A sampled survey (SURVEY_PAGES) cannot measure completeness: those papers are listed on identity alone (at least
MIN_SAMPLE ids read, 90% of them in one key paper). Every entry carries `expected_questions`, the key paper's question
count; it is stored on the paper, and the API lists a full paper only when 90% of them are published, so a copy that
lost pages is never offered as complete.

usage: python scripts/cuet/build_manifest.py <survey dir> <urls.tsv> <out manifest> <key.pdf> [<key.pdf> ...]
urls.tsv: "<year>\t<n>\t<url>" lines; the survey JSON for <year>-<n>.pdf is <survey dir>/<year>-<n>.json.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path

from pxw.answer_keys.cuet_final import cuet_paper_slug, key_by_question, parse_cuet_final_key

# NTA subject code -> (subjects.code, URL segment, short name). Mirrors supabase/migrations/0035_cuet_ug_syllabus.sql.
SUBJECTS = {
    "101": ("ENGLISH", "english", "English"), "102": ("HINDI", "hindi", "Hindi"),
    "103": ("ASSAMESE", "assamese", "Assamese"), "104": ("BENGALI", "bengali", "Bengali"),
    "105": ("GUJARATI", "gujarati", "Gujarati"), "106": ("KANNADA", "kannada", "Kannada"),
    "107": ("MALAYALAM", "malayalam", "Malayalam"), "108": ("MARATHI", "marathi", "Marathi"),
    "109": ("ODIA", "odia", "Odia"), "110": ("PUNJABI", "punjabi", "Punjabi"), "111": ("TAMIL", "tamil", "Tamil"),
    "112": ("TELUGU", "telugu", "Telugu"), "113": ("URDU", "urdu", "Urdu"),
    "301": ("ACCOUNTANCY", "accountancy", "Accountancy"), "302": ("AGRICULTURE", "agriculture", "Agriculture"),
    "303": ("ANTHROPOLOGY", "anthropology", "Anthropology"), "304": ("BIOLOGY", "biology", "Biology"),
    "305": ("BUSINESS_STUDIES", "business-studies", "Business Studies"), "306": ("CHEMISTRY", "chemistry", "Chemistry"),
    "307": ("ENVIRONMENTAL_SCIENCE", "environmental-science", "Environmental Science"),
    "308": ("COMPUTER_SCIENCE", "computer-science", "Computer Science"), "309": ("ECONOMICS", "economics", "Economics"),
    "312": ("FINE_ARTS", "fine-arts", "Fine Arts"), "313": ("GEOGRAPHY", "geography", "Geography"),
    "314": ("HISTORY", "history", "History"), "315": ("HOME_SCIENCE", "home-science", "Home Science"),
    "316": ("KNOWLEDGE_TRADITIONS_INDIA", "knowledge-traditions-india", "Knowledge Tradition and Practices of India"),
    "318": ("MASS_MEDIA", "mass-media", "Mass Media"), "319": ("MATHEMATICS", "mathematics", "Mathematics"),
    "320": ("PERFORMING_ARTS", "performing-arts", "Performing Arts"),
    "321": ("PHYSICAL_EDUCATION", "physical-education", "Physical Education"), "322": ("PHYSICS", "physics", "Physics"),
    "323": ("POLITICAL_SCIENCE", "political-science", "Political Science"),
    "324": ("PSYCHOLOGY", "psychology", "Psychology"), "325": ("SANSKRIT", "sanskrit", "Sanskrit"),
    "326": ("SOCIOLOGY", "sociology", "Sociology"), "501": ("GENERAL_APTITUDE_TEST", "general-aptitude-test", "General Aptitude Test"),
}
SHARE = 0.9
# Sessions follow the 2025+ pattern (50 compulsory questions, 60 minutes, +5/-1). CUET 2024 let candidates choose 40 of
# 50 in 45 minutes for most papers; its papers are left out until that rule is modelled, rather than practised wrongly.
FIRST_YEAR = 2025
MIN_SAMPLE = 1


def main(survey: Path, urls: Path, out: Path, key_pdfs: list[str]) -> None:
    rows = {}
    for k in key_pdfs:
        rows.update(key_by_question(parse_cuet_final_key(k)))
    per_key_paper = Counter((r.exam_date, r.shift, r.subject_code) for r in rows.values())
    entries, report, seen = [], [], {}
    for line in urls.read_text(encoding="utf-8").splitlines():
        year, n, url = line.split("\t")
        name = f"{year}-{n}"
        f = survey / f"{name}.json"
        if not f.exists():
            report.append((name, "not surveyed"))
            continue
        s = json.loads(f.read_text(encoding="utf-8"))
        # readable: its image, and four option ids (2025+) or none at all (2024 re-test: options by position). A sample
        # only identifies the paper, so any question id read counts (the last question of a sample is often cut off).
        sample = bool(s.get("sample"))
        qs = [q for q in s.get("questions", []) if sample or (len(q["options"]) in (0, 4) and any(q["images"]))]
        hits = Counter((rows[q["qid"]].exam_date, rows[q["qid"]].shift, rows[q["qid"]].subject_code) for q in qs if q["qid"] in rows)
        if not qs or not hits:
            report.append((name, f"no key match ({len(qs)} questions read{', ' + s['error'] if 'error' in s else ''})"))
            continue
        (d, shift, code), n_hit = hits.most_common(1)[0]
        own, total = n_hit / len(qs), per_key_paper[(d, shift, code)]
        if own < SHARE or (sample and n_hit < MIN_SAMPLE) or (not sample and n_hit < SHARE * total):
            report.append((name, f"weak match {n_hit}/{len(qs)} read, key paper has {total}"))
            continue
        if code not in SUBJECTS:
            report.append((name, f"subject {code} ({rows[next(q['qid'] for q in qs if q['qid'] in rows)].subject_name}) not in CUET UG's 37"))
            continue
        if int(d[:4]) < FIRST_YEAR:
            report.append((name, f"{d}: 2024 pattern (most papers 40 of 50 in 45 min) is not modelled; not listed"))
            continue
        subject, segment, label = SUBJECTS[code]
        slug = cuet_paper_slug(d, shift, segment)
        if slug in seen:
            report.append((name, f"same paper as {seen[slug]}"))
            continue
        seen[slug] = name
        when = date.fromisoformat(d)
        entries.append({
            "source": "NTA_MIRROR", "url": url, "kind": "QUESTION_PAPER", "paper_slug": slug,
            "paper_title": f"CUET UG {when.year} {label} ({when.day} {when.strftime('%b')} {when.year}{f', Shift {shift}' if shift else ''})",
            "year": when.year, "exam": "cuet-ug", "exam_date": d, "shift": shift, "paper_code": f"CUET-{code}",
            "layout": "nta_cbt_scan", "subject": subject, "expected_questions": total,
        })
        report.append((name, f"OK {slug}: {n_hit}/{len(qs)} read{' (sample)' if sample else ''}, key paper has {total}"))
    out.write_text(json.dumps({
        "_comment": "CUET UG papers re-hosted unchanged by a mirror (NTA does not publish CUET papers itself). Each was "
                    "identified by NTA's own final answer key (question ids); built by scripts/cuet/build_manifest.py.",
        "allowed_hosts": {"NTA_MIRROR": ["cdn-images.prepp.in"]},
        "entries": sorted(entries, key=lambda e: (e["exam_date"], e["shift"] or 0, e["paper_slug"])),
    }, indent=2) + "\n", encoding="utf-8")
    for name, why in report:
        print(f"{name}\t{why}")
    print(f"\n{len(entries)} papers listed, by year: {dict(Counter(e['year'] for e in entries))}")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4:])
