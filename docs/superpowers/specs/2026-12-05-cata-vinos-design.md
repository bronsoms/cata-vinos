# Cata de vinos — diseño

## Intención

Un grupo fijo de amigos queda de vez en cuando para hacer catas de vino. Quieren una
app instalable en el móvil (PWA) donde **cada persona puntúa desde su propio móvil**,
se elige **el vino ganador de cada cata** y se mantiene **un ranking global** de todos
los vinos probados en todas las catas.

## Objetivos

- Puntuar cada vino de 0 a 5 desde el móvil, de forma rápida y sin cortar la conversación.
- Ver el ranking de la cata en directo mientras la gente puntúa.
- Ganador de cada cata = vino con mejor media en esa cata.
- Ranking global con todos los vinos de todas las catas.
- Historial de catas pasadas consultable.
- Instalable (PWA) en Android e iOS.

## No objetivos

- Catas a ciegas (no las hacen: el nombre del vino se ve desde el principio).
- Cuentas con contraseña, registro por email, varios grupos distintos.
- Notas por apartados (vista/nariz/boca): una sola nota por vino.
- Funcionar sin conexión para puntuar (la app carga offline, pero puntuar requiere red).

## Anti-objetivos

- Que rellenar la nota sea lento o complicado: si tarda más de unos segundos, falla.
- Dar trabajo extra para evitar duplicados: el usuario confirma que **no se repiten vinos
  entre catas**, así que cada vino pertenece a una sola cata.

## Decisiones del usuario

- Cada persona puntúa desde su móvil.
- Ganador por cata + ranking global.
- Escala 0 a 5.
- No es a ciegas.
- Backend: **Supabase**.
- No se repiten vinos entre catas (no hace falta deduplicar ni autocompletar).

## Enfoques considerados

1. **Firebase** — tiempo real nativo, gratis. Descartado por preferencia del usuario.
2. **Supabase** — Postgres + Realtime + API automática, gratis para este uso. **Elegido.**
3. **Servidor propio** — control total pero hay que mantener hosting. Excesivo.
4. Solo almacenamiento local — no permite varios móviles. Descartado.

## Diseño

### Personas (sin contraseñas)

- Tabla de miembros del grupo. Al abrir la app la primera vez, el usuario elige su
  nombre de la lista (o se añade) y el móvil lo recuerda en `localStorage`.
- *Mi decisión:* el acceso se protege con una **clave del grupo** que se introduce una
  vez por móvil. Sin ella la app no muestra ni escribe nada. Ver "Seguridad".

### Catas

- Cualquiera del grupo puede crear una cata: título (por defecto la fecha), fecha.
- *Mi decisión:* **solo una cata abierta a la vez** (regla en la base de datos); para
  crear otra hay que cerrar la actual.
- Estados: `abierta` → `cerrada`. Cualquier miembro puede cerrarla (*mi decisión*;
  es un grupo de confianza).
- Al cerrarla se muestra el ganador; las notas quedan congeladas.
- *Mi decisión:* una cata cerrada se puede **reabrir** (por si alguien no votó o hubo
  un error) siempre que no haya otra abierta, y se puede **borrar** (con confirmación).
- La pantalla de inicio muestra la cata abierta (si hay) y el historial de catas cerradas.
- *Mi decisión:* no hace falta "código de sala": como es un único grupo, todos ven
  las catas del grupo directamente.

### Vinos

- Cada vino pertenece a una sola cata (no se repiten vinos entre catas).
- Campos: nombre (obligatorio), bodega, añada, tipo (tinto/blanco/rosado/espumoso/
  dulce/otro), precio, foto opcional *(foto: fuera de la primera versión, mi decisión)*.
- Cualquiera puede añadir, **editar o quitar** vinos de una cata abierta (*mi decisión*,
  para corregir erratas; quitar un vino borra sus notas, con confirmación).

### Puntuación

- Por cada vino de la cata, cada persona pone **0 a 5 en pasos de 0,5** (estrellas
  tocables con medias estrellas) y un comentario opcional.
- Se puede cambiar la nota mientras la cata está abierta. Una nota por persona y vino.

### Rankings

- **Ranking de la cata:** vinos ordenados por media de las notas de esa cata; se muestra
  media, nº de votos y la nota propia. Se actualiza en directo (Supabase Realtime).
  Empates: gana el de más votos; si persiste, empate compartido.
- **Ganador:** primero del ranking al cerrar la cata.
- **Ranking global** (*mi decisión*): todos los vinos de todas las catas cerradas,
  ordenados por su media, mostrando la cata en la que se probó, nº de votos y una
  marca 🏆 si fue ganador de su cata. Vinos con un solo voto se listan aparte como
  "pocos votos" para que no encabecen por casualidad.

### Modelo de datos (Postgres en Supabase)

```
members(id uuid pk, name text unique, created_at)
tastings(id uuid pk, title text, date date, status text check in ('open','closed'),
         created_by uuid → members, closed_at timestamptz)
         -- índice único parcial: solo una fila con status='open'
wines(id uuid pk, tasting_id → tastings on delete cascade, name text, winery text,
      vintage int, type text, price numeric, position int, created_at)
ratings(id uuid pk, wine_id → wines on delete cascade, member_id → members,
        score numeric(2,1) check (score between 0 and 5 and score*2 = floor(score*2)),
        comment text, updated_at, unique(wine_id, member_id))
allowed_users(user_id uuid pk)  -- sesiones anónimas que han dado la clave correcta
```

Vistas SQL para `tasting_ranking` y `global_ranking`.

### Seguridad

Sin login visible, la clave anónima de Supabase está en el código público. *Mi decisión:*
- Cada móvil inicia una **sesión anónima de Supabase** (Anonymous Sign-In, persistente).
- La pantalla de bienvenida pide la clave del grupo y llama a una función RPC
  `join_group(key)` (security definer) que la compara con un secreto guardado en la base
  de datos y, si es correcta, inserta `auth.uid()` en `allowed_users`.
- RLS en todas las tablas: solo leen/escriben usuarios presentes en `allowed_users`.
  Como Realtime (`postgres_changes`) respeta RLS con el JWT de la sesión, el ranking
  en directo funciona con la misma protección.
- Trigger que impide escribir en `ratings` y `wines` si la cata está cerrada.
No es seguridad bancaria, pero evita que cualquiera con la URL lea o escriba.

### Stack técnico (mi decisión)

- Vite + React + TypeScript, `@supabase/supabase-js`, `vite-plugin-pwa`
  (manifest, iconos, service worker para cargar offline).
- Hosting estático gratuito (Netlify, Vercel o GitHub Pages; lo que el usuario prefiera
  al desplegar). Configuración por variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- Script SQL `supabase/schema.sql` para crear tablas, vistas, políticas y triggers;
  README con pasos para crear el proyecto Supabase y desplegar.
- Interfaz en español, pensada para móvil, tema con tonos vino.

### Pantallas

1. Bienvenida: clave del grupo → elegir/crear tu nombre.
2. Inicio: cata abierta (botón entrar), botón "Nueva cata", historial, acceso al ranking global.
3. Cata: lista de vinos con tu nota en estrellas y la media del grupo; "Añadir vino";
   pestaña "Ranking" en directo; botón "Cerrar cata".
4. Cata cerrada: podio con el ganador + ranking completo + comentarios.
5. Ranking global.

## Lo que queda al constructor

Estilo visual concreto, iconos, detalle de componentes, manejo de errores de red,
tests de la lógica de ranking.
