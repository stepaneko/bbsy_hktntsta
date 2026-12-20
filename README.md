# BBSY Trial — Výpůjčky vybavení (`uuAppServer`)

Backendová aplikace nad frameworkem **uuAppServer** (Node.js) kombinující **PostgreSQL 17** (`trial_users`, `trial_items`) a **MongoDB 8.0** (`trial_loans`) se striktním oddělením vrstev (Controller → ABL → DAO).

## Architektura vrstev (`uu_hktntsta_maing01-server/app/`)

- **HTTP / Controller** (`app/api/controllers/trial-controller.js`, `app/api/validation_types/trial-types.js`, `app/api/errors/trial-error.js`): příjem požadavku, validace `dtoIn` schématem, mapování doménových chyb na HTTP statusy (`400`, `404`, `409`, `503`).
- **ABL** (`app/abl/trial-abl.js`): čistá doménová logika bez přímých SQL/Mongo dotazů (cross-DB kontrola `User`/`Item` v PG, výpočet dostupnosti z `trial_loans` v MongoDB, generování `id` a `createdAt`). Přijímá DAO přes konstruktor (DI) pro izolované unit testy.
- **DAO** (`app/dao/trial-pg-dao.js`, `app/dao/trial-mongo-dao.js`): parametrizované SQL dotazy (`pg`) a přímý oficiální driver `mongodb` nad databází `workshop`.

---

## 1. Předpoklady a spuštění databází (Docker Compose)

- Node.js 22+ (ověřeno na Node.js `v26.13.1`)
- Docker + Docker Compose s běžícími kontejnery:
  - **PostgreSQL 17** na `127.0.0.1:55432` (databáze `workshop`)
  - **MongoDB 8.0** na `127.0.0.1:27028` (databáze `workshop`, pro interní store uuAppServeru `uu_hktntsta`)

Spuštění workshopového Docker Compose stacku (ve složce s `docker-compose.yml`):

```bash
docker compose up -d
docker ps
```

---

## 2. Konfigurace `.env`

V adresáři `uu_hktntsta_maing01-server/` zkopíruj šablonu `.env.example` do lokálního `.env` (soubor `.env` je v `.gitignore` a nepatří do Gitu):

```bash
cd uu_hktntsta_maing01-server
cp .env.example .env
```

Vyplň přihlašovací údaje v `uu_hktntsta_maing01-server/.env`:

```env
DATABASE_URL=postgresql://<user>:<password>@127.0.0.1:55432/workshop
MONGODB_URI=mongodb://<user>:<password>@127.0.0.1:27028/workshop?authSource=admin
```

Instalace závislostí (pokud ještě neproběhla):

```bash
npm install
```

---

## 3. Inicializace dat a uuAppServer workspace

V adresáři `uu_hktntsta_maing01-server/` spusť oba idempotentní inicializační skripty:

```bash
# 1) Vytvoření tabulek trial_users, trial_items (vč. CHECK constraintů a reserved_count) a vložení testovacích dat
npm run db:seed

# 2) Aktivace uuSubAppInstance (asid) a uuAppWorkspace (awid) v MongoDB (sysState: "active")
npm run app:init

# Reset dat do čistého stavu pro opakovatelné demo (smaže trial_loans a vynuluje reserved_count)
npm run db:reset
```

Seed vytvoří mj. uživatele `user-1`, `user-2` a položky `item-1` (`total = 1`), `item-2` (`total = 3`), `item-3` (`total = 2`).

---

## 4. Spuštění aplikace a testů

```bash
cd uu_hktntsta_maing01-server

# Spuštění samotné aplikace na http://127.0.0.1:8080 (nespouští testy)
npm start

# Spuštění celé testovací sady (vč. izolovaného unit testu ABL)
npm test

# Spuštění pouze izolovaného unit testu ABL bez sítě a DB
npx jest test/trial/trial-abl.test.js

# Statická kontrola kódu (ESLint)
npm run lint

# Generování HTML a JSON reportů do reports/ (ESLint + Jest + coverage v target/coverage/)
npm run lint:report
npm run test:report
npm run report

# Ověření souběhu (5 souběžných POST loan/create na poslední kus item-1 -> 1× 200, 4× 409)
npm run verify:concurrency
```

