# Configuración inicial de Supabase

## Integración web

La aplicación usa JavaScript nativo ES Modules y el SDK oficial de Supabase cargado desde el CDN de jsDelivr. La configuración pública se encuentra en `assets/js/config/supabase.config.js` y contiene únicamente:

- URL del proyecto.
- Publishable key.

No debe agregarse al repositorio una clave `service_role`, clave privada, JWT privado ni contraseña.

### Arquitectura

- `assets/js/supabase/supabase-client.js`: crea el cliente Supabase con persistencia de sesión.
- `assets/js/auth/auth.repository.js`: inicia sesión, recupera y cierra la sesión y consulta `public.is_admin()`.
- `assets/js/catalog/supabase-song.repository.js`: lista, consulta, crea, actualiza, publica, archiva y elimina canciones.
- `assets/js/catalog/repository.factory.js`: ofrece repositorios a los módulos visuales sin acoplarlos directamente al SDK.
- `assets/js/catalog/local-export-repository.js`: mantiene disponible la exportación local como mecanismo de respaldo.
- `assets/js/song-editor/song-editor.js`: conserva el editor estructurado y genera el ChordPro completo antes de guardarlo.
- `assets/js/data.js`: solicita exclusivamente `listPublished()` para la biblioteca pública y combina solo canciones locales publicadas o marcadas explícitamente como demostración.
- `assets/js/main.js`: mantiene la ruta pública `#canciones` separada de `#administracion`, `#administracion/cancion/<id>` y `#agregar-cancion`. Las rutas administrativas requieren una sesión validada con `public.is_admin()`.

### Flujo de guardado

El usuario administrativo completa el editor y selecciona `draft`, `published` o `archived`. Al guardar:

1. Se valida el título, artista, tonalidad y al menos una línea con letra.
2. Se genera una única cadena ChordPro completa desde las secciones, líneas y posiciones de acordes.
3. Para una canción nueva se ejecuta `INSERT`.
4. Para una existente se ejecuta `UPDATE` por `id`.
5. Se omite `created_by` deliberadamente; PostgreSQL lo asigna desde `auth.uid()`.
6. El doble clic queda bloqueado durante la operación.
7. La interfaz informa el estado y los errores de Supabase.

La sesión de Supabase usa almacenamiento persistente del navegador y se restaura al recargar.

### Permisos

- Visitantes anónimos: pueden consultar únicamente canciones `published`.
- Usuarios autenticados no administradores: no pueden administrar canciones ni leer borradores/archivadas.
- Administradores: pueden leer todos los estados y ejecutar las operaciones permitidas por las políticas RLS existentes.
- Nunca se envía `created_by` manualmente.
- No existe autorización administrativa solo en JavaScript: las políticas RLS siguen siendo la barrera real.
- La interfaz pública sigue mostrando solo la biblioteca publicada aunque un administrador tenga una sesión activa; las acciones de edición aparecen únicamente en la ruta administrativa.
- Las rutas administrativas directas se redirigen a la biblioteca hasta que la verificación de sesión y rol termine correctamente.

La aplicación cliente no puede demostrar el estado actual de las políticas de un proyecto Supabase. Esta implementación reutiliza las políticas declaradas en la migración existente y no las modifica; validar políticas desplegadas requiere las consultas de solo lectura descritas más abajo.

### Ejecución local

Desde la raíz del proyecto:

```sh
python3 -m http.server 8000
```

Abrir `http://localhost:8000`. La aplicación puede servirse igualmente desde GitHub Pages mediante rutas relativas.

Esta guía prepara la base de datos de MAMBA para una futura integración. No modifica ni importa el catálogo JSON ni los archivos ChordPro existentes.

## Datos del proyecto

- Proyecto: `mamba-web`
- URL: `https://vnzsetqicfheqgjoxxgo.supabase.co`

No agregues contraseñas, claves `service_role`, claves privadas ni JWT al repositorio.

## 1. Migración de ejecución única

El archivo `supabase/migrations/20261222000000_initial_schema.sql` está diseñado para ejecutarse **una sola vez**.

No es idempotente: vuelve a intentar crear `public.songs`, `public.admin_users`, índices, funciones, disparadores y políticas. Una segunda ejecución a ciegas puede producir errores por objetos existentes.

### 1.1. Verificación previa

Antes de ejecutar la migración, abrir **SQL Editor** en el proyecto `mamba-web` y consultar:

```sql
select
  table_schema,
  table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('songs', 'admin_users')
order by table_name;
```

La migración solo debe ejecutarse si el resultado no contiene filas.

Confirmar también que no existen objetos parciales con esos nombres:

