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
- Repozitář (`git init` + push čisté kostry na remote) založ hned v Fázi 0 před prvním kódem.
- Po každém ověřeném kroku udělej malý, srozumitelný commit (usnadňuje `git diff` review změn od AI i práci ve dvojici).
- Před prvním commitem vždy ověř `git check-ignore -v <cesta>/.env`, že tajné údaje nejsou verzovány.

## Checklist před odevzdáním (BBSY)
- [ ] `npm start` spouští pouze aplikaci, NIKOLI testy.
- [ ] `npm test` projde a obsahuje izolovaný unit test ABL bez reálné sítě a DB.
- [ ] Init/seed skript je opakovatelný a vytvoří požadovaná testovací data.
- [ ] Validace vstupů + srozumitelné chyby (400 neplatný vstup, 404 neexistující záznam, 409 nedostupná položka).
- [ ] MongoDB `explain("executionStats")` proveden na skutečné aplikační kolekci a reálném dotazu před i po vytvoření indexu; uloženo včetně interpretace (`COLLSCAN` vs `IXSCAN`, `totalDocsExamined`, `totalKeysExamined`, dopad na zápisy a místo).
- [ ] `README.md` obsahuje: spuštění, konfiguraci obou DB, inicializaci dat, příklady API volání a známá omezení.
- [ ] V repozitáři nejsou žádné secrets ani `.env` s reálnými údaji.
