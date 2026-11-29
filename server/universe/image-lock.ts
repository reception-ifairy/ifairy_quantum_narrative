import type { AdventureSnapshot } from '../../shared/universe';

/**
 * Whether an illustration shows an iFairy, so the canon visual lock applies. Precise on purpose:
 * Krasnoludki and IGNIS (a winged book-robot, the Academy's host, not an iFairy) are other beings,
 * and the iFairy rule would draw them coherent and wrong (canon R6 §7). The mentor is an iFairy.
 */
export function showsIFairy(text: string, snap: Pick<AdventureSnapshot, 'npcs'> & { card?: AdventureSnapshot['card'] }): boolean {
  if (/\bi-?fair(?:y|ies)\b|\btinkermasters?\b|\barchivist\b|\bif-ai\b|\betherobots?\b/i.test(text)) return true;
  if (snap.card && text.toLowerCase().includes(snap.card.name.toLowerCase())) return true;
  // iFairies by name: the mentor's assistants, the Tinkermasters and the voice guides.
  return (snap.npcs ?? []).some((n) => n.tier === 'ifairy' && new RegExp(`\\b${n.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));
}

/** The lock text prepended to an illustration prompt, never merged into it. */
export const withLock = (lock: string, prompt: string) => `${lock}\n\nSUBJECT:\n${prompt}`;
