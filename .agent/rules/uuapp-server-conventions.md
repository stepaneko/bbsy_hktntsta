---
trigger: always_on
---

# Skill: uuAppServer Node.js Conventions (v6 / g01)

## Architektura vrstev (striktní oddělení — Varianta A)
1. **Controller** (`app/api/controllers/<entity>-controller.js`):
   - Přijímá pouze `ucEnv`. Extrahuje `awid` (`ucEnv.getUri().getAwid()`), `dtoIn` (`ucEnv.getDtoIn()`), případně `session` a `authorizationResult`.
   - Provádí schématovou validaci `dtoIn` přes `Validator` + `ValidationHelper.processValidationResult(...)` (krok 1 — nejlevnější).
   - Volá ABL, sestavuje `dtoOut` s povinným klíčem `uuAppErrorMap` a překládá doménové chyby z ABL (`DomainError`) na `UseCaseError` (HTTP `400`/`404`/`409`/`503`).
   - Žádná byznys logika ani přímý přístup do DB.
2. **ABL** (`app/abl/<entity>-abl.js`):
   - Čistý JavaScript bez závislosti na HTTP a frameworku `uu_appg01_server`.
   - Implementuje doménová pravidla, cross-DB ověření vazeb a volání DAO.
   - Při porušení doménových pravidel vyhazuje lehkou `DomainError` (s kódem a diagnostickými daty).
   - Kroky v ABL komentuj podle scénáře (`// hds 1`, `// A1`, `// A2`...).
   - Umožni dependency injection DAO i pomocných generátorů přes parametry factory funkce (např. `createLoanAbl({ pgDao, mongoDao, idGenerator, now })`) s výchozími hodnotami na reálné DAO pro izolované offline unit testy bez DB.
3. **DAO**:
   - **PostgreSQL** (`app/dao/<entity>-pg-dao.js` + sdílený pool v `app/dao/db/`): nad `pg` Pool, parametrizované dotazy (`$1, $2`), žádná byznys logika, nikdy nepředávat celý `dtoIn`.
   - **MongoDB** (`app/dao/<entity>-mongo-dao.js`): pro BBSY hybridní projekty (PG + MongoDB) používej výchozí přímý oficiální driver `mongodb` (viz `hybrid-pg-mongo-patterns.md`). `UuObjectDao` + `awid` + `app/config/persistence.json` použij pouze tehdy, pokud zadání výslovně vyžaduje `uuAppObjectStore`.

## Pojmenování souborů a entit
- Soubory, funkce, proměnné a routy pojmenovávej striktně podle doménových entit (`user-`, `item-`, `loan-`), NIKOLI podle generických nebo projektových prefixů (`trial-`, `hktntsta-`).
- Příklad rozdělení: `item-controller.js`, `item-abl.js`, `item-pg-dao.js`, `loan-controller.js`, `loan-abl.js`, `loan-mongo-dao.js`, `health-controller.js`.
- Prefixy pro izolaci v databázi (názvy tabulek/kolekcí) odděl od názvů JS modulů a proměnných v kódu.

## Funkcionální styl (funkce místo tříd)
- Preferuj čisté funkce a factory funkce (např. `createLoanAbl({ pgDao, mongoDao, idGenerator, now })` vracející objekt s metodami) před ES6 `class`.
- Controllery a DAO exportuj jako plain objekty s metodami (nebo vytvořené přes factory funkci) — `uuAppServer` z `mappings.json` volá metody přes `module[methodName]`, takže třída není nutná.
- Výjimka: `class` použij pouze tam, kde to vyžaduje dědičnost frameworku nebo standardních chyb (`extends UseCaseError`, `extends Error`, případně `extends UuObjectDao` u `uuAppObjectStore`).

