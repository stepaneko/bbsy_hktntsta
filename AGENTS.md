# Projekt: BBSY Trial — Výpůjčky vybavení (uuAppServer)

## Tech stack & prostředí
- Node.js 24, framework uuAppServer (Unicorn), PostgreSQL 17, MongoDB 8.0.
- Databáze běží v Dockeru: PG na 127.0.0.1:55432, MongoDB na 127.0.0.1:27028 (databáze `workshop`).
- Konfigurace výhradně přes proměnné prostředí (`.env`, do Gitu jen `.env.example`).

## Architektonická pravidla
- Striktní oddělení vrstev:
  1. HTTP / Controller vrstva: pouze příjem požadavku, schématová validace a mapování odpovědi/chyb.
  2. ABL (Application Business Logic): doménová pravidla, cross-DB kontrola vazeb (User a Item v PG, Loan v MongoDB), výpočet dostupnosti. Žádné přímé SQL ani Mongo dotazy.
  3. DAO vrstva: oddělené DAO pro PostgreSQL (`pg`) a MongoDB. Žádná byznys logika.
- Všechny databázové objekty prefixuj `trial_` (`trial_users`, `trial_items`, `trial_loans`).
- `npm start` musí spustit výhradně aplikaci, nikoli testy.

## Pracovní disciplína (Karpathy principles)
- Think Before Coding: Před implementací vždy předlož stručný návrh a počkej na schválení.
- Simplicity First: Piš minimální, čitelný kód bez zbytečných abstrakcí. Musím být schopen každý řádek vysvětlit bez AI.
- Surgical Changes: Pracuj v malých krocích (1 úkol = 1 logický celek).
- Goal-Driven Execution: Po každé implementaci spusť relevantní test nebo ověřovací příkaz a reportuj skutečný výsledek.
