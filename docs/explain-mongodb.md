# MongoDB `explain("executionStats")` — `trial_loans` před a po indexu

Měření bylo provedeno na skutečné aplikační kolekci `trial_loans` v databázi `workshop` (MongoDB 8.0) nad **10 001 dokumenty** (10 000 záznamů z `npm run db:seed:explain` + 1 reálná výpůjčka z E2E testu, celkem 11 výpůjček pro reálného uživatele `user-1` z tabulky `trial_users`).

## Měřený dotaz (shodný s `TrialMongoDao.listLoansByUserId("user-1")`)

```js
db.trial_loans
  .find(
    { userId: "user-1" },
    { _id: 0, id: 1, userId: 1, itemId: 1, createdAt: 1 }
  )
  .sort({ createdAt: -1 })
  .explain("executionStats")
```

---

## 1. PŘED vytvořením indexu (`COLLSCAN`)

```json
{
  "winningPlan": {
    "isCached": false,
    "stage": "SORT",
    "sortPattern": {
      "createdAt": -1
    },
    "memLimit": 104857600,
    "type": "simple",
    "inputStage": {
      "stage": "PROJECTION_SIMPLE",
      "transformBy": {
        "_id": 0,
        "id": 1,
        "userId": 1,
        "itemId": 1,
        "createdAt": 1
      },
      "inputStage": {
        "stage": "COLLSCAN",
        "filter": {
          "userId": {
            "$eq": "user-1"
          }
        },
        "direction": "forward"
      }
    }
  },
  "executionStats": {
    "executionSuccess": true,
    "nReturned": 11,
    "executionTimeMillis": 3,
    "totalKeysExamined": 0,
    "totalDocsExamined": 10001
  }
}
```

---

## 2. Vytvoření indexu

```js
db.trial_loans.createIndex({ userId: 1 }, { name: "trial_loans_user_id_idx" })
```

---

## 3. PO vytvoření indexu (`IXSCAN` + `FETCH`)

```json
{
  "winningPlan": {
    "isCached": false,
    "stage": "SORT",
    "sortPattern": {
      "createdAt": -1
    },
    "memLimit": 104857600,
    "type": "simple",
    "inputStage": {
      "stage": "PROJECTION_SIMPLE",
      "transformBy": {
        "_id": 0,
        "id": 1,
        "userId": 1,
        "itemId": 1,
        "createdAt": 1
      },
      "inputStage": {
        "stage": "FETCH",
        "inputStage": {
          "stage": "IXSCAN",
          "keyPattern": {
            "userId": 1
          },
          "indexName": "trial_loans_user_id_idx",
          "isMultiKey": false,
          "multiKeyPaths": {
            "userId": []
          },
          "isUnique": false,
          "isSparse": false,
          "isPartial": false,
          "indexVersion": 2,
          "direction": "forward",
          "indexBounds": {
            "userId": [
              "[\"user-1\", \"user-1\"]"
            ]
          }
        }
      }
    }
  },
  "executionStats": {
    "executionSuccess": true,
    "nReturned": 11,
    "executionTimeMillis": 1,
    "totalKeysExamined": 11,
    "totalDocsExamined": 11
  }
}
```

---

## Srovnání a interpretace

| Metrika | Před indexem | Po indexu (`trial_loans_user_id_idx`) |
|---|---|---|
| Strategie čtení | `COLLSCAN` | `IXSCAN` → `FETCH` |
| `nReturned` | 11 | 11 |
| `totalKeysExamined` | 0 | 11 |
| `totalDocsExamined` | **10 001** | **11** |
| `executionTimeMillis` | 3 ms | 1 ms |

- **Co se změnilo:** Bez indexu muselo MongoDB projít všech **10 001** dokumentů v kolekci (`COLLSCAN`), aby našlo 11 výpůjček uživatele `user-1`. Po vytvoření indexu `{ userId: 1 }` přečetlo B-tree indexem jen **11 klíčů** (`IXSCAN`) a načetlo přesně **11 dokumentů** (`FETCH`). Poměr přečtených k vráceným dokumentům klesl z `909:1` na ideálních `1:1`.
- **Řazení (`SORT`):** Nad vrácenou podmnožinou (11 dokumentů) stále probíhá in-memory `SORT` podle `createdAt: -1`. Pro malé počty výpůjček na uživatele je to zanedbatelné; u velkých historií by šlo fázi `SORT` zcela odstranit složeným indexem `{ userId: 1, createdAt: -1 }`.
- **Dopad na zápisy a místo:** Každý sekundární index zabírá dodatečné místo na disku i v RAM (WiredTiger cache) a zpomaluje zápisy (`insert`, `update`, `delete`), protože databáze musí aktualizovat nejen kolekci, ale i B-tree strukturu indexu. U dotazu `loan/listByUser` je tento kompromis výhodný, protože výrazně šetří čtení při růstu kolekce.
