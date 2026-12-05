# Cata de Vinos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA móvil donde un grupo fijo puntúa vinos (0–5, medios puntos) desde cada móvil, con ganador por cata y ranking global, sobre Supabase.

**Architecture:** SPA estática (Vite + React + TS) que habla directamente con Supabase (Postgres + RLS + Realtime + Anonymous Auth). La seguridad vive en `supabase/schema.sql` (RLS + RPC `join_group` + triggers). Los rankings se calculan en el cliente con funciones puras testeadas (`src/lib/ranking.ts`) a partir de filas crudas — *cambio respecto al spec (vistas SQL)*: más fácil de testear y el volumen es mínimo.

**Tech Stack:** Vite 6, React 18, TypeScript, `@supabase/supabase-js` v2, `vite-plugin-pwa`, Vitest + @testing-library/react + jsdom, Postgres 16 local (`/usr/lib/postgresql/16/bin`) para testear el SQL.

**Spec:** `docs/superpowers/specs/2026-12-05-cata-vinos-design.md`

## Global Constraints

- Toda la interfaz en español; móvil primero; tema con tonos vino.
- Nota: 0 a 5 en pasos de 0,5. Una nota por persona y vino; editable mientras la cata está abierta.
- Solo una cata `open` a la vez (garantizado en BD).
- Sin escrituras en `wines` ni `ratings` de una cata `closed` (trigger en BD).
- Sin acceso a nada sin haber pasado `join_group(key)` (RLS sobre `allowed_users`).
- Config solo por `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`; nunca secretos en el repo.
- Desempate: media desc → nº votos desc → empate compartido (mismo puesto).
- Ranking global: solo catas cerradas; vinos con < 2 votos van a lista aparte "pocos votos".

## Review Focus

1. Dos móviles guardan la misma nota a la vez / la misma persona pulsa dos veces → upsert por `(wine_id, member_id)`, nunca filas duplicadas. (Task 2 test + Task 4 usa upsert)
2. Cerrar una cata sin vinos o sin votos → no hay ganador, la pantalla lo dice en vez de romper. (Task 3 test)
3. Fallo de red al puntuar → la estrella no se queda marcada como guardada; se muestra error y se puede reintentar. (Task 6 test)
4. Dos personas eligen el mismo nombre al unirse → `members.name` único sin distinguir mayúsculas; la UI ofrece elegir el existente. (Task 2 test)
5. Clave del grupo incorrecta → `join_group` devuelve false, no inserta en `allowed_users`, UI muestra error. (Task 2 test)

---

### Task 1: Esqueleto del proyecto

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `src/test/setup.ts`, `.env.example`, `.gitignore`

**Interfaces:**
- Produces: `npm run dev|build|test`; alias de entorno `import.meta.env.VITE_SUPABASE_URL/ANON_KEY`.

- [ ] **Step 1:** `npm create vite@latest . -- --template react-ts` (en carpeta existente, conservar `docs/`), añadir deps: `@supabase/supabase-js`, dev: `vite-plugin-pwa vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom`.
- [ ] **Step 2:** Vitest con `environment: 'jsdom'`, `setupFiles: src/test/setup.ts` (importa jest-dom). Script `"test": "vitest run"`.
- [ ] **Step 3:** `.gitignore` incluye `node_modules`, `dist`, `.env`. `.env.example` con las dos variables vacías.
- [ ] **Step 4:** Run `npm run build && npm test -- --passWithNoTests` → ambos OK.
- [ ] **Step 5:** Commit `chore: esqueleto Vite + React + Vitest`.

### Task 2: Esquema Supabase (SQL)

**Files:**
- Create: `supabase/schema.sql`, `supabase/test/auth_stub.sql`, `supabase/test/schema.test.sql`, `scripts/test-sql.sh`

