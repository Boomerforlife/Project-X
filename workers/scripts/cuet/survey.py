"""Structure pass over every downloaded CUET paper: question ids, option ids, image counts. Resumable."""
import json
import os
import sys
import time
from multiprocessing import Pool
from pathlib import Path

OUT = Path(sys.argv[2])
# SURVEY_PAGES=N reads only the first N pages: enough question ids to identify
# the paper from NTA's key. A full survey also measures completeness; a sample leaves that to the check after extraction.
PAGES = int(os.environ.get("SURVEY_PAGES", "0"))


def one(pdf: str) -> str:
    import pymupdf

    from pxw.extraction.nta_cbt_image import strip_mirror_marks
    from pxw.extraction.nta_cbt_scan import parse_scan
    from pxw.ocr.chain import OcrChain
    from pxw.ocr.rapid import RapidOcrEngine
    from pxw.pipeline.process_document import _ocr_lines

    out = OUT / (Path(pdf).stem + ".json")
    if out.exists():
        return f"skip {out.name}"
    t0 = time.time()
    chain = OcrChain([RapidOcrEngine()])
    try:
        with pymupdf.open(pdf) as full:
            meta = full.metadata.get("title")
            # The mirror's watermark is found on the whole paper (it repeats on 5+ pages); a sample then reads only its
            # first pages. Finding it on the sample alone would mask the watermark as content and cut the headers.
            marks = strip_mirror_marks(full)
            doc = [full[i] for i in range(PAGES)] if PAGES and full.page_count > PAGES else full
            groups, passages, stats = parse_scan(doc, frozenset(marks.pop("xrefs")), _ocr_lines(chain))
            res = {"pdf": pdf, "title": meta, "pages": full.page_count, "sample": bool(PAGES) and full.page_count > PAGES, "marks": marks, "stats": stats,
                   "passages": {k: [p.first, p.last, len(p.versions), sum(len(v.rects) for v in p.versions)] for k, p in passages.items()},
                   "questions": [{"qid": v[0].qid, "number": v[0].number, "versions": len(v), "images": [len(x.rects) for x in v],
                                  "options": v[0].option_ids, "passage": v[0].passage} for v in groups],
                   "seconds": round(time.time() - t0)}
    except Exception as e:  # noqa: BLE001
        res = {"pdf": pdf, "error": f"{type(e).__name__}: {e}"}
    out.write_text(json.dumps(res))
    return f"{out.name} {len(res.get('questions', []))}q {res.get('seconds')}s {res.get('error', '')}"


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    pdfs = sorted(str(p) for p in Path(sys.argv[1]).glob("*.pdf"))
    with Pool(int(sys.argv[3])) as pool:
        for line in pool.imap_unordered(one, pdfs):
            print(line, flush=True)
