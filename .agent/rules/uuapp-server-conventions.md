---
trigger: always_on
---

# Skill: uuAppServer Node.js Conventions (v6 / g01)

## Architektura vrstev (striktní oddělení)
1. **Controller** (`app/api/controllers/<entity>-controller.js`):
   - Přijímá pouze `ucEnv`. Extrahuje `awid` (`ucEnv.getUri().getAwid()`), `dtoIn` (`ucEnv.getDtoIn()`), případně `session` a `authorizationResult`.
   - Deleguje vše na ABL. Žádná byznys logika ani přímý přístup do DB.
2. **ABL** (`app/abl/<entity>-abl.js`):
   - Krok 1 (nejlevnější): Validace `dtoIn` přes `Validator` + `ValidationHelper.processValidationResult(...)`.
   - Krok 2: Byznys pravidla, cross-DB ověření vazeb, volání DAO.
   - Krok 3: Sestavení `dtoOut` s povinným klíčem `uuAppErrorMap`.
   - Kroky v ABL komentuj podle scénáře (`// hds 1`, `// A1`, `// A2`...).
   - Umožni dependency injection DAO v konstruktoru (default = reálná DAO) pro izolované unit testy bez DB.
3. **DAO**:
   - MongoDB: dědí z `UuObjectDao`, registrováno v `app/config/persistence.json`. Každá metoda bere `awid` jako první parametr. Žádná byznys logika, nikdy nepředávat celý `dtoIn`.
   - PostgreSQL: vlastní DAO nad `pg` Pool (`app/dao/pg/`), parametrizované dotazy (`$1, $2`), žádný `dtoIn` jako parametr.

## Pojmenování a API pravidla
- uuCmd: `<entity>/<operation>` v `lowerCamelCase` (např. `item/list`, `loan/create`, `loan/list`).
- HTTP metody: `GET` pro čtení (`get`, `list`, `health`), `POST` pro změny dat (`create`, `update`, `delete`) nebo velké `dtoIn`.
- Registrace commandu: vždy ve 2 souborech — `app/config/mappings.json` (`realization`, `httpMethod`, `type: "CMD"`) a `app/config/profiles.json` (pro neautentizované endpointy profil `"Public"`).
- List commandy: vracejí klíč `itemList` a `pageInfo` (`pageIndex`, `pageSize`, `total`).
- Validace: soubory v `app/api/validation_types/`, vždy omezené délky stringů a polí; názvy `<entity><Operation>DtoInType`.
- Chyby: dědí z bázové `UseCaseError` třídy aplikace (`app/api/errors/`). Kód chyby ve formátu `<vendor>-<uuApp>-<uuSubApp>/<uuCmd>/<errorCode>` (např. `unsupportedKeys`, `invalidDtoIn`, `<entity>DoesNotExist`). V parametrech chyby vracej diagnostická data (např. ID entity).
- Indexy v MongoDB: vždy začínají na `awid` (např. `{ awid: 1, userId: 1 }`). Nevytvářej zbytečné indexy "pro jistotu".

## Stránkování (List uuCmds)
- Validace v `app/api/validation_types/`:
  ```js
  pageInfo: shape({
    pageIndex: integer(),
    pageSize: integer()
  })
  ```
- Výchozí hodnoty: `pageIndex: 0`, `pageSize: 1000` (číslováno od 0).
- V MongoDB (`UuObjectDao`): volej přímo `super.find({ awid, ...criteria }, pageInfo)` — vrací rovnou `{ itemList, pageInfo: { pageIndex, pageSize, total } }`.
- V PostgreSQL DAO: dodrž stejný kontrakt `{ itemList, pageInfo: { pageIndex, pageSize, total } }` pomocí `LIMIT / OFFSET` a `COUNT(*)`, ať jsou všechny list endpointy konzistentní.

## Kompenzace u multi-store zápisů
- Pokud operace zapisuje do dvou nezávislých úložišť (např. PG + MongoDB nebo ObjectStore + BinaryStore), musí `catch` blok v ABL provést kompenzační rollback prvního zápisu, pokud druhý selže.

## Binární data (pouze pokud zadání vyžaduje soubory/obrázky)
- Jednoduchý upload/download bez vlastní logiky: `uu_appg01_binarystore-cmd` + registrace v `profiles.json` a URI `binary` v `env/development.json`.
- S vlastní byznys logikou: `uu_appg01_binarystore` (`UuBinaryDao` -> `insertFromStream`, `openDownloadStream`, `deleteOne`), v controlleru `ucEnv.setBinaryDtoOut(dtoOut, dtoIn.contentDisposition)`, validace typu `binary()` a `oneOf(["inline", "attachment"])`.

## Poznámky k běhu (v6)
- **Inicializace čisté DB (`asid`/`awid`):** Nad prázdnou MongoDB vrací `uuAppServer` chybu `503 uu-app-workspace/forbiddenAsidSysState` (`currentSysState: "created"`). Připrav idempotentní skript `scripts/app-init.js` (`npm run app:init`), který v interní DB (`uu_hktntsta` / dle `env/development.json`) provede upsert `sysUuSubAppInstance` (`asid`) a `sysUuAppWorkspace` (`awid`) se stavem `sysState: "active"`.
- **Validace neprázdných stringů:** Pro odmítnutí whitespace-only vstupů používej `string(/^(?!\s*$).{1,128}$/).isRequired()`.
- **Restart po změně configu:** Po úpravě `mappings.json` nebo `profiles.json` je nutný restart `npm start` (devkit je kopíruje do `target/` při startu).