---

## 5. Příklady API volání

Základní URL workspace:
`BASE="http://127.0.0.1:8080/uu-hktntsta-maing01/11111111111111111111111111111111-00000000000000000000000000000000"`

Kompletní sada požadavků je připravena v [requests/demo.http](requests/demo.http) (VS Code REST Client) i v exportu pro Insomnia [uu_hktntsta_maing01-server/test/insomnia/insomnia-workspace.json](uu_hktntsta_maing01-server/test/insomnia/insomnia-workspace.json) (složka `BBSY Trial — Loans API`, prostředí `localhost`).

```bash
# Healthcheck (PG + MongoDB) -> 200 OK (při výpadku DB 503)
curl -s "$BASE/health"

# Výpis položek včetně počtu volných kusů -> 200 OK
curl -s "$BASE/item/list"

# Vytvoření výpůjčky -> 200 OK (při 0 volných kusech 409 Conflict)
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"userId":"user-1","itemId":"item-1"}' \
  "$BASE/loan/create"

# Výpis výpůjček uživatele -> 200 OK (při neexistujícím uživateli 404)
curl -s "$BASE/loan/listByUser?userId=user-1"

# Neplatný vstup (whitespace-only) -> 400 Bad Request
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"userId":"   ","itemId":"item-1"}' \
  "$BASE/loan/create"
```

---

## 6. MongoDB `explain("executionStats")` před a po indexu

Opakovatelný skript vloží 10 000 testovacích výpůjček do reálné kolekce `trial_loans` (10 pro `user-1`) a před měřením odstraní případný index nad `userId`:

```bash
cd uu_hktntsta_maing01-server
npm run db:seed:explain
```

Detailní výstupy `explain("executionStats")` před a po vytvoření indexu `trial_loans_user_id_idx` (`{ userId: 1 }`) včetně interpretace jsou uloženy v [docs/explain-mongodb.md](docs/explain-mongodb.md).

Stručné shrnutí výsledků nad 10 001 dokumenty (`loan/listByUser` pro `user-1`):
- **Před indexem (`COLLSCAN`)**: `totalDocsExamined = 10 001`, `totalKeysExamined = 0`, `nReturned = 11`, `executionTimeMillis = 3 ms`.
- **Po indexu (`IXSCAN` → `FETCH`)**: `totalDocsExamined = 11`, `totalKeysExamined = 11`, `nReturned = 11`, `executionTimeMillis = 1 ms`.

---

## 7. Známá omezení

- **Chybí autentizace a autorizace uživatelů:** Všechny trial endpointy jsou v `profiles.json` nastaveny jako `Public` a `userId` posílá klient v požadavku. V produkci by identitu uživatele musel předávat ověřený OIDC token / session.
- **Souběh (concurrency) napříč PostgreSQL a MongoDB:** Ochrana před souběžnou rezervací posledního kusu je řešena atomickým podmíněným updatem v PostgreSQL (`UPDATE trial_items SET reserved_count = reserved_count + 1 WHERE id = $1 AND reserved_count < total`) s kompenzačním uvolněním (`releaseItemUnit`) při selhání zápisu do MongoDB (ověřitelné přes `npm run verify:concurrency`). Zbývající teoretické omezení bez distribuovaného outboxu je náhlý pád Node.js procesu přesně mezi úspěšnou rezervací v PostgreSQL a zápisem do MongoDB (resp. při selhání samotné kompenzace), což by v produkci řešil transakční outbox nebo periodická rekonciliace.
- **Single-tenant data a rozsah CRUD:** Tabulky `trial_users`, `trial_items` a kolekce `trial_loans` nesegmentují data podle `awid`. Správa uživatelů a položek probíhá přes idempotentní seed (`npm run db:seed`), nikoli přes samostatné `create` endpointy.
