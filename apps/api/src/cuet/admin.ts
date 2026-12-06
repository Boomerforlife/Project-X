import { createHash, randomUUID } from 'node:crypto';
import type {
  CuetAdminMock,
  CuetAdminOverview,
  CuetAdminSubject,
  CuetCreateMockBody,
  CuetCreateSubjectBody,
  CuetPatchSubjectBody,
  CuetQuestionImportBody,
  CuetQuestionImportResult,
  CuetSyllabusImportBody,
} from '@projectx/contracts';
import type { Db, SqlTx } from '@projectx/db';
import { ApiError, notFound, validation } from '../lib/errors';
import { iso, isoOrNull } from '../lib/http';
import { LISTED_Q, MOCK_SQL, SUBJECT_SQL, contentStatus, cuetExam, pattern, toMock, toSummary, type MockRow, type SubjectRow } from './service';

/**
 * CUET administration. Every route is guarded server-side (reviewer for reads, admin for writes; routes.ts). Writes are
 * additive and reversible: syllabus re-imports deactivate units instead of deleting them; questions are imported as
 * DRAFT + HUMAN_REVIEW_REQUIRED with a PENDING solution, and go live only through the existing review endpoints
 * (POST /admin/questions/{id}/approve, /publish), which the database publication guard re-checks.
 */

type Tx = SqlTx;
const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
async function rows<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await tx.query<T>(sql, params)).rows;
}
async function one<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T | null> {
  return (await tx.query<T>(sql, params)).rows[0] ?? null;
}

export interface Actor {
  userId: string;
  requestId?: string | undefined;
  ipHash?: string | undefined;
}
async function audit(tx: Tx, a: Actor, action: string, entityType: string, entityId: string | null, details: Record<string, unknown>) {
  await tx.query(
    `insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, request_id, ip_hash, details)
     values ($1, 'ADMIN', $2, $3, $4, $5, $6, $7::jsonb)`,
    [a.userId, action, entityType, entityId, a.requestId ?? null, a.ipHash ?? null, JSON.stringify(details)],
  );
}

export const segmentOf = (s: string, max = 60): string =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');

