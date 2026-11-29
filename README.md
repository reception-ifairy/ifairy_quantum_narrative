# ifairy_quantum_narrative · IGNIS // iFairy Academy

*„Jeśli potrafisz to wyjaśnić, to może istnieć.”*

Interaktywna gra edukacyjna w klimacie cyber-magii, osadzona w **iFairy Universe**, dla dzieci z brytyjskich klas Year 1–6 (ok. 5–11 lat). **Akademię iFairy** prowadzą **mentorzy**: jeden iFairy na przedmiot szkolny, każdy z własną krainą, w której idee przedmiotu działają jak cybermagia. W Geometrii Sir Kelvina Rachmusa kształt, który potrafisz wyjaśnić, staje się twardy. W Lexiconii Profesora Verbatima dobrze zbudowane zdanie staje się mostem. **IGNIS**, latająca księga-robot, pilnuje drzwi Akademii i otwiera portal do mentora.

Kto uczy i jak, opisuje **karta mentora** (`content/cards/*.json`, format v2: [docs/KARTY.md](docs/KARTY.md)). Czego uczy, przychodzi z **[curriculum.ifairy.co.uk](https://curriculum.ifairy.co.uk)**: jednostki Year 1–6 z powiązanymi celami DfE i profil każdego roku (jak mówić do dziecka w tym wieku). Filozofię i model 3 faz opisuje [docs/QUANTUM_EDUVERSE.md](docs/QUANTUM_EDUVERSE.md).

## Jak to działa

**Podróż = mentor × rok × jednostka × tryb.** Odkrywca wybiera mentora, swój rok szkolny i jednostkę z curriculum, potem tryb:
- **Quest:** wyprawa przez krainę mentora;
- **Homework help:** zdjęcie zadania albo własne słowa. Mentor prowadzi trzema poziomami pomocy i nigdy nie podaje gotowej odpowiedzi.

**Model 3 faz** (łuk nauki, nie szyny):
1. **Wejście** (Phase I): idea jednostki działa w krainie jako prawo cybermagii; odkrywca sam ją testuje.
2. **Przekład** (Phase II): mentor pomaga przełożyć to, co odkrywca zobaczył, na prawdziwe cele jednostki. Każde odkrycie trafia do **Field Guide**.
3. **Personalizacja** (Phase III): odkrywca buduje własny model, regułę albo wynalazek.

Po skończonym queście przycisk *Next unit* otwiera kolejną jednostkę kursu (więzi, fakty i przedmioty przechodzą dalej).

**Mentor mówi własnym głosem:**
- powitanie, styl, humor, catchphrases, umiejętności i granice cybermagii pochodzą z karty;
- asystenci mentora to postacie NPC z własnymi sekretami dla Game Mastera;
- profil roku ustawia długość zdań i stron, liczbę nowych terminów oraz słowa, których mentor nie używa (np. „wrong”, „easy”, „źle”).

**Cztery siły kanonu iFairy to cztery sposoby uczenia się:** Logos (wzory i rozumowanie), Mythos (opowieści i czas), Gnosis (uczucia i empatia), Phantasia (wyobraźnia i zabawa). Każda strona daje dwie opcje (A i B) z różnych sił i zawsze opcję C, własnymi słowami.

**Błąd to nowa gałąź rzeczywistości, nie porażka:** mapa linii czasu pozwala wrócić i otworzyć inną gałąź.

**Mentorzy** (12, `reviewed: false`, do przeczytania przez właściciela):
- Sir Kelvin Rachmus (matematyka) i Profesor Verbatim (angielski), zdestylowani z kart legacy;
- Doktor Aetheria (przyroda), Technotron (informatyka), Lady Historia (historia), Architectus (geografia), Sophia (religie świata), Polyglotta (języki), Lumina (plastyka), Virtuoso (muzyka), Fabricatus (technika), Kinetika (WF).

**iFairy Universe zostaje fundamentem:** reguły bezpieczeństwa dla dzieci, system humoru cybermagicznego, canon lock (tylko Logos, Mythos, Gnosis, Phantasia i If-AI), wygląd iFairies (blokada wizualna R6, także dla mentorów i asystentów), checklista portali, Tinkermasterzy i przewodnicy głosu, lore na żywo z cytatami w Codexie. Sync zamraża każdego mentora razem z kartą, curriculum i kanonem w niezmiennym snapshocie.

**Wycofane w 7.0:** 14 światów IGNISa (Siedem Światów, laby, Portal Zadań). Ich historie serwer archiwizuje (410), tak jak w 6.0 Grimm Protocol i przygody z kanonu.

## Gdzie jesteśmy (2026-11-29)

**7.0.0 na gałęzi `feature/mentor-cards`** (PR do `main`). `test.galczynski.guru` to klon roboczy tego repo pod nowy projekt.

**Po wdrożeniu koniecznie:**
1. W T1000 → Universe Connections wydaj klucz konsumenta curriculum (scope KS1–KS2, item types `unit` i `profile`) i wpisz go w panelu (*iFairy Universe & curriculum → Curriculum*) albo w `CURRICULUM_API_KEY`.
2. Wpisz klucze Anthropic i Universe, potem *Sync now* i *Academy: On*.
3. Opcjonalnie *Art kit*: portrety mentorów i okładki krain.

**Do decyzji właściciela:**
- przeczytanie i zatwierdzenie 12 kart (`provenance.reviewed`);
- imiona „Sir” i „Lady” zostały z legacy, choć iFairy są bezpłciowe (tekst kart używa „they”);
- karta wsparcia przy niepokoju dalej wskazuje Childline (UK);
- ewaluacje na żywo (`npm run eval:gm`) przepisane na mentorów, ale jeszcze nieuruchomione na prawdziwym modelu.

**Wdrożenie:** własny `DATA_DIR` i własny proces (PM2) dla tego repo, `git pull`, `npm install`, `npm run build`, restart procesu, potem *Sync now*. Powiązane repo:
- [book](https://github.com/reception-ifairy/book): poprzednia gra;
- [ifairy-universe](https://github.com/reception-ifairy/ifairy-universe): kanon i API;
- [curriculum-ifairy](https://github.com/reception-ifairy/curriculum-ifairy): curriculum i API;
- [ifairy-narrative-engine](https://github.com/reception-ifairy/ifairy-narrative-engine): osobny silnik z tym samym guardem obrazów.

**Multimodalnie:**
- **Claude** pisze strukturę i narrację, a także czyta obrazy od gracza (zdjęcia zadań domowych, artefakty);
- **Gemini** albo **OpenAI** rysuje ilustracje i czyta tekst na głos (głos z przeglądarki działa bez klucza);
- przeglądarka obsługuje dyktowanie;
- **Art Kit:** Claude planuje szatę graficzną (style bible + prompty), a OpenAI ją maluje.
- **AI Game Master** (opcjonalny): kości 2d6 i reguły w kodzie jako narzędzia Claude'a; questy idą łukiem 3 faz, a asystenci mentora są NPC z relacjami i sekretami.

## Szybki start

```bash
bun install            # albo npm install
cp .env.example .env   # opcjonalnie: klucze można też wpisać w panelu admina
bun run dev            # http://localhost:3000
```

1. Otwórz `http://localhost:3000/#/admin`, wklej klucz Anthropic, kliknij **Test**, a potem **Save**.
2. Sekcja **iFairy Universe & curriculum**: klucz Universe → *Test* → *Save*; klucz curriculum → *Test* → *Save*; potem *Sync now* → *Academy: On*.
3. Opcjonalnie dodaj klucz Gemini lub OpenAI i wybierz modele ilustracji i głosu.
4. Opcjonalnie: sekcja **Art kit**, czyli *Plan with Claude* → *Render all* → *Publish* (potrzebny klucz OpenAI).
5. Wróć na stronę główną, wpisz zmyślone imię odkrywcy, wybierz sposób uczenia się, mentora, rok i jednostkę.

Produkcja: `bun run build && bun run start`. Przed wdrożeniem ustaw `ADMIN_PASSWORD`.

## Sprawdzanie

```bash
bun run check   # typecheck + walidacja kart + 90 testów (bez kluczy, na sztucznych API) + build
npm run cards:check  # same karty mentorów (schemat i kanon)
npm run cards:forge -- --subject music  # szkic nowej karty (Claude + curriculum)
npm run eval:gm # ewaluacje Game Mastera na żywym modelu (klucz Anthropic, poza CI)
```

To samo uruchamia CI w GitHub Actions przy każdym pushu i PR.

## Dokumentacja

| Dokument | Zawartość |
|---|---|
| [docs/KARTY.md](docs/KARTY.md) | Karty mentorów: format v2, zestaw 12 kart, kuźnia, pliki legacy, recenzja |
| [docs/QUANTUM_EDUVERSE.md](docs/QUANTUM_EDUVERSE.md) | Dokument źródłowy projektu: filozofia, model 3 faz, zastosowania (światy IGNISa to już historia) |
| [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md) | Struktura repo plik po pliku, przebieg tury (diagramy), model danych, zapis danych, frontend i motyw |
| [docs/OPERATORZY.md](docs/OPERATORZY.md) | Kto co obsługuje: modele AI, gracz i sysadmin, wszystkie endpointy, zabezpieczenia, skrypty, testy, CI, zmienne środowiskowe |
| [CHANGELOG.md](CHANGELOG.md) | Wszystkie zmiany od wersji z AI Studio do obecnej |

## Stos

Node + Express · React 19 · Vite 6 · Tailwind 4 · motion · zod · `@anthropic-ai/sdk` · `@google/genai` · `openai` · Vitest.

## Styl: Cozy Workshop

Przytulny warsztat nocą: deski, kominek, lampki i śnieg, kremowe karty-naklejki z grubym konturem, komiksowe efekty („CLICK!”, „SPARK!”, „EUREKA!”). Ignis to księga-robot z ekranową twarzą, płomykiem-anteną i skrzydełkami. Tokeny motywu są w `src/index.css`, a komponenty w `src/ui.tsx`.
