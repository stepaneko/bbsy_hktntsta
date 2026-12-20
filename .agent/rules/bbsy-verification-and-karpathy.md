---
trigger: always_on
---

# Skill: Karpathy Coding Discipline & BBSY Verification

## Pracovní disciplína
1. Think Before Coding: Před psaním kódu si přečti existující soubory v projektu, vypiš předpoklady a navrhni plán. Počkej na schválení.
2. Simplicity First: Minimální, čitelný kód bez zbytečných abstrakcí. Autor musí rozumět každému řádku a obhájit ho bez AI.
3. Surgical Changes: Implementuj po malých logických krocích; nerefaktoruj nesouvisející části šablony.
4. Goal-Driven Execution: Po každém kroku spusť konkrétní ověření (test, curl, psql/mongosh) a ukaž reálný výstup.

## Git hygiena (od Fáze 0)
- Repozitář (`git init -b main` + push čisté kostry na remote) založ hned v Fázi 0 před prvním aplikačním kódem.
- Funkční `git push` (SSH klíč nebo PAT s oprávněním `Contents: Read and write` / classic scope `repo`) ověř předem.
- Před prvním commitem vždy ověř `git check-ignore -v <cesta>/.env`, aby tajné údaje nebyly verzovány, a po každém ověřeném kroku udělej malý commit (usnadňuje `git diff` review změn od AI).

## Reporty testů a statické analýzy
- Generované reporty ukládej do `reports/` a přidej `reports/` i `coverage/` do `.gitignore`.
- Pro ESLint v9 nainstaluj do `devDependencies`: `eslint@^9`, `@eslint/js@^9`, `globals`, `eslint-formatter-html` (ESLint v9 nemá vestavěný HTML formatter); použij flat config `eslint.config.js` pro CommonJS + Jest globály v `test/**`.
- Pro Jest HTML report nainstaluj `jest-html-reporter` do `devDependencies` (coverage HTML generuje `uu_appg01_devkit test` do `target/coverage/index.html`).
- Skripty v `package.json` (`-server`):
  ```json
  "lint": "eslint app scripts test",
  "lint:report": "eslint app scripts test -f eslint-formatter-html -o reports/eslint-report.html && eslint app scripts test -f json -o reports/eslint-report.json",
  "test:report": "JEST_HTML_REPORTER_OUTPUT_PATH=reports/jest-report.html uu_appg01_devkit test --json --outputFile=reports/jest-report.json --reporters=default --reporters=jest-html-reporter",
  "report": "npm run lint:report && npm run test:report"
  ```
- Pozn.: U `lint:report` se JSON vygeneruje s `&&` jen při exit code `0` (pokud chceš oba reporty i při nálezu chyb, použij `;` nebo dva samostatné kroky).

## Checklist před odevzdáním (BBSY)
- [ ] `npm start` spouští pouze aplikaci, NIKOLI testy.
- [ ] `npm test` projde a obsahuje izolovaný unit test ABL bez reálné sítě a DB.
- [ ] `npm run lint` (ESLint) projde bez chyb (0 errors).
- [ ] `npm run report` vygeneruje `reports/eslint-report.{html,json}`, `reports/jest-report.{html,json}` a coverage `target/coverage/index.html`.
- [ ] Aktualizovaný `test/insomnia/insomnia-workspace.json` (a `requests/demo.http`) obsahuje všechny nové endpointy včetně příkladů payloadů.
- [ ] `npm run db:reset` (nebo zdokumentovaný postup) vrátí aplikační tabulky/kolekce do čistého stavu pro opakovatelné demo (zejména po `db:seed:explain`).
- [ ] Init/seed skript je opakovatelný a vytvoří požadovaná testovací data.
- [ ] Validace vstupů + srozumitelné chyby (400 neplatný vstup, 404 neexistující záznam, 409 nedostupná položka).
- [ ] MongoDB `explain("executionStats")` proveden na skutečné aplikační kolekci a reálném dotazu před i po vytvoření indexu; uloženo včetně interpretace (`COLLSCAN` vs `IXSCAN`, `totalDocsExamined`, `totalKeysExamined`, dopad na zápisy a místo).
- [ ] `README.md` obsahuje: spuštění, konfiguraci obou DB, inicializaci dat, příklady API volání a známá omezení.
- [ ] V repozitáři nejsou žádné secrets ani `.env` s reálnými údaji.
