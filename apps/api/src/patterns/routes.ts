import { OpenAPIHono, z } from '@hono/zod-openapi';
import { ChapterPatternsSchema, PatternIndexSchema, SlugSchema } from '@projectx/contracts';
import { deps, send, store, valid, type AppEnv, type Ctx } from '../lib/http';
import { viewerPlus } from '../problems/access';
import { defineRoute, type Guards } from '../routes/define';
import * as patterns from './service';

type App = OpenAPIHono<AppEnv>;
const ExamQuery = z.object({ exam: SlugSchema.default('jee-main') });
const ChapterParam = z.object({ chapter: SlugSchema });

/** Recurring question patterns. Signed-out answers are publicly cacheable; a signed-in viewer's answer is private. */
export function registerPatterns(app: App, g: Guards): void {
  const index = defineRoute({
    method: 'get', path: '/patterns', summary: 'Chapters with recurring question patterns, and what the counts cover', tags: ['patterns'],
    access: 'public', cache: 'PUBLIC_CONTENT', rl: 'RL_PUBLIC', request: { query: ExamQuery }, data: PatternIndexSchema,
  })(g);
  app.openapi(index, async (c: Ctx) =>
    send(c, 200, await patterns.patternIndex(deps(c).db, store(c), valid(c, 'query', ExamQuery).exam), { cache: 'PUBLIC_CONTENT', tags: ['patterns'] }),
  );

  const one = defineRoute({
    method: 'get', path: '/patterns/{chapter}', summary: 'Recurring question patterns of one chapter', tags: ['patterns'],
    description: 'Free and signed-out viewers get the FREE patterns in full and `locked: true` with counts only for the rest. Plus gets everything.',
    access: 'optional', cache: 'PUBLIC_CONTENT', rl: 'RL_PUBLIC', request: { params: ChapterParam }, data: ChapterPatternsSchema,
  })(g);
  app.openapi(one, async (c: Ctx) => {
    const user = c.get('user');
    const data = await patterns.chapterPatterns(deps(c).db, store(c), valid(c, 'param', ChapterParam).chapter, await viewerPlus(c, user?.id));
    return user ? send(c, 200, data) : send(c, 200, data, { cache: 'PUBLIC_CONTENT', tags: ['patterns'] });
  });
}