```sql
select
  c.relkind,
  n.nspname as schema_name,
  c.relname as object_name
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('songs', 'admin_users');

select
  n.nspname as schema_name,
  p.proname,
  pg_catalog.pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'is_admin',
    'set_songs_updated_at',
    'preserve_songs_created_by'
  );

select
  schemaname,
  tablename,
  policyname
from pg_policies
where schemaname = 'public'
  and tablename in ('songs', 'admin_users');
```

Si alguna consulta devuelve objetos existentes, detenerse. No volver a pegar ni ejecutar la migración completa sin inspeccionar el estado.

### 1.2. Ejecución desde Supabase

1. Abrir el Dashboard de Supabase.
2. Seleccionar el proyecto `mamba-web`.
3. Entrar en **SQL Editor**.
4. Crear una consulta nueva.
5. Verificar una vez más que las tablas `songs` y `admin_users` no existen.
6. Copiar el contenido completo de `supabase/migrations/20261222000000_initial_schema.sql`.
7. Ejecutar una sola vez.
8. Confirmar que no aparecieron errores.

La migración debe ejecutarse en una sesión SQL con privilegios suficientes para crear objetos en `public`, crear funciones y consultar tablas de `auth`. El SQL Editor de Supabase es la ubicación prevista para esta primera instalación.

### 1.3. Si la ejecución falla

No volver a ejecutar la migración completa a ciegas.

1. Guardar el mensaje de error completo.
2. Ejecutar las consultas de inspección previa.
3. Comprobar qué objetos se crearon antes del error:
   - tablas;
   - funciones;
   - disparadores;
   - políticas;
   - índices.
4. Determinar si la operación falló antes de modificar el esquema o dejó una instalación parcial.
5. Revertir o completar la instalación manualmente solo después de revisar los objetos creados.

No ejecute `DROP TABLE`, `DROP FUNCTION`, `RESET`, `VACUUM`, `TRUNCATE` ni una segunda migración sin un procedimiento revisado.

La migración crea:

- `public.songs`
- `public.admin_users`
- `public.is_admin()`
- índices y el trigger `songs_set_updated_at`
- un trigger que impide cambiar `created_by` después de crear una canción
- políticas RLS

No ejecuta importaciones ni crea canciones de demostración.

## Verificaciones posteriores

Ejecutar estas consultas después de una ejecución exitosa.

### Existencia de tablas

```sql
select
  table_schema,
  table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('songs', 'admin_users')
order by table_name;
```

Debe devolver `admin_users` y `songs`.

### RLS habilitado

```sql
select
  n.nspname as table_schema,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('songs', 'admin_users')
order by c.relname;
```

Ambas tablas deben tener `rls_enabled = true`.

### Políticas creadas

```sql
select
  schemaname,
  tablename,
  policyname,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('songs', 'admin_users')
order by tablename, policyname;
```

Debe mostrar seis políticas para `songs`:

- lectura anónima de publicaciones;
- lectura autenticada de publicaciones;
- lectura administrativa de todos los estados;
- inserción administrativa;
- actualización administrativa;
- eliminación administrativa.

No debe existir ninguna política para `admin_users`.

### Triggers instalados

```sql
select
  event_object_schema,
  event_object_table,
  trigger_name,
  action_timing,
  event_manipulation
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table = 'songs'
order by trigger_name;
```

Debe mostrar:

- `songs_set_updated_at`;
- `songs_preserve_created_by`.

### Funciones instaladas

```sql
select
  n.nspname as schema_name,
  p.proname,
  pg_catalog.pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  p.provolatile
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'is_admin',
    'set_songs_updated_at',
    'preserve_songs_created_by'
  )
order by p.proname;
```

`is_admin` debe aparecer como `security_definer = true`.

### Propietario de `is_admin`

```sql
select
  n.nspname as function_schema,
  p.proname as function_name,
  r.rolname as owner_name
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
join pg_roles r on r.oid = p.proowner
where n.nspname = 'public'
  and p.proname = 'is_admin';
```

El propietario debe ser un rol privilegiado apropiado, como `postgres`. No debe ser `anon` ni `authenticated`.

### Privilegios de `anon` y `authenticated`

```sql
select
  table_schema,
  table_name,
  grantee,
  privilege_type,
  is_grantable
from information_schema.table_privileges
where table_schema = 'public'
  and table_name in ('songs', 'admin_users')
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
```

Resultado esperado:

- `anon`: solo `SELECT` sobre `songs`.
- `authenticated`: `SELECT`, INSERT, UPDATE y DELETE sobre `songs`.
- `admin_users`: sin privilegios de tabla para `anon` ni `authenticated`.

Para comprobar los privilegios por columna:

```sql
select
  table_name,
  column_name,
  grantee,
  privilege_type
from information_schema.column_privileges
where table_schema = 'public'
  and table_name = 'songs'
  and grantee in ('anon', 'authenticated')
order by grantee, column_name, privilege_type;
```

