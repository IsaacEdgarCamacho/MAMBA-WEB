# Instrucciones de GitHub Copilot para MAMBA-WEB

## Contexto y objetivo

MAMBA es un ecosistema de aplicaciones para organizar, consultar, preparar y administrar repertorios musicales destinados a actuaciones en vivo. Este repositorio corresponde a la aplicación web inicial. A futuro se prevén aplicaciones móviles y de escritorio conectadas a una fuente central de datos.

Antes de cada tarea, inspeccioná la estructura y el estado actuales del repositorio. No supongas que existen archivos, datos, funcionalidades o decisiones que no hayas comprobado. Trabajá únicamente dentro del alcance solicitado y preservá los cambios existentes.

## Tecnologías y arquitectura acordadas

- Web inicial: HTML5, CSS3 y JavaScript nativo.
- Hosting: GitHub Pages.
- Fuente central futura: Supabase con PostgreSQL.
- Autenticación futura: Supabase Auth.
- Seguridad futura: Row Level Security (RLS).
- Aplicaciones futuras: Flutter.
- Base local futura: SQLite con Drift.
- Inteligencia artificial futura: Python con FastAPI.
- Control de versiones: Git y GitHub.

No cambies estas decisiones sin una justificación técnica importante y consultá antes de hacerlo. No agregues frameworks, dependencias, compiladores ni herramientas de build salvo que la tarea lo requiera y exista una razón clara.

Mantené separados los datos, el acceso a datos, la lógica de negocio y la presentación. La interfaz debe poder cambiar su fuente local de datos por Supabase sin reconstruirse por completo. No definas prematuramente el modelo definitivo de la base de datos.

## Reglas para los datos musicales

- No inventes canciones, artistas, tonalidades, letras, acordes, arreglos ni otros datos musicales.
- No elimines, resumas, normalices destructivamente ni modifiques contenido musical original durante importaciones o migraciones.
- Preservá todos los elementos y su estructura: títulos, artistas, tonalidades, introducciones, progresiones, indicaciones para teclado, letras con acordes, cortes, piques, fugas, solos, videos, categorías, tandas y orden de canciones.
- Si una transformación puede perder información, detenerla o hacerla irreversible, no la ejecutes sin aprobación expresa. Proponé primero una alternativa que preserve el original y permita verificar el resultado.
- No asumas que existe una fuente de datos o un archivo original; inspeccionalo antes de usarlo.

## Funcionalidades y seguridad

- No incorpores autenticación, Supabase Auth, políticas RLS ni panel administrativo hasta que se solicite expresamente.
- No conectes servicios externos ni envíes datos a terceros sin que la tarea lo requiera y el usuario lo autorice.
- Usá rutas relativas para recursos y navegación cuando corresponda, de modo que la aplicación funcione bajo la ruta de proyecto de GitHub Pages. Evitá rutas absolutas desde la raíz para recursos estáticos.
- No publiques, despliegues, hagas push ni ejecutes operaciones destructivas sin autorización expresa.
- No elimines ni sobrescribas archivos originales o cambios ajenos a la tarea. Antes de editar un archivo existente, leé su contenido y entendé qué comportamiento debe preservarse.

## Interfaz y experiencia de uso

Mantené una identidad visual moderna, oscura, profesional y responsive, adecuada para músicos y cómoda de consultar durante una actuación en computadoras, tablets y celulares. Priorizá legibilidad, contraste, controles táctiles accesibles, navegación clara y estados vacíos honestos cuando aún no haya datos.

## Forma de trabajo

1. Revisá la estructura, los archivos relacionados y el estado de Git antes de programar.
2. Si la solicitud lo requiere, explicá brevemente qué archivos crearás o modificarás y por qué; no amplíes el alcance.
3. Implementá cambios pequeños y coherentes, siguiendo las convenciones existentes.
4. Si falta información que pueda cambiar materialmente la implementación, preguntá antes de decidir.
5. Validá los cambios con las comprobaciones pertinentes: sintaxis, rutas, navegación, comportamiento y diseño responsive, según corresponda. Usá las herramientas existentes y evitá incorporar tooling innecesario.
6. Informá qué se completó, qué verificaste y qué queda pendiente. Indicá claramente si algo no pudo validarse.

Documentá el código solo cuando aporte contexto necesario; priorizá nombres claros y módulos mantenibles.