// ---------------------------------------------------------------------------------------------------------- overview
export async function adminOverview(db: Db, now: Date): Promise<CuetAdminOverview> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const p = await pattern(tx, exam.id);
    const qpt = p?.questions_per_test ?? 50;
    const subj = await rows<
      SubjectRow & { sort_order: number; draft: string; awaiting: string; disputed: string; draft_mocks: string; selected_by: string; versions: string }
    >(
      tx,
      `select x.*,
              (select count(*) from public.questions q where q.subject_id = x.id and q.publication_status = 'DRAFT') as draft,
              (select count(*) from public.questions q where q.subject_id = x.id and q.publication_status = 'DRAFT'
                  and q.verification_status in ('PENDING', 'AUTOMATED_CHECKS_PASSED', 'HUMAN_REVIEW_REQUIRED')) as awaiting,
              (select count(*) from public.questions q where q.subject_id = x.id and q.verification_status = 'DISPUTED') as disputed,
              (select count(*) from public.mock_tests m where m.subject_id = x.id and m.publication_status = 'DRAFT') as draft_mocks,
              (select count(*) from public.user_exam_subjects u where u.subject_id = x.id) as selected_by,
              (select count(*) from public.syllabus_versions v where v.subject_id = x.id) as versions
         from (${SUBJECT_SQL}) x join public.subjects s2 on s2.id = x.id order by s2.sort_order, x.name`,
      [exam.id],
    );
    const subjects: CuetAdminSubject[] = subj.map((r) => ({
      ...toSummary(r, qpt),
      is_active: r.is_active,
      draft_questions: num(r.draft),
      awaiting_verification: num(r.awaiting),
      disputed: num(r.disputed),
      draft_mocks: num(r.draft_mocks),
      selected_by: num(r.selected_by),
      syllabus_versions: num(r.versions),
    }));
    // A CUET student: selected a CUET subject or has a CUET session.
    const users = await one<{ total: string; a7: string; a30: string; plus: string; paid_after: string }>(
      tx,
      `with cu as (
         select user_id, min(at) as first_at from (
           select user_id, created_at as at from public.user_exam_subjects where exam_id = $1
           union all select user_id, started_at from public.practice_sessions where exam_id = $1) z
         group by user_id)
       select count(*) as total,
              count(*) filter (where exists (select 1 from public.attempts a where a.user_id = cu.user_id and a.exam_id = $1
                                              and a.submitted_at > $2::timestamptz - interval '7 days')) as a7,
              count(*) filter (where exists (select 1 from public.attempts a where a.user_id = cu.user_id and a.exam_id = $1
                                              and a.submitted_at > $2::timestamptz - interval '30 days')) as a30,
              count(*) filter (where exists (select 1 from public.billing_entitlements e where e.user_id = cu.user_id
                                              and e.revoked_at is null and e.product_family = 'STUDENT'
                                              and e.starts_at <= $2::timestamptz and e.ends_at > $2::timestamptz)) as plus,
              count(*) filter (where exists (select 1 from public.billing_orders o where o.user_id = cu.user_id
                                              and o.status in ('PAID', 'REFUNDED') and o.paid_at > cu.first_at)) as paid_after
         from cu`,
      [exam.id, now.toISOString()],
    );
    const act = await one<{ total: string; a7: string; correct: string; mocks: string; mocks_done: string }>(
      tx,
      `select (select count(*) from public.attempts where exam_id = $1) as total,
              (select count(*) from public.attempts where exam_id = $1 and submitted_at > $2::timestamptz - interval '7 days') as a7,
              (select count(*) from public.attempts where exam_id = $1 and is_correct) as correct,
              (select count(*) from public.practice_sessions where exam_id = $1 and mock_test_id is not null) as mocks,
              (select count(*) from public.practice_sessions where exam_id = $1 and mock_test_id is not null and status = 'COMPLETED') as mocks_done`,
      [exam.id, now.toISOString()],
    );
    const mocks = await one<{ pub: string; draft: string }>(
      tx,
      `select count(*) filter (where publication_status = 'PUBLISHED') as pub, count(*) filter (where publication_status = 'DRAFT') as draft
         from public.mock_tests where exam_id = $1`,
      [exam.id],
    );
    const active = subjects.filter((s) => s.is_active);
    const total = num(act?.total);
    return {
      generated_at: now.toISOString(),
      users: { total: num(users?.total), active_7d: num(users?.a7), active_30d: num(users?.a30), plus: num(users?.plus), paid_after_cuet: num(users?.paid_after) },
      content: {
        subjects: active.length,
        subjects_ready: active.filter((s) => s.content_status === 'READY').length,
        subjects_in_progress: active.filter((s) => s.content_status === 'IN_PROGRESS').length,
        subjects_not_started: active.filter((s) => s.content_status === 'NOT_STARTED').length,
        published_questions: active.reduce((a, s) => a + s.published_questions, 0),
        draft_questions: subjects.reduce((a, s) => a + s.draft_questions, 0),
        awaiting_verification: subjects.reduce((a, s) => a + s.awaiting_verification, 0),
        published_mocks: num(mocks?.pub),
        draft_mocks: num(mocks?.draft),
        provisional_syllabi: active.filter((s) => s.syllabus?.provisional).length,
      },
      activity: {
        attempts_total: total,
        attempts_7d: num(act?.a7),
        accuracy: total ? num(act?.correct) / total : null,
        mock_sessions: num(act?.mocks),
        mock_sessions_completed: num(act?.mocks_done),
      },
      monitoring: {
        note:
          'Request volume, latency and error rates are not split by exam: every route (including /cuet/*) is in the main admin System & API tab and in Cloud Run logs.',
      },
      subjects,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------- subjects
export async function createSubject(db: Db, a: Actor, b: CuetCreateSubjectBody): Promise<{ segment: string }> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const code = b.segment.replace(/-/g, '_').toUpperCase().slice(0, 32);
    const sort = await one<{ n: number }>(tx, `select coalesce(max(sort_order), 0) + 1 as n from public.subjects where exam_id = $1`, [exam.id]);
    const ins = await one<{ id: string }>(
      tx,
      `insert into public.subjects (exam_id, code, slug, segment, name, is_active, sort_order, official_code, category, description)
       values ($1, $2, $3, $4, $5, true, $6, $7, $8, $9)
       on conflict do nothing returning id`,
      [exam.id, code, `${exam.slug}-${b.segment}`, b.segment, b.name, Number(sort?.n ?? 1), b.official_code, b.category, b.description ?? null],
    );
    if (!ins) throw new ApiError('CONFLICT', 'A subject with this segment or code already exists');
    await audit(tx, a, 'cuet.subject.create', 'subject', ins.id, { segment: b.segment, name: b.name });
    return { segment: b.segment };
  });
}

