---
trigger: always_on
---

# Skill: Hybrid PostgreSQL + MongoDB Patterns

## Konfigurace, izolace a kompatibilita balíčků
- Připojovací údaje výhradně přes proměnné prostředí (`DATABASE_URL`, `MONGODB_URI` / `env/development.json`), nikdy necommitovat reálná hesla mimo lokální `.env.example`.
- Všechny tabulky v PG a kolekce v MongoDB pojmenuj s jasným prefixem projektu, aby nekolidovaly s jinými projekty ve sdílené databázi `workshop`.
- **MongoDB v uuAppServer projektech:** Pro doménové kolekce používej přímý oficiální driver `mongodb` (připojený přes `MONGODB_URI` z `.env`), aby zůstaly oddělené od interního `uuAppObjectStore` a byly čistě ověřitelné přes `explain("executionStats")`. V `env/development.json` nasměruj `primary` na stejný Docker MongoDB server (vlastní interní DB, např. `uu_system`), aby `uuAppServer` čistě nastartoval.
- **Instalace balíčků (uuAppServer v6):** Instaluj vždy `npm install pg mongodb@^6 dotenv` — driver `mongodb` v7 koliduje s `uu_app_objectstoreg02-mongo` v `uu_appg01_server@^6`.

## Cross-DB integrita
- Referenční integritu mezi PG a MongoDB ověřuj v ABL (nikoli v DAO).
- Pořadí zpracování požadavku (Varianta A):
  1. **Controller:** Validace schématu `dtoIn`.
  2. **ABL:** Ověření existence entit v PostgreSQL.
  3. **ABL:** Ověření byznys pravidel (např. dostupnost).
  4. **ABL → DAO:** Zápis dat (s kompenzací při selhání druhého úložiště).

## Ochrana souběhu (Concurrency / Race Condition)
- Mezi PG a MongoDB neexistuje nativní distribuovaná ACID transakce.
- Kritickou sekci (např. rezervace posledního kusu) vynucuj atomicky v PostgreSQL:
  - Buď transakcí se zámkem řádku (`SELECT ... FROM ... WHERE id = $1 FOR UPDATE`),
  - Nebo atomickým podmíněným updatem (`UPDATE ... SET reserved_count = reserved_count + 1 WHERE id = $1 AND reserved_count < total RETURNING *`).
- Pokud následný zápis do MongoDB selže, proveď v `catch` kompenzační operaci v PostgreSQL.

## Seed, inicializace a reset pro demo
- Init a seed skripty musí být idempotentní (`CREATE TABLE IF NOT EXISTS`, `INSERT ... ON CONFLICT DO NOTHING` / upsert).
- Invarianty vynucuj i přímo v PostgreSQL přes `CHECK` constrainty v `CREATE TABLE IF NOT EXISTS` (např. `char_length(btrim(name)) BETWEEN 1 AND 120`, `total > 0`).
- Pokud skript `db:seed:explain` vkládá tisíce testovacích záznamů do ostré aplikační kolekce (kvůli `explain("executionStats")`), připrav také skript `db:reset` (nebo v dokumentaci uveď postup smazání benchmarkových dat + opakovaný `db:seed`), aby benchmark nevyčerpal dostupnost reálných položek při demu.
