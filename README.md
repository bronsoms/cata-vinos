# 🍷 Cata de Vinos

App instalable en el móvil (PWA) para puntuar vinos en grupo: cada persona puntúa
desde su móvil (0 a 5, con medias estrellas), se ve el ranking en directo, se elige
el ganador de cada cata y se mantiene un ranking global.

## Puesta en marcha (una sola vez)

### 1. Crear la base de datos en Supabase (gratis)

1. Entra en <https://supabase.com>, crea una cuenta y un **New project**
   (elige región Europa; apunta la contraseña aunque no la usarás).
2. Ve a **Authentication → Sign In / Providers** y activa
   **Allow anonymous sign-ins**. Guarda.
3. Ve a **SQL Editor → New query**, pega el contenido entero de
   [`supabase/schema.sql`](supabase/schema.sql).
   **Antes de ejecutarlo**, cambia `CAMBIA-ESTA-CLAVE` (última línea) por la clave
   que compartirás con tu grupo. Usa una clave **larga y difícil de adivinar**
   (por ejemplo cuatro palabras al azar: `copa-roble-luna-trufa-83`): quien la
   adivine podría ver y cambiar las notas. Pulsa **Run**.
4. Ve a **Project Settings → API** (o *Data API*) y copia:
   - **Project URL** (algo como `https://abcd.supabase.co`)
   - **anon public key** (una cadena larga que empieza por `eyJ…` o `sb_publishable_…`)

> Para cambiar la clave más tarde: en el SQL Editor ejecuta
> `update group_secret set key = 'nueva-clave';`

### 2. Publicarla en GitHub Pages (automático)

El repositorio ya trae un flujo que construye y publica la app cada vez que cambia `main`.

1. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. En **Settings → Secrets and variables → Actions → pestaña Variables → New repository variable**,
   crea dos variables:
   - `VITE_SUPABASE_URL` = la Project URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` = la anon public key
   (La anon key es pública por diseño: la seguridad la ponen la clave del grupo y las reglas de la base de datos.)
3. Ve a **Actions → Publicar en GitHub Pages → Run workflow** (o haz cualquier cambio en `main`).
4. Al terminar, la app estará en `https://<tu-usuario>.github.io/cata-vinos/`.

<details><summary>Alternativa: construirla a mano y subirla a Netlify</summary>

Necesitas [Node.js](https://nodejs.org) 20 o superior.

```bash
cp .env.example .env
# edita .env y pega la URL y la anon key de Supabase
npm install
npm run build
```

Arrastra la carpeta `dist/` a <https://app.netlify.com/drop>.
</details>

### 3. Instalarla en el móvil

Abre la dirección en el móvil y:

- **iPhone (Safari):** botón Compartir → **Añadir a pantalla de inicio**.
- **Android (Chrome):** menú ⋮ → **Instalar aplicación**.

La primera vez pide la clave del grupo y que elijas tu nombre.

> ⚠️ **Importante:** en el plan gratuito, Supabase **pausa el proyecto tras ~7 días
> sin uso**. Si quedáis cada varias semanas, el día de la cata la app dirá
> "No se pudo conectar". Solución: entra en <https://supabase.com/dashboard>, abre el
> proyecto y pulsa **Restore project** (tarda un par de minutos). Conviene hacerlo
> un rato antes de la cata. Abrir la app al menos una vez por semana también evita la pausa.

## Cómo se usa

- **Nueva cata:** cualquiera la crea; solo puede haber una abierta a la vez.
- **Añadir vinos:** nombre obligatorio; bodega, añada, tipo y precio opcionales.
- **Puntuar:** toca las estrellas (mitad izquierda = media estrella). El botón `0`
  pone un cero. Puedes cambiar tu nota mientras la cata esté abierta.
- **Ranking:** pestaña *Ranking* dentro de la cata, en directo.
- **Cerrar cata:** muestra el podio con el ganador. Se puede reabrir si hace falta.
- **Ranking global:** todos los vinos de las catas cerradas por media. Los vinos con
  un solo voto aparecen aparte en "Pocos votos".
- Empates: gana el vino con más votos; si siguen empatados, comparten puesto.

## Desarrollo

```bash
npm run dev            # servidor local
npm test               # tests de la app
bash scripts/test-sql.sh   # tests del esquema SQL (necesita PostgreSQL 16 local)
```