export async function patchSubject(db: Db, a: Actor, segment: string, b: CuetPatchSubjectBody): Promise<void> {
  await db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const s = await one<{ id: string }>(tx, `select id from public.subjects where exam_id = $1 and segment = $2`, [exam.id, segment]);
    if (!s) throw notFound('Subject');
    const sets: string[] = [];
    const params: unknown[] = [s.id];
    const add = (col: string, v: unknown) => {
      params.push(v);
      sets.push(`${col} = $${params.length}`);
    };
    if (b.name !== undefined) add('name', b.name);
    if (b.description !== undefined) add('description', b.description);
    if (b.official_code !== undefined) add('official_code', b.official_code);
    if (b.category !== undefined) add('category', b.category);
    if (b.is_active !== undefined) add('is_active', b.is_active);
    if (!sets.length) return;
    await tx.query(`update public.subjects set ${sets.join(', ')} where id = $1`, params);
    await audit(tx, a, 'cuet.subject.update', 'subject', s.id, { ...b });
  });
}

// ---------------------------------------------------------------------------------------------------------- syllabus
export async function importSyllabus(db: Db, a: Actor, segment: string, b: CuetSyllabusImportBody) {
  if (b.target_year < b.official_year) {
    throw validation('target_year cannot be before official_year', [{ path: 'target_year', message: 'must be >= official_year' }]);
  }
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const s = await one<{ id: string; slug: string }>(tx, `select id, slug from public.subjects where exam_id = $1 and segment = $2`, [exam.id, segment]);
    if (!s) throw notFound('Subject');
    const units = b.units.map((u) => ({ title: u.title.trim(), topics: u.topics.map((t) => t.trim()).filter(Boolean) }));
    const v = await one<{ id: string; is_provisional: boolean }>(
      tx,
      `insert into public.syllabus_versions (exam_id, subject_id, label, official_year, target_year, source_url, source_title, verified, notes, units, imported_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
       on conflict (subject_id, label) do update set official_year = excluded.official_year, target_year = excluded.target_year,
         source_url = excluded.source_url, source_title = excluded.source_title, verified = excluded.verified, notes = excluded.notes,
         units = excluded.units, imported_by = excluded.imported_by
       returning id, is_provisional`,
      [exam.id, s.id, b.label, b.official_year, b.target_year, b.source_url, b.source_title ?? null, b.verified, b.notes ?? null, JSON.stringify(units), a.userId],
    );
    let created = 0;
    let updated = 0;
    let topicsCreated = 0;
    let retired = 0;
    if (b.make_current) {
      await tx.query(`update public.subjects set current_syllabus_id = $2 where id = $1`, [s.id, v!.id]);
      const seen = new Set<string>();
      const keep: string[] = [];
      for (const [i, u] of units.entries()) {
        let seg = segmentOf(u.title) || `unit-${i + 1}`;
        for (let k = 2; seen.has(seg); k++) seg = `${segmentOf(u.title) || `unit-${i + 1}`}-${k}`;
        seen.add(seg);
        keep.push(seg);
        const ch = await one<{ id: string; inserted: boolean }>(
          tx,
          `insert into public.chapters (subject_id, slug, segment, name, unit_number, sort_order, is_active)
           values ($1, $2, $3, $4, $5, $5, true)
           on conflict (slug) do update set name = excluded.name, unit_number = excluded.unit_number, sort_order = excluded.sort_order, is_active = true
           returning id, (xmax = 0) as inserted`,
          [s.id, `${s.slug}-${seg}`, seg, u.title, i + 1],
        );
        if (ch!.inserted) created++;
        else updated++;
        const tSeen = new Set<string>();
        for (const [j, t] of u.topics.entries()) {
          let ts = segmentOf(t, 50) || `topic-${j + 1}`;
          for (let k = 2; tSeen.has(ts); k++) ts = `${segmentOf(t, 50) || `topic-${j + 1}`}-${k}`;
          tSeen.add(ts);
          const tr = await one<{ inserted: boolean }>(
            tx,
            `insert into public.topics (chapter_id, slug, segment, name, sort_order, is_active) values ($1, $2, $3, $4, $5, true)
             on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order, is_active = true
             returning (xmax = 0) as inserted`,
            [ch!.id, `${s.slug}-${seg}-${ts}`, ts, t, j + 1],
          );
          if (tr!.inserted) topicsCreated++;
        }
      }
      // Units no longer in the syllabus are hidden, never deleted (their questions and history stay intact).
      const r = await tx.query(`update public.chapters set is_active = false where subject_id = $1 and is_active and not (segment = any($2::text[]))`, [
        s.id,
        keep,
      ]);
      retired = r.rowCount ?? 0;
    }
    await audit(tx, a, 'cuet.syllabus.import', 'subject', s.id, { label: b.label, units: units.length, make_current: b.make_current });
    return {
      label: b.label,
      provisional: !!v!.is_provisional,
      units_created: created,
      units_updated: updated,
      units_retired: retired,
      topics_created: topicsCreated,
    };
  });
}

