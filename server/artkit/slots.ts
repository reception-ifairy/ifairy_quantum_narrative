import { BASE_SLOTS, mentorSlots, type ArtSlot } from '../../shared/artkit';
import { loadCards } from '../cards/registry';

/** Every slot of the kit: the fixed ones plus a portrait and a realm cover per mentor card. */
export function allSlots(): ArtSlot[] {
  const mentors = loadCards().cards.flatMap((c) =>
    mentorSlots({ id: c.id, name: c.name, realm: c.domain.name.en, look: `${c.look.form} Palette: ${c.look.palette}. Signature: ${c.look.signature}`, art: c.domain.art }));
  return [...BASE_SLOTS.slice(0, 3), ...mentors, ...BASE_SLOTS.slice(3)];
}

export const getSlot = (id: string) => allSlots().find((s) => s.id === id);
