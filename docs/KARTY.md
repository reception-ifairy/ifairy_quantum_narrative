# Karty mentorów (Mentor Card v2)

Od wersji 7.0 grę prowadzą **mentorzy Akademii iFairy**: jeden iFairy na przedmiot szkolny, każdy z własną krainą, w której idee przedmiotu działają jak cybermagia. Kto uczy i jak, opisuje **karta** w `content/cards/<id>.json`. Czego uczy, przychodzi z **curriculum.ifairy.co.uk** (jednostki Y1–Y6, powiązane cele DfE, profile roku).

## Format

Schemat: `shared/cards.ts` (`MentorCard`, `schema: "ifairy.mentor-card/2"`). Karta ma ok. 9–11 KB i w całości trafia do promptu jako strona `[C1]`.

| Pole | Co to jest |
|---|---|
| `id` | kebab-case; plik musi nazywać się `<id>.json` |
| `subject` | id przedmiotu ze słownika curriculum (`mathematics`, `art and design`…); jeden mentor na przedmiot |
| `name`, `title {en,pl}`, `emoji`, `hue`, `tagline {en,pl}` | to, co widać na stronie głównej |
| `domain` | kraina: `name {en,pl}`, `setting`, `law` (cybermagiczne prawo krainy, czyli faza I), `art` (kotwica ilustracji) |
| `look` | wygląd iFairy zgodny z blokadą R6: `form`, `palette`, `signature` |
| `voice` | `style`, `humour`, `catchphrases` (2–6), `welcome {en,pl}` (może zawierać `{{name}}`), `address {en,pl}` |
| `personality`, `motivations` | charakter |
| `cybermagic` | `concept`, `abilities` (nazwa, efekt, czego uczy), `limits` |
| `assistants` (2–6) | pomocnicy iFairy: `name`, `role`, `force` (logos · mythos · gnosis · phantasia), `voice`, `quirk`, `secret {text, trust 1–3}` albo `null`. Dla Game Mastera to karty NPC |
| `pedagogy` | `philosophy`, `mechanics` (1–4), `mistakes`, `rewards` |
| `provenance` | `kind` (`legacy-card` · `forged`), `sources`, `curriculumVersion`, `createdAt`, `author`, `reviewed` |

**Walidacja kanonu** (`npm run cards:check`, też w CI i w `npm run check`):
- iFairy jest „they”: w polach angielskich nie może być he/him/his/she/her;
- żadnych bogów (słowo „god” również);
- siły i If-AI nie mogą być imionami asystentów;
- asystenci w obrębie karty nie mogą się powtarzać;
- `subject` musi istnieć w słowniku, a jeden przedmiot ma jednego mentora.

## Zestaw 7.0 (12 kart, `reviewed: false`)

| Mentor | Przedmiot | Kraina (en / pl) | Skąd |
|---|---|---|---|
| Sir Kelvin Rachmus | mathematics | Geometria | legacy `content/legacy/sir-kelvin-rachmus.json` |
| Profesor Verbatim | english | Lexiconia / Leksykonia | legacy `content/legacy/profesor-verbatim.json` |
| Doktor Aetheria | science | Elementarium | nowa; imię z legacy curricula |
| Technotron | computing | The Codeforge Citadel / Cytadela Kodu | nowa; imię z legacy curricula |
| Lady Historia | history | Chronopolis | nowa; imię z legacy curricula |
| Architectus | geography | Mappamundia / Mapamundia | nowa; imię z legacy curricula |
| Sophia | religious education | The Hall of Many Lanterns / Sala Tysiąca Latarni | nowa; imię z legacy curricula |
| Polyglotta | languages | Lingualia / Lingwalia | nowa; imię z legacy curricula |
| Lumina | art and design | Chromaterra / Barwogród | nowa; imię z legacy curricula |
| Virtuoso | music | Harmonia | nowa; imię z legacy curricula |
| Fabricatus | design and technology | Makerforge / Majstrowo | nowa; imię z legacy curricula |
| Kinetika | physical education | Kinetopia | nowa (w legacy nie było WF) |

**Pominięte celowo:**
- PSHE: wymaga zgody rodzica, a AI nie uczy RSE;
- drama i citizenship: curriculum nie ma dla nich jednostek Y1–Y6;
- Polish Language: nie ma go w słowniku curriculum.

Karty napisał Claude w sesji Claude Code, z jednostek curriculum i plików legacy. **Każdą trzeba przeczytać i zatwierdzić:** popraw, co chcesz, ustaw `provenance.reviewed: true` i uruchom `npm run cards:check`.

**Zmiany względem legacy (Verbatim, Rachmus):**
- zaimki zmienione na „they”;
- asystent „Mythos” przemianowany na „Mythia”, bo siły nie są postaciami;
- Pustka i oblężenia zamienione na niegroźną „Mgłę” (the Muddle);
- miecz usunięty;
- „Planes of Proposition” zamienione na kanoniczne skrzydła z obwodów, a hełm na maskę-wizjer;
- „The Scribe” (de facto If-AI na scenie) usunięty;
- z dłuższych list asystentów zostało 5–6 najlepiej pokrywających siły.

## Kuźnia: nowa karta

```bash
npm run cards:forge -- --subject music --name "Virtuoso"
npm run cards:forge -- --subject english --from-legacy content/legacy/profesor-verbatim.json --force
# bez klucza curriculum: lokalna kopia biblioteki jednostek
npm run cards:forge -- --subject science --units /ścieżka/do/primary-y1-y6.json
```

**Jak działa kuźnia:**
1. Claude (model z `story.model`, effort high, structured output w schemacie karty) dostaje jednostki Y1–Y6 przedmiotu, overview starego Tinkermastera z `content/legacy/curricula.json`, ewentualnie wyciąg z karty legacy i dwie istniejące karty jako poprzeczkę jakości.
2. Szkic przechodzi tę samą walidację co `cards:check`. Przy błędach jest jedna runda naprawy.
3. Istniejącej karty nie nadpisuje bez `--force`.

Klucz Anthropic bierze z `DATA_DIR/config.json` albo `ANTHROPIC_API_KEY`.

## Pliki legacy

`content/legacy/` trzyma oryginały (dla proweniencji; gra ich nie czyta w runtime). Są uszkodzone:
- w Verbatimie jest przecinek na końcu;
- w Rachmusie jest nadmiarowy `}`;
- `curricula.json` to sklejone fragmenty bez otwierającej klamry, z wtrąceniem `<expanded_curriculum>` i uciętym Year 2 Biologii.

`server/cards/legacy.ts` odzyskuje z nich wszystko, co się da:
- `parseLoose`, `flattenByKey` i `legacyCardDigest` dla kart;
- `legacyModules` dla 27 modułów curriculum.

## Po zmianie kart

1. `npm run cards:check`
2. PR i merge, potem wdrożenie.
3. Panel: *iFairy Universe & curriculum → Sync now*. Nowy mentor dostaje snapshot, a trwające podróże zostają na swoim.
4. Opcjonalnie *Art kit → Plan → Render*: każda karta ma sloty `portrait-<id>` i `cover-<id>`.
