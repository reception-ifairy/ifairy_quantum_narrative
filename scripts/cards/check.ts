/** `npm run cards:check`: every card in content/cards must pass the Mentor Card v2 schema and the canon checks. */
import { loadCards } from '../../server/cards/registry';

const { cards, problems } = loadCards();
for (const c of cards) console.log(`ok   ${c.id} (${c.subject}) · ${c.assistants.length} assistants${c.provenance.reviewed ? '' : ' · not reviewed yet'}`);
for (const p of problems) console.error(`FAIL ${p.file}: ${p.message}`);
console.log(`${cards.length} card(s) valid, ${problems.length} problem(s).`);
process.exit(problems.length ? 1 : 0);