`authenticated` debe tener INSERT y UPDATE solamente en las columnas de contenido y metadatos concedidas por la migración. No debe tener INSERT ni UPDATE sobre `id`, `created_by`, `created_at` o `updated_at`.

## 2. Crear la cuenta administradora

1. Abrir **Authentication → Users** en el Dashboard.
2. Seleccionar **Add user** o crear la cuenta mediante el flujo de autenticación que corresponda.
3. Definir el email y la contraseña fuera del repositorio.
4. Mantener el usuario autenticado habilitado.

No uses la clave `service_role` en el navegador ni en la aplicación pública.

## 3. Obtener el UUID del usuario

En **Authentication → Users**:

1. Buscar el email creado.
2. Abrir o copiar el campo **User UID** o `id`.
3. Verificar que el valor sea un UUID.

No lo publiques en archivos, capturas ni mensajes si no corresponde. El UUID no es una contraseña, pero conviene tratarlos como identificadores sensibles.

## 4. Registrar al administrador

Volver a **SQL Editor** y reemplazar el marcador por el UUID obtenido:

```sql
insert into public.admin_users (user_id)
values ('REEMPLAZAR-POR-EL-UUID-USUARIO');
```

Ejecutar solamente después de confirmar que el UUID pertenece a la cuenta creada.

Para comprobar el registro:

```sql
select user_id, created_at
from public.admin_users;
```

No crear políticas ni RPC públicas que permitan insertar filas en `admin_users` desde el cliente. La tabla no tiene políticas y sus privilegios quedan restringidos.

## 5. Comprobar una visita anónima

Después de aplicar la migración, ejecutar una consulta pública con el endpoint REST de Supabase y la clave pública `anon` correspondiente al proyecto.

Ejemplo:

```sh
curl --request GET \
  --url 'https://vnzsetqicfheqgjoxxgo.supabase.co/rest/v1/songs?select=id,title,status&status=eq.published' \
  --header 'apikey: <CLAVE_PUBLICA_ANON>' \
  --header 'Authorization: Bearer <CLAVE_PUBLICA_ANON>'
```

También se puede usar el REST para solicitar un borrador:

```sh
curl --request GET \
  --url 'https://vnzsetqicfheqgjoxxgo.supabase.co/rest/v1/songs?select=id,title,status&status=eq.draft' \
  --header 'apikey: <CLAVE_PUBLICA_ANON>' \
  --header 'Authorization: Bearer <CLAVE_PUBLICA_ANON>'
```

El resultado esperado es una lista vacía. RLS impide que `anon` consulte borradores o canciones archivadas.

## 6. Comprobar que un no administrador no puede escribir

Iniciar sesión con una cuenta que no haya sido registrada en `admin_users`.

Intentar desde el cliente o REST una inserción de prueba:

```http
POST /rest/v1/songs
```

La operación debe ser rechazada por RLS.

También puede verificarse desde SQL Editor ejecutando una consulta como usuario autenticado mediante una sesión real de Supabase Auth. La política exige:

- que `public.is_admin()` sea verdadero;
- que `created_by` sea igual a `auth.uid()`;
- privilegio `authenticated` en la tabla.

Un usuario autenticado no administrador no puede:

- leer borradores ni archivadas;
- insertar canciones;
- modificar canciones;
- eliminar canciones;
- registrarse a sí mismo como administrador;
- modificar directamente `admin_users`.

Los administradores deben registrarse manualmente desde el SQL Editor.

### Comprobaciones con sesiones reales

Las verificaciones siguientes requieren iniciar sesión fuera de esta operación.

#### Sesión anónima

Consultar publicaciones:

```sh
curl --request GET \
  --url 'https://vnzsetqicfheqgjoxxgo.supabase.co/rest/v1/songs?select=id,title,status&status=eq.published' \
  --header 'apikey: <CLAVE_PUBLICA_ANON>' \
  --header 'Authorization: Bearer <CLAVE_PUBLICA_ANON>'
```

Consultar borradores:

```sh
curl --request GET \
  --url 'https://vnzsetqicfheqgjoxxgo.supabase.co/rest/v1/songs?select=id,title,status&status=eq.draft' \
  --header 'apikey: <CLAVE_PUBLICA_ANON>' \
  --header 'Authorization: Bearer <CLAVE_PUBLICA_ANON>'
```

El primer resultado puede contener publicaciones y el segundo debe estar vacío.

Para comprobar que un usuario no administrador no puede escribir, iniciar una sesión y obtener su access token mediante Supabase Auth sin compartirlo ni guardarlo en el repositorio. Luego no ejecutar la inserción hasta disponer de aprobación separada para crear datos.