**Interfaces:**
- Produces tablas (spec "Modelo de datos"): `members(id, name, created_at)`, `tastings(id, title, date, status, created_by, closed_at)`, `wines(id, tasting_id, name, winery, vintage, type, price, position, created_at)`, `ratings(id, wine_id, member_id, score, comment, updated_at)`, `allowed_users(user_id)`, `group_secret(key text)` (una fila; no legible por clientes).
- RPC: `join_group(p_key text) returns boolean` (security definer; inserta `auth.uid()` en `allowed_users` si coincide).
- Helper: `is_allowed() returns boolean`.
- `type` check in `('tinto','blanco','rosado','espumoso','dulce','otro')`.
- Índices únicos: `lower(members.name)`; parcial `tastings(status) where status='open'`; `ratings(wine_id, member_id)`.
- Trigger `block_closed_writes` en `wines` y `ratings` (insert/update/delete) → error `'La cata está cerrada'` si la cata es `closed`.
- RLS: todas las tablas `using (is_allowed())`; `group_secret` sin políticas.
- Publicación realtime: `alter publication supabase_realtime add table tastings, wines, ratings, members` (envuelto en `do $$ … if exists`).
- Al final del archivo: `insert into group_secret values ('CAMBIA-ESTA-CLAVE') on conflict do nothing;` con comentario.

- [ ] **Step 1: Test SQL fallido.** `auth_stub.sql` crea schema `auth`, función `auth.uid()` leyendo `current_setting('test.uid')::uuid`, roles `anon`/`authenticated`, y publicación `supabase_realtime`. `schema.test.sql` (con `\set ON_ERROR_STOP` y bloques `DO` que hacen `raise exception` al fallar) comprueba:
  - `join_group('mala')` = false y `allowed_users` vacío; `join_group('CAMBIA-ESTA-CLAVE')` = true.
  - como rol `authenticated` sin permitir: `select count(*) from tastings` = 0 filas visibles e insert falla.
  - segunda cata `open` → error de unicidad.
  - insertar `members` 'Ana' y 'ana' → error.
  - score 3.5 OK; 3.3 → error; 5.5 → error.
  - `insert … on conflict (wine_id, member_id) do update` dos veces → 1 fila.
  - tras `update tastings set status='closed'`, insert en ratings → error 'La cata está cerrada'.
- [ ] **Step 2:** `scripts/test-sql.sh`: initdb en dir temporal, arranca postgres en puerto 54329, carga stub + schema + test, para el servidor. Run → FAIL (schema vacío).
- [ ] **Step 3:** Escribir `supabase/schema.sql`.
- [ ] **Step 4:** Run `bash scripts/test-sql.sh` → termina con `ALL SQL TESTS PASSED`.
- [ ] **Step 5:** Commit `feat: esquema Supabase con RLS, clave de grupo y triggers`.

### Task 3: Lógica de ranking (pura)

**Files:**
- Create: `src/lib/types.ts`, `src/lib/ranking.ts`, `src/lib/ranking.test.ts`

**Interfaces:**
- `types.ts`: `Member{id,name}`, `Tasting{id,title,date,status:'open'|'closed',created_by,closed_at}`, `Wine{id,tasting_id,name,winery,vintage,type,price,position}`, `Rating{id,wine_id,member_id,score,comment,updated_at}`.
- `RankedWine = { wine: Wine; avg: number|null; votes: number; rank: number|null }`
- `rankTasting(wines: Wine[], ratings: Rating[]): RankedWine[]` — sin votos → `avg null, rank null`, al final.
- `tastingWinners(ranked: RankedWine[]): Wine[]` — todos los de `rank === 1` (vacío si nadie votó).
- `GlobalEntry = RankedWine & { tasting: Tasting; isWinner: boolean }`
- `rankGlobal(tastings, wines, ratings): { ranked: GlobalEntry[]; fewVotes: GlobalEntry[] }` — solo catas `closed`; `votes < 2` → `fewVotes`.
- `formatScore(n: number|null): string` → `"3,5"`, `"–"` para null.

