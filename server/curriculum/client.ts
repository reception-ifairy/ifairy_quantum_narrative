import { getConfig, getKey } from '../config';
import type { YearLabel } from '../../shared/cards';
import type { UnitBrief, YearBrief } from '../../shared/universe';

/**
 * Client for curriculum.ifairy.co.uk, the UK curriculum engine behind iFairy. The mentors teach from
 * its unit library (with the DfE objectives linked to each unit) and talk to each school year as its
 * year profile says. Only subject and year labels are ever sent: never anything a player typed.
 * Called at sync time; a running journey reads only its pinned snapshot.
 */

export class CurriculumError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export interface Target {
  url?: string;
  key?: string;
}

const TIMEOUT_MS = 10_000;

export const curriculumStats = { calls: 0, failures: 0, lastError: '' as string, lastErrorAt: 0 };

function resolve(target: Target = {}) {
  return { url: (target.url || getConfig().curriculum.url).replace(/\/+$/, ''), key: target.key || getKey('curriculum') };
}

const MESSAGES: Record<number, string> = {
  401: 'curriculum.ifairy.co.uk did not accept the key (unknown or disabled).',
  403: 'This key\'s scope does not cover that request (it needs KS1–KS2 and the item types unit and profile).',
  404: 'Not found in the curriculum.',
  429: 'The curriculum key has reached its request limit; try again later.',
};

async function call<T>(path: string, target?: Target, keyed = true): Promise<T> {
  const { url, key } = resolve(target);
  if (keyed && !key) throw new CurriculumError('No curriculum API key configured.', 503);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  curriculumStats.calls++;
  try {
    const res = await fetch(url + path, { signal: controller.signal, headers: keyed ? { Authorization: `Bearer ${key}` } : {} });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; error?: string };
    if (!res.ok || !body.ok) throw new CurriculumError(MESSAGES[res.status] ?? `Curriculum error ${res.status}${body.error ? `: ${body.error}` : ''}.`, res.status === 404 ? 404 : 502);
    return body.data as T;
  } catch (e) {
    curriculumStats.failures++;
    const err = e instanceof CurriculumError ? e : new CurriculumError(controller.signal.aborted ? 'curriculum.ifairy.co.uk did not answer in time.' : `curriculum.ifairy.co.uk is unreachable (${(e as Error).message}).`, 502);
    curriculumStats.lastError = err.message;
    curriculumStats.lastErrorAt = Date.now();
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** A unit as GET /v1/units returns it (only the fields the game uses). */
interface RawUnit {
  unitId: string;
  subject: string;
  year: string;
  order: number;
  title: string;
  summary: string;
  keyConcepts?: string[];
  aims?: string[];
  exampleActivity?: string;
  objectives?: { loCode: string; statement: string }[];
  status?: string;
  sensitive?: boolean;
}

/** A year profile as GET /v1/years/:year/profile returns it. */
interface RawProfile {
  yearLabel: string;
  title: string;
  keyStage: string;
  level: number;
  deliveryModeNote?: string;
  checks: {
    sentenceWords?: [number, number];
    newTermsMax?: number;
    questionsPerReply?: number;
    praiseWords?: boolean;
    avoidPhrases?: { en?: string[]; pl?: string[] };
  };
}

const OBJECTIVES_PER_UNIT = 4;

export const toUnit = (u: RawUnit): UnitBrief => ({
  unitId: u.unitId,
  year: u.year as YearLabel,
  order: u.order,
  title: u.title,
  summary: u.summary,
  keyConcepts: u.keyConcepts ?? [],
  aims: u.aims ?? [],
  ...(u.exampleActivity ? { exampleActivity: u.exampleActivity } : {}),
  objectives: (u.objectives ?? []).slice(0, OBJECTIVES_PER_UNIT).map(({ loCode, statement }) => ({ loCode, statement })),
  status: u.status ?? 'draft',
});

export const toYear = (p: RawProfile): YearBrief => ({
  year: p.yearLabel as YearLabel,
  title: p.title,
  keyStage: p.keyStage,
  level: p.level,
  note: p.deliveryModeNote ?? '',
  sentenceWords: p.checks.sentenceWords ?? [8, 15],
  newTermsMax: p.checks.newTermsMax ?? 2,
  questionsPerReply: p.checks.questionsPerReply ?? 1,
  praiseWords: p.checks.praiseWords ?? false,
  avoidPhrases: { en: p.checks.avoidPhrases?.en ?? [], pl: p.checks.avoidPhrases?.pl ?? [] },
});

export const curriculum = {
  health: (target?: Target) => call<{ documents?: number }>('/v1/health', target),
  /** The units of one subject and year, with linked objectives. Sensitive units are never listed. */
  units: async (subject: string, year: YearLabel, target?: Target) => {
    const q = new URLSearchParams({ subject, year });
    const data = await call<{ curriculumVersion: string; units: RawUnit[] }>(`/v1/units?${q}`, target);
    return { version: data.curriculumVersion, units: data.units.filter((u) => !u.sensitive).map(toUnit) };
  },
  year: async (year: YearLabel, target?: Target) => toYear(await call<RawProfile>(`/v1/years/${year}/profile`, target)),
};