// --------------------------------------------------------------------------------------------------------- questions
export const dedupeText = (stem: string, options: string[]): string =>
  [stem, ...options]
    .join(' | ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export async function importQuestions(db: Db, a: Actor, b: CuetQuestionImportBody): Promise<CuetQuestionImportResult> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const s = await one<{ id: string }>(tx, `select id from public.subjects where exam_id = $1 and segment = $2`, [exam.id, b.subject]);
    if (!s) throw notFound('Subject');
    const p = await pattern(tx, exam.id, s.id);
    const marks = p?.marks_correct ?? 5;
    const negative = p?.marks_wrong ?? 1;
    const units = await rows<{ id: string; segment: string }>(tx, `select id, segment from public.chapters where subject_id = $1 and is_active`, [s.id]);
    const topics = await rows<{ id: string; chapter_id: string; segment: string }>(
      tx,
      `select t.id, t.chapter_id, t.segment from public.topics t join public.chapters c on c.id = t.chapter_id where c.subject_id = $1 and t.is_active`,
      [s.id],
    );
    const sources = await rows<{ id: string; code: string; ok: boolean }>(
      tx,
      `select id, code, (reuse_permitted and approved_at is not null) as ok from public.sources`,
    );
    const src = (code: string) => sources.find((x) => x.code === code);
    const out: CuetQuestionImportResult['items'] = [];
    const batch = new Set<string>();
    let created = 0;
    for (const [index, it] of b.items.entries()) {
      const fail = (status: 'INVALID' | 'DUPLICATE', message: string) => out.push({ index, status, question_id: null, message });
      const unit = units.find((u) => u.segment === it.unit);
      if (!unit) {
        fail('INVALID', `unknown unit "${it.unit}"`);
        continue;
      }
      const topic = it.topic ? topics.find((t) => t.chapter_id === unit.id && t.segment === it.topic) : undefined;
      if (it.topic && !topic) {
        fail('INVALID', `unknown topic "${it.topic}" in unit "${it.unit}"`);
        continue;
      }
      const correctIdx = it.correct.charCodeAt(0) - 65;
      if (correctIdx >= it.options.length) {
        fail('INVALID', `correct option ${it.correct} does not exist (${it.options.length} options)`);
        continue;
      }
      let source: { id: string } | undefined;
      if (it.origin === 'PYQ') {
        // Never invent a PYQ label: it needs a year and a recorded, reuse-permitted source (e.g. an NTA licence).
        const ps = it.source_code ? src(it.source_code) : undefined;
        if (!it.year || !ps) {
          fail('INVALID', 'a PYQ needs year and source_code');
          continue;
        }
        if (!ps.ok) {
          fail('INVALID', `source ${it.source_code} is not approved for reuse; import it as EDITORIAL or record the licence first`);
          continue;
        }
        source = ps;
      } else {
        source = src(it.origin === 'AI_GENERATED' ? 'PROJECTX_AI' : 'PROJECTX_EDITORIAL');
        if (it.year) {
          fail('INVALID', 'year is only for PYQs');
          continue;
        }
      }
      const dedupe = dedupeText(it.stem, it.options);
      const hash = createHash('sha256').update(`${exam.id}|${dedupe}`).digest('hex');
      if (batch.has(hash)) {
        fail('DUPLICATE', 'duplicate of an earlier item in this batch');
        continue;
      }
      batch.add(hash);
      const dup = await one<{ id: string }>(
        tx,
        `select id from public.questions where exam_id = $1 and (content_hash = $2 or dedupe_text = $3) and publication_status <> 'ARCHIVED' limit 1`,
        [exam.id, hash, dedupe],
      );
      if (dup) {
        out.push({ index, status: 'DUPLICATE', question_id: dup.id, message: 'same question already exists' });
        continue;
      }
      if (b.dry_run) {
        out.push({ index, status: 'VALID', question_id: null, message: null });
        continue;
      }
      const qid = randomUUID();
      const optIds = it.options.map(() => randomUUID());
      const key = { type: 'SINGLE_MCQ', correct_option_ids: [optIds[correctIdx]] };
      await tx.query(
        `insert into public.questions (id, exam_id, subject_id, chapter_id, topic_id, origin, question_type, difficulty, marks, negative_marks,
            year, question_text, structured_content, answer_key, answer_key_source, source_id, content_hash, dedupe_text,
            ingestion_status, verification_status, publication_status, access_tier, created_by)
         values ($1, $2, $3, $4, $5, $6, 'SINGLE_MCQ', $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, 'HUMAN', $14, $15, $16,
            'IMPORTED', 'HUMAN_REVIEW_REQUIRED', 'DRAFT', $17, $18)`,
        [
          qid, exam.id, s.id, unit.id, topic?.id ?? null, it.origin, it.difficulty, marks, negative, it.origin === 'PYQ' ? it.year : null,
          it.stem, JSON.stringify([{ type: 'paragraph', text: it.stem }]), JSON.stringify(key), source?.id ?? null, hash, dedupe,
          it.access_tier, a.userId,
        ],
      );
      for (const [i, o] of it.options.entries()) {
        await tx.query(
          `insert into public.question_options (id, question_id, label, sort_order, content, content_text) values ($1, $2, $3, $4, $5::jsonb, $6)`,
          [optIds[i], qid, String.fromCharCode(65 + i), i, JSON.stringify([{ type: 'paragraph', text: o }]), o],
        );
      }
      const steps = it.explanation.map((t, i) => ({ index: i + 1, title: null, blocks: [{ type: 'paragraph', text: t }] }));
      await tx.query(
        `insert into public.solution_versions (question_id, version, final_answer, steps, provenance, author_id, review_status, edit_note)
         values ($1, 1, $2::jsonb, $3::jsonb, $4, $5, 'PENDING', $6)`,
        [qid, JSON.stringify(key), JSON.stringify(steps), it.origin === 'AI_GENERATED' ? 'AI_GENERATED' : 'HUMAN_AUTHORED', a.userId, 'CUET import'],
      );
      created++;
      out.push({ index, status: 'CREATED', question_id: qid, message: null });
    }
    if (!b.dry_run && created) await audit(tx, a, 'cuet.questions.import', 'subject', s.id, { created, items: b.items.length });
    return { dry_run: b.dry_run, created, rejected: out.filter((x) => x.status === 'INVALID' || x.status === 'DUPLICATE').length, items: out };
  });
}

