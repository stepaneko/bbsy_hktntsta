---
trigger: always_on
---

# Skill: Hybrid PostgreSQL + MongoDB Patterns

## Konfigurace a izolace
- Připojovací údaje výhradně přes proměnné prostředí (`DATABASE_URL`, `MONGODB_URI` / `env/development.json`), nikdy necommitovat reálná hesla mimo lokální `.env.example`.
- Všechny tabulky v PG a kolekce v MongoDB pojmenuj s jasným prefixem projektu, aby nekolidovaly s jinými projekty ve sdílené databázi `workshop`.
- MongoDB v uuAppServer projektech: Pro doménové kolekce používej přímý oficiální driver mongodb (připojený přes MONGODB_URI z .env), aby zůstaly oddělené od interního uuAppObjectStore a byly čistě ověřitelné přes explain("executionStats"). V env/development.json nasměruj primary na stejný Docker MongoDB server (vlastní DB, např. uu_system), aby uuAppServer čistě nastartoval.
- Instalace balíčků: Instaluj vždy npm install pg mongodb@^6 dotenv (driver mongodb v7 koliduje s uu_app_objectstoreg02-mongo v uu_appg01_server@^6).

## Cross-DB integrita
- Referenční integritu mezi PG a MongoDB ověřuj v ABL (nikoli v DAO).
- Vstupní pořadí v ABL: 1. Validace schématu -> 2. Ověření existence entit v PG -> 3. Ověření byznys pravidel (např. dostupnost) -> 4. Zápis.

## Ochrana souběhu (Concurrency / Race Condition)
- Mezi PG a MongoDB neexistuje nativní distribuovaná ACID transakce.
- Kritickou sekci (např. rezervace posledního kusu) vynucuj atomicky v PostgreSQL:
  - Buď transakcí se zámkem řádku (`SELECT ... FROM ... WHERE id = $1 FOR UPDATE`),
  - Nebo atomickým podmíněným updatem (`UPDATE ... SET reserved_count = reserved_count + 1 WHERE id = $1 AND reserved_count < total RETURNING *`).
- Pokud následný zápis do MongoDB selže, proveď v `catch` kompenzační operaci v PostgreSQL.

## Seed a inicializace
- Init a seed skripty musí být idempotentní (`CREATE TABLE IF NOT EXISTS`, `INSERT ... ON CONFLICT DO NOTHING` / upsert).