## Pojmenování a API pravidla
- uuCmd: `<entity>/<operation>` v `lowerCamelCase` (např. `item/list`, `loan/create`, `loan/listByUser`).
- HTTP metody: `GET` pro čtení (`get`, `list`, `health`), `POST` pro změny dat (`create`, `update`, `delete`) nebo velké `dtoIn`.
- Registrace commandu: vždy ve 2 souborech — `app/config/mappings.json` (`realization`, `httpMethod`, `type: "CMD"`) a `app/config/profiles.json`.
- **Autentizace vs. `Public`:** Profil `"Public"` v `profiles.json` používej jen pro veřejné endpointy (`health`, veřejný katalog nebo zjednodušený trial bez auth). U autentizovaných endpointů na ostrém hackatonu nekopíruj `"Public"` automaticky — řiď se zadáním (např. `profiles.json` + `session` / externí IdP / JWT / auth middleware).
- List commandy: vracejí klíč `itemList` a (pokud je stránkování relevantní) `pageInfo` (`pageIndex`, `pageSize`, `total`).
- Validace: soubory v `app/api/validation_types/`, vždy omezené délky stringů a polí; názvy `<entity><Operation>DtoInType`.
- Chyby: dědí z bázové `UseCaseError` třídy aplikace (`app/api/errors/`). Kód chyby ve formátu `<vendor>-<uuApp>-<uuSubApp>/<uuCmd>/<errorCode>` (např. `unsupportedKeys`, `invalidDtoIn`, `<entity>NotFound`). V parametrech chyby vracej diagnostická data (např. ID entity).
- Indexy v MongoDB: nevytvářej zbytečné indexy "pro jistotu"; pokud je použit `uuAppObjectStore`, každý index musí začínat na `awid` (např. `{ awid: 1, userId: 1 }`).

## Stránkování (List uuCmds)
- Validace v `app/api/validation_types/`:
  ```js
  pageInfo: shape({
    pageIndex: integer(),
    pageSize: integer()
  })
  ```
- Výchozí hodnoty: `pageIndex: 0`, `pageSize: 1000` (číslováno od 0).
- U PostgreSQL i přímého `mongodb` driveru dodrž jednotný kontrakt `{ itemList, pageInfo: { pageIndex, pageSize, total } }` (v `UuObjectDao` to vrací přímo `super.find({ awid, ...criteria }, pageInfo)`).

## Kompenzace u multi-store zápisů
- Pokud operace zapisuje do dvou nezávislých úložišť (např. PG + MongoDB nebo ObjectStore + BinaryStore), musí `catch` blok v ABL provést kompenzační rollback prvního zápisu, pokud druhý selže.

## Binární data (pouze pokud zadání vyžaduje soubory/obrázky)
- Jednoduchý upload/download bez vlastní logiky: `uu_appg01_binarystore-cmd` + registrace v `profiles.json` a URI `binary` v `env/development.json`.
- S vlastní byznys logikou: `uu_appg01_binarystore` (`UuBinaryDao` -> `insertFromStream`, `openDownloadStream`, `deleteOne`), v controlleru `ucEnv.setBinaryDtoOut(dtoOut, dtoIn.contentDisposition)`, validace typu `binary()` a `oneOf(["inline", "attachment"])`.

## Poznámky k běhu a testování (v6)
- **Inicializace čisté DB (`asid`/`awid`):** Nad prázdnou MongoDB vrací `uuAppServer` chybu `503 uu-app-workspace/forbiddenAsidSysState` (`currentSysState: "created"`). Připrav idempotentní skript `scripts/app-init.js` (`npm run app:init`), který v interní DB dle `env/development.json` provede upsert `sysUuSubAppInstance` (`asid`) a `sysUuAppWorkspace` (`awid`) se stavem `sysState: "active"`.
- **In-memory cache a restart:** Běžné změny JS kódu v `app/` přenačte `nodemon` automaticky, ale po úpravě `mappings.json` / `profiles.json` (`uu_appg01_devkit` je kopíruje do `target/` při startu) a po prvním `npm run app:init` (in-memory cache `sysState` v `uu_appg01_workspace`) proveď ruční restart `npm start`.
- **Jednotné `asid`/`awid`:** Hodnoty `asid` a `awid` drž shodné v `env/development.json`, `scripts/app-init.js`, `requests/demo.http` i v prostředí `localhost` v `test/insomnia/insomnia-workspace.json`.
- **Izolace testovací DB (`env/test.json`):** `env/test.json` nech bez `uuSubAppDataStoreMap` (pak `uu_appg01_server-test` automaticky spustí izolované `mongodb-memory-server`), případně v něm nastav jiný název DB než v `env/development.json`, aby `npm test` nemazal inicializovaný vývojový workspace.
- **Validace neprázdných stringů:** Pro odmítnutí prázdných i whitespace-only vstupů používej `string(/^(?!\s*$).{1,128}$/).isRequired()`.
- **Offline unit testy ABL (Jest):** `uu_appg01_devkit test` běží nad Jestem; izolované unit testy ABL piš s Jest globály (`describe`, `test`, `expect`, `jest.fn()`) a mocky pro DAO — dají se rychle spouštět i napřímo a offline přes `npx jest <cesta-k-testu>`.