- [ ] **Step 1: Tests:**
  - `rankTasting`: medias 4.5 (2 votos) y 4.0 → orden y rank 1,2; empate 4.0 con 3 votos vs 4.0 con 2 → gana 3 votos; empate total → ambos rank 1, siguiente rank 3; vino sin votos → rank null al final.
  - `tastingWinners([])` → `[]`; con empate total → 2 vinos.
  - `rankGlobal`: ignora cata open; vino con 1 voto en `fewVotes`; `isWinner` true para el ganador de su cata.
  - `formatScore(3.5)` → `'3,5'`, `formatScore(4)` → `'4,0'`, `formatScore(null)` → `'–'`.
- [ ] **Step 2:** `npx vitest run src/lib/ranking.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. Media redondeada solo al mostrar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: lógica de ranking por cata y global`.

### Task 4: Capa de datos Supabase + identidad local

**Files:**
- Create: `src/lib/supabase.ts`, `src/lib/api.ts`, `src/lib/identity.ts`, `src/lib/identity.test.ts`, `src/lib/useLiveTable.ts`

**Interfaces:**
- `supabase.ts`: `export const supabase` (persistSession true).
- `identity.ts`: `getMemberId(): string|null`, `setMemberId(id)`, `clearIdentity()` sobre `localStorage['cata.memberId']`.
- `api.ts` (todas async, lanzan `Error` con mensaje en español):
  `ensureSession()` (signInAnonymously si no hay sesión), `joinGroup(key): Promise<boolean>`, `isJoined(): Promise<boolean>` (select 1 de members sin error y RLS → usa `rpc('is_allowed')`), `listMembers()`, `createMember(name)`,
  `listTastings()`, `createTasting(title, date, createdBy)`, `setTastingStatus(id, 'open'|'closed')`, `deleteTasting(id)`,
  `listWines(tastingId?)`, `addWine(input: Omit<Wine,'id'|'position'>)`, `updateWine(id, patch)`, `deleteWine(id)`,
  `listRatings(wineIds?: string[])`, `saveRating(wineId, memberId, score, comment?)` (**upsert** `onConflict: 'wine_id,member_id'`).
- `useLiveTable<T>(load: () => Promise<T>, tables: string[]): { data: T|undefined; error: string|null; reload(): void }` — carga y se suscribe a `postgres_changes` de esas tablas; recarga en cada evento.
- SQL: añadir `is_allowed` como RPC ejecutable por `authenticated` (ya existe en Task 2).

- [ ] **Step 1:** Test `identity.test.ts`: set/get/clear sobre localStorage.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar todo el módulo. **Step 4:** `npm test` y `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat: capa de datos Supabase y suscripción en directo`.

### Task 5: Bienvenida (clave + nombre) y navegación

**Files:**
- Create: `src/screens/Welcome.tsx`, `src/screens/Welcome.test.tsx`, `src/router.ts`
- Modify: `src/App.tsx`

**Interfaces:**
- `router.ts`: hash routing mínimo. `type Route = {name:'home'}|{name:'tasting',id:string}|{name:'global'}`; `useRoute(): Route`; `go(r: Route)`. Rutas `#/`, `#/cata/:id`, `#/ranking`.
- `Welcome({ onDone(memberId: string) })`: paso 1 clave (si `!isJoined()`), paso 2 elegir nombre de la lista o crear nuevo.
- `App`: `ensureSession` → si no unido o sin `memberId` válido → `Welcome`; si no, pantalla según ruta. Muestra error si faltan variables de entorno ("Falta configurar Supabase").

- [ ] **Step 1: Tests** (mock de `../lib/api`): clave errónea → muestra "Clave incorrecta" y no avanza; clave buena → lista de nombres; crear nombre que ya existe ("ana" con "Ana" en lista) → selecciona el existente sin llamar `createMember`; elegir nombre → `onDone(id)`.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit `feat: bienvenida con clave de grupo y elección de nombre`.

### Task 6: Inicio, cata y puntuación

**Files:**
- Create: `src/components/Stars.tsx`, `src/components/Stars.test.tsx`, `src/screens/Home.tsx`, `src/screens/Tasting.tsx`, `src/screens/Tasting.test.tsx`, `src/components/WineForm.tsx`, `src/components/Podium.tsx`

