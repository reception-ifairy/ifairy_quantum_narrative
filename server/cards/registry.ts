import fs from 'fs';
import path from 'path';
import { MentorCard, SUBJECTS } from '../../shared/cards';

/** Mentor cards live in the repo (content/cards), so every change to one is reviewed in a pull request. */
export const CARDS_DIR = path.resolve(process.env.CARDS_DIR || 'content/cards');

export interface CardProblem {
  file: string;
  message: string;
}

/** Every valid card in the directory, sorted by name, and what is wrong with the others. Never throws. */
export function loadCards(dir = CARDS_DIR): { cards: MentorCard[]; problems: CardProblem[] } {
  const cards: MentorCard[] = [];
  const problems: CardProblem[] = [];
  let files: string[] = [];
  try {
    files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return { cards, problems: [{ file: dir, message: 'The cards directory is missing.' }] };
  }
  const subjects = new Map<string, string>();
  for (const file of files) {
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch (e) {
      problems.push({ file, message: `Not valid JSON: ${(e as Error).message}` });
      continue;
    }
    const parsed = MentorCard.safeParse(raw);
    if (!parsed.success) {
      problems.push(...parsed.error.issues.slice(0, 8).map((i) => ({ file, message: `${i.path.join('.') || '(card)'}: ${i.message}` })));
      continue;
    }
    const card = parsed.data;
    if (file !== `${card.id}.json`) problems.push({ file, message: `The file must be named after the card id (${card.id}.json).` });
    else if (!SUBJECTS[card.subject]) problems.push({ file, message: `Unknown subject "${card.subject}". Use an id from the curriculum subject dictionary.` });
    else if (subjects.has(card.subject)) problems.push({ file, message: `"${card.subject}" already has a mentor (${subjects.get(card.subject)}).` });
    else {
      subjects.set(card.subject, card.id);
      cards.push(card);
    }
  }
  return { cards: cards.sort((a, b) => a.name.localeCompare(b.name)), problems };
}