// ------------------------------------------------------------------------------------------------------------- mocks
const toAdminMock = (m: MockRow): CuetAdminMock => {
  const { locked: _locked, ...rest } = toMock(m, true);
  return {
    ...rest,
    publication_status: m.publication_status,
    created_at: iso(m.created_at),
    published_at: isoOrNull(m.published_at),
    sessions: num(m.sessions),
  };
};

export async function listAdminMocks(db: Db): Promise<CuetAdminMock[]> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const list = await rows<MockRow>(
      tx,
      `select * from (${MOCK_SQL}) z
         cross join lateral (select count(*) as sessions from public.practice_sessions ps where ps.mock_test_id = z.id) n
        order by z.created_at desc`,
      [exam.id],
    );
    return list.map(toAdminMock);
  });
}

/**
 * Create a DRAFT mock. Without question_ids, picks the pattern's question count from published questions of the subject,
 * spread round-robin across units. Fails rather than publishing a short mock.
 */
export async function createMock(db: Db, a: Actor, b: CuetCreateMockBody): Promise<CuetAdminMock> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const s = await one<{ id: string; slug: string; name: string }>(
      tx,
      `select id, slug, name from public.subjects where exam_id = $1 and segment = $2 and is_active`,
      [exam.id, b.subject],
    );
    if (!s) throw notFound('Subject');
    const p = await pattern(tx, exam.id, s.id);
    if (!p) throw new ApiError('VALIDATION_ERROR', 'No test pattern configured for CUET', { status: 422 });
    let ids: string[];
    if (b.question_ids) {
      ids = [...new Set(b.question_ids)];
      const ok = await rows<{ id: string }>(
        tx,
        `select q.id from public.questions q where q.id = any($1::uuid[]) and q.subject_id = $2 and q.publication_status = 'PUBLISHED'
            and q.answer_key is not null and ($3 = 'PREMIUM' or q.access_tier = 'FREE') and ${LISTED_Q}`,
        [ids, s.id, b.access_tier],
      );
      if (ok.length !== ids.length) {
        throw validation('Every question must be a published question of this subject (a FREE mock takes FREE questions only)', [{ path: 'question_ids', message: `${ids.length - ok.length} not eligible` }]);
      }
    } else {
      const pool = await rows<{ id: string; chapter_id: string }>(
        tx,
        `select q.id, q.chapter_id from public.questions q
          where q.subject_id = $1 and q.publication_status = 'PUBLISHED' and q.answer_key is not null
            and ($3 = 'PREMIUM' or q.access_tier = 'FREE') and ${LISTED_Q}
          order by q.chapter_id, md5(q.id::text || $2)`,
        [s.id, b.title, b.access_tier],
      );
      if (pool.length < p.questions_per_test) {
        throw new ApiError('VALIDATION_ERROR', `Only ${pool.length} published questions; a full mock needs ${p.questions_per_test}`, {
          status: 422,
          details: { reason: 'NOT_ENOUGH_QUESTIONS', available: pool.length, needed: p.questions_per_test },
        });
      }
      const byUnit = new Map<string, string[]>();
      for (const q of pool) (byUnit.get(q.chapter_id) ?? byUnit.set(q.chapter_id, []).get(q.chapter_id)!).push(q.id);
      const lists = [...byUnit.values()];
      ids = [];
      for (let i = 0; ids.length < p.questions_per_test; i++) {
        const l = lists[i % lists.length]!;
        const x = l.shift();
        if (x) ids.push(x);
        if (lists.every((y) => y.length === 0)) break;
      }
    }
    const base = segmentOf(`${s.name.split('/')[0]} ${b.title}`, 90) || 'mock';
    let slug = `cuet-${base}`;
    for (let k = 2; await one(tx, `select 1 from public.mock_tests where slug = $1`, [slug]); k++) slug = `cuet-${base}-${k}`;
    // A full-length mock follows the pattern; a shorter one keeps the same pace (pattern minutes per question), so the
    // stored instructions describe THIS mock, never the full paper. Marking is rendered by clients from marks_*.
    const full = ids.length >= p.questions_per_test;
    const duration = full ? p.duration_min : Math.max(5, Math.ceil((p.duration_min * ids.length) / p.questions_per_test));
    const instructions = [
      `${ids.length} question${ids.length === 1 ? '' : 's'}, all compulsory, one correct option each.`,
      `${duration} minutes.`,
      ...(full ? [] : [`A full CUET UG paper has ${p.questions_per_test} questions in ${p.duration_min} minutes; this shorter mock keeps the same pace.`]),
    ];
    const m = await one<{ id: string }>(
      tx,
      `insert into public.mock_tests (exam_id, subject_id, slug, title, description, duration_min, marks_correct, marks_wrong, instructions,
          access_tier, syllabus_version_id, created_by)
       select $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, s.current_syllabus_id, $11 from public.subjects s where s.id = $2
       returning id`,
      [exam.id, s.id, slug, b.title, b.description ?? null, duration, p.marks_correct, p.marks_wrong, JSON.stringify(instructions), b.access_tier, a.userId],
    );
    for (const [i, id] of ids.entries()) {
      await tx.query(`insert into public.mock_test_questions (mock_test_id, position, question_id) values ($1, $2, $3)`, [m!.id, i + 1, id]);
    }
    await audit(tx, a, 'cuet.mock.create', 'mock_test', m!.id, { slug, questions: ids.length });
    const row = await one<MockRow>(tx, `${MOCK_SQL} and m.id = $2`, [exam.id, m!.id]);
    return toAdminMock({ ...row!, sessions: '0' });
  });
}

export async function setMockStatus(db: Db, a: Actor, slug: string, publish: boolean): Promise<CuetAdminMock> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const m = await one<{ id: string }>(tx, `select id from public.mock_tests where exam_id = $1 and slug = $2`, [exam.id, slug]);
    if (!m) throw notFound('Mock test');
    try {
      await tx.query(`update public.mock_tests set publication_status = $2 where id = $1`, [m.id, publish ? 'PUBLISHED' : 'DRAFT']);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('PUBLISH_REQUIREMENTS_NOT_MET')) {
        throw new ApiError('PUBLISH_REQUIREMENTS_NOT_MET', msg.replace(/^.*PUBLISH_REQUIREMENTS_NOT_MET:\s*/, ''));
      }
      throw err;
    }
    await audit(tx, a, publish ? 'cuet.mock.publish' : 'cuet.mock.unpublish', 'mock_test', m.id, {});
    const row = await one<MockRow>(
      tx,
      `select * from (${MOCK_SQL} and m.id = $2) z cross join lateral (select count(*) as sessions from public.practice_sessions ps where ps.mock_test_id = z.id) n`,
      [exam.id, m.id],
    );
    return toAdminMock(row!);
  });
}

export { contentStatus };