```sh
curl --request POST \
  --url 'https://vnzsetqicfheqgjoxxgo.supabase.co/rest/v1/songs' \
  --header 'apikey: <CLAVE_PUBLICA_ANON>' \
  --header 'Authorization: Bearer <ACCESS_TOKEN_USUARIO_NO_ADMIN>' \
  --header 'Content-Type: application/json' \
  --data '{"title":"PRUEBA_RECHAZADA","chordpro_content":"{title: PRUEBA_RECHAZADA}"}'
```

Debe rechazarse por RLS. El cuerpo anterior es solo una prueba; no ejecutarlo hasta aprobar la creación de datos.

Para comprobar a un administrador, iniciar sesión con una cuenta registrada en `admin_users` y consultar todos los estados:

```sh
curl --request GET \
  --url 'https://vnzsetqicfheqgjoxxgo.supabase.co/rest/v1/songs?select=id,title,status&status=in.(draft,published,archived)' \
  --header 'apikey: <CLAVE_PUBLICA_ANON>' \
  --header 'Authorization: Bearer <ACCESS_TOKEN_ADMIN>'
```

Las pruebas reales de creación, publicación, edición y eliminación requieren una sesión autenticada que tenga su UUID registrado en `admin_users`. No ejecutar esas operaciones durante esta instalación inicial.

### Limitaciones de las pruebas estáticas

Las consultas anteriores de tablas, RLS, políticas, triggers, funciones y privilegios confirman la instalación del esquema, pero no realizan una sesión real de Supabase Auth.

No pueden demostrar por sí solas:

- qué rol se asigna a una sesión concreta;
- que `auth.uid()` coincide con el UUID autenticado;
- que `public.is_admin()` devuelve `true` para el usuario administradora;
- que una cuenta no administradora recibe el rechazo esperado;
- que el cliente recibe los campos por defecto esperados en `created_by`.

Estas comprobaciones necesitan al menos una sesión anónima y una sesión autenticada reales, preferiblemente una administradora y otra no administradora.

## Recuperación administrativa

La tabla `admin_users` utiliza `on delete cascade`. Si se elimina una cuenta de **Authentication → Users**, su fila administrativa desaparece automáticamente y el usuario pierde la posibilidad de administrar canciones.

Para recuperar el acceso de forma segura:

1. Confirmar que existe al menos una cuenta administradora activa.
2. Mantener esa cuenta disponible antes de eliminar o bloquear otra cuenta.
3. Crear o seleccionar una cuenta autorizada desde **Authentication → Users**.
4. Obtener su UUID desde la columna `id` o `User UID`.
5. Entrar al **SQL Editor** con una sesión administrativa de Supabase.
6. Registrar manualmente el UUID en `admin_users`:

```sql
insert into public.admin_users (user_id)
values ('REEMPLAZAR-POR-EL-UUID-USUARIO-RECUPERADO');
```

No agregues un formulario, RPC, botón o política pública que permita solicitar o conceder permisos. La incorporación y recuperación deben quedar controladas por el SQL Editor y una cuenta operadora autorizada.

## 7. Comprobaciones básicas

Desde SQL Editor como servicio interno, se puede contar y revisar las tablas sin crear datos:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('songs', 'admin_users');

select
  relname,
  relrowsecurity
from pg_class
where oid in (
  'public.songs'::regclass,
  'public.admin_users'::regclass
);
```

Para revisar las políticas:

```sql
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('songs', 'admin_users');
```

No ejecutes insert, update o delete de prueba en el entorno real hasta que el modelo esté aprobado.

## Pruebas de integración

### Automatizadas

Ejecutar:

```sh
node --test tests/v1.1.test.mjs
```

El conjunto existente verifica exportación, importación, posiciones exactas de acordes, transposición, deshacer/rehacer y redondeo ChordPro.

### Visita anónima

Una consulta REST filtrada por `status=eq.published` debe devolver publicaciones disponibles. Una consulta por `status=eq.draft` debe devolver una lista vacía. Las comprobaciones ya realizadas contra el proyecto `mamba-web` confirmaron ambas respuestas vacías/no vacías según el contenido publicado existente.

### Sesión administrativa

Abrir **Administrar**, iniciar sesión con una cuenta registrada en `public.admin_users` y verificar:

1. Identificación del email administrador.
2. Acceso a **Agregar canción**.
3. Creación de borrador.
4. Aparición en Supabase.
5. Edición y publicación.
6. Aparición en la biblioteca.
7. Persistencia de la sesión al recargar.
8. Cierre de sesión.
9. Imposibilidad de editar desde el navegador después de cerrar sesión.

Las operaciones reales de creación, edición y eliminación dependen de una cuenta administradora disponible y no deben ejecutarse de forma automática ni generar datos de prueba en producción.