**Interfaces:**
- `Stars({ value: number|null; onChange?(v: number): void; size? })`: 5 estrellas; toque en mitad izquierda = x,5, derecha = x+1; botón "0" aparte para nota 0; `aria-label="Nota 3,5 de 5"`; sin `onChange` es solo lectura.
- `Home`: cata abierta destacada (entrar), "Nueva cata" (deshabilitado con aviso si ya hay una abierta), historial de cerradas con su ganador, enlace a ranking global.
- `Tasting({ id })`: datos vía `useLiveTable(…, ['tastings','wines','ratings'])`. Pestañas **Vinos** / **Ranking**.
  - Vinos: tarjeta por vino (nombre, bodega, añada, tipo, precio) con `Stars` de mi nota, comentario opcional, media del grupo y nº votos; editar/quitar (confirm) vía `WineForm`; "Añadir vino".
  - Ranking: `rankTasting` con puesto, media, votos, y mi nota.
  - Acciones: "Cerrar cata" (confirm), y si cerrada: `Podium` con `tastingWinners` (o "Nadie ha votado" si vacío), ranking completo con comentarios, "Reabrir" (si no hay otra abierta) y "Borrar cata" (confirm).
  - Guardado de nota optimista: si `saveRating` falla, revierte la estrella y muestra "No se pudo guardar, inténtalo de nuevo".
- `WineForm({ initial?, onSubmit(input), onCancel })`: nombre obligatorio, tipo select con los 6 tipos.

- [ ] **Step 1: Tests:** `Stars` — click en mitad izquierda de la 4ª → `onChange(3.5)`, mitad derecha → 4; solo lectura no llama. `Tasting` (api mock) — `saveRating` rechaza → estrella vuelve al valor anterior y se ve el mensaje de error; cata cerrada sin votos → "Nadie ha votado"; cata cerrada oculta "Añadir vino".
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit `feat: inicio, cata en directo y puntuación con estrellas`.

### Task 7: Ranking global

**Files:**
- Create: `src/screens/GlobalRanking.tsx`, `src/screens/GlobalRanking.test.tsx`

**Interfaces:**
- Consumes `rankGlobal`, `listTastings/listWines/listRatings`.
- Muestra puesto, vino (+bodega/añada), media, votos, cata (título y fecha, enlace), 🏆 si `isWinner`. Sección "Pocos votos" aparte. Vacío → "Aún no hay catas cerradas".

- [ ] **Step 1: Test:** con datos mock de 2 catas cerradas renderiza orden correcto, 🏆 en ganador, vino de 1 voto en "Pocos votos".
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit `feat: ranking global`.

### Task 8: PWA, estilo final y README

**Files:**
- Create: `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, `README.md`
- Modify: `vite.config.ts`, `index.html`, `src/styles.css`

- [ ] **Step 1:** `VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Cata de Vinos', short_name: 'Catas', lang: 'es', theme_color: '#5a1a2b', background_color: '#faf6f1', display: 'standalone', icons: [...] } })`; `base: './'` para servir en subruta (GitHub Pages). PNGs generados desde el SVG (Playwright/Chromium).
- [ ] **Step 2:** README en español: crear proyecto Supabase → activar *Anonymous sign-ins* (Authentication → Providers) → SQL editor: pegar `schema.sql` cambiando la clave → copiar URL y anon key a `.env` → `npm run build` → desplegar `dist/` en Netlify/Vercel/GitHub Pages → instalar en el móvil ("Añadir a pantalla de inicio").
- [ ] **Step 3:** Verificación: `npm test`, `bash scripts/test-sql.sh`, `npm run build` todo OK; `dist/manifest.webmanifest` y `dist/sw.js` existen. Captura con Playwright a 390×844 de la bienvenida para revisar el estilo.
- [ ] **Step 4:** Commit `feat: PWA instalable, estilo y README`.
