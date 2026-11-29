import { Router, type Response } from 'express';
import { z } from 'zod';
import { getConfig, getKey, keySource, maskKey } from '../config';
import { universe, universeStats, UniverseError, type Target } from './client';
import { syncCatalogue } from './catalogue';
import { getCatalogue, getSnapshot } from './store';
import { ifairySystemPrompt, unitOf } from '../story/worlds/ifairy/prompt';
import { curriculum, curriculumStats, CurriculumError } from '../curriculum/client';
import { loadCards } from '../cards/registry';
import { YEARS, type YearLabel } from '../../shared/cards';

/** Admin endpoints for the Universe connection; mounted behind the admin guard. */
export const universeAdmin = Router();

const fail = (res: Response, e: unknown) =>
  res.status(e instanceof UniverseError ? e.status : 500).json({ ok: false, error: e instanceof Error ? e.message : 'Unknown failure.' });

function summary() {
  const c = getCatalogue();
  const counts = { mentor: 0 };
  for (const id of Object.keys(c?.adventures ?? {})) if (getSnapshot(id)) counts.mentor++;
  return c ? { canonVersion: c.canonVersion, builtAt: c.builtAt, syncedAt: c.syncedAt, counts, report: c.report } : null;
}

universeAdmin.get('/status', (_req, res) => {
  res.json({
    settings: getConfig().universe,
    key: { source: keySource('universe'), masked: maskKey(getKey('universe')) },
    stats: universeStats,
    catalogue: summary(),
    curriculum: { settings: getConfig().curriculum, key: { source: keySource('curriculum'), masked: maskKey(getKey('curriculum')) }, stats: curriculumStats },
    cards: (() => {
      const { cards, problems } = loadCards();
      return { valid: cards.map((x) => ({ id: x.id, name: x.name, subject: x.subject, reviewed: x.provenance.reviewed })), problems };
    })(),
  });
});

const CurriculumTest = z.object({ url: z.string().url().optional(), key: z.string().optional() });

/** One real unit listing and one year profile, so a key without the scope is caught here and not at sync. */
universeAdmin.post('/curriculum/test', async (req, res) => {
  const t0 = Date.now();
  try {
    const body = CurriculumTest.parse(req.body ?? {});
    const target = { url: body.url, key: body.key?.trim() || undefined };
    const { version, units } = await curriculum.units('mathematics', 'Y3', target);
    const year = await curriculum.year('Y3', target);
    res.json({ ok: true, ms: Date.now() - t0, version, sample: units.slice(0, 3).map((u) => u.title), year: year.title });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ ok: false, error: e.issues[0]?.message });
    res.status(e instanceof CurriculumError ? e.status : 500).json({ ok: false, ms: Date.now() - t0, error: (e as Error).message });
  }
});

const TestBody = z.object({ url: z.string().url().optional(), key: z.string().optional(), grant: z.string().optional() });

/** Health plus one real search, so a key without the grant is caught here and not mid-story. */
universeAdmin.post('/test', async (req, res) => {
  const t0 = Date.now();
  try {
    const body = TestBody.parse(req.body ?? {});
    const target: Target = { url: body.url, key: body.key?.trim() || undefined, grant: body.grant?.trim() || undefined };
    const health = await universe.health(target);
    const { results } = await universe.search('Golden City, Narrative Portals', 2, target);
    res.json({ ok: true, ms: Date.now() - t0, version: health.version, chunks: health.chunks, modules: health.modules, sample: results.map((r) => r.chunk.title) });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ ok: false, error: e.issues[0]?.message });
    res.status(e instanceof UniverseError ? e.status : 500).json({ ok: false, ms: Date.now() - t0, error: (e as Error).message });
  }
});

universeAdmin.post('/sync', async (_req, res) => {
  try {
    await syncCatalogue();
    res.json({ ok: true, catalogue: summary() });
  } catch (e) {
    fail(res, e);
  }
});

/** The composed mentor prompt for a year (and unit), so the owner can check it against the card and the canon. */
universeAdmin.get('/adventures/:id/prompt', (req, res) => {
  const snap = getSnapshot(req.params.id);
  if (!snap) return res.status(404).json({ ok: false, error: 'Mentor not synced.' });
  const lang = req.query.lang === 'pl' ? 'pl' : 'en';
  const year = (YEARS as readonly string[]).includes(String(req.query.year)) ? (String(req.query.year) as YearLabel) : 'Y3';
  const mode = req.query.mode === 'homework' ? 'homework' : 'quest';
  const unit = unitOf(snap, { year, unitId: String(req.query.unit ?? '') });
  const journey = { year: unit?.year ?? year, unitId: unit?.unitId ?? '', mode } as const;
  res.json({ ok: true, version: snap.version, unit: unit?.title ?? null, prompt: ifairySystemPrompt(snap, lang, getConfig().story.maxDepth, false, journey) });
});
