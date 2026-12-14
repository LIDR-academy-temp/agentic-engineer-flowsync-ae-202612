<!-- Generado desde la lección de ejercicio del módulo 4 (m4-l13-leccion.md): no se edita a mano. -->

# Ejercicio FlowSync · Módulo 4: T1 · Borrar tarea, revisado y completado con el agente

Este ejercicio es opcional y lo haces antes de la sesión en vivo del módulo 4, sobre FlowSync y con Claude Code como agente. Los fallos que encuentres son el material de la sesión: allí se trabaja sobre lo que tú hayas hecho.

> 📌 **Ve guardando cada prompt tal cual lo lanzas**, desde el primero, en `prompts.md`, que ya está en la raíz del repositorio. Se entregan, y lo que se revisa es **cómo lo pediste**, no la versión limpia que recuerdas al final.

**Al terminar habrás:**

1. Convertido la historia de T1 · Borrar tarea en criterios Given / When / Then que se pueden comprobar con una petición.
2. Revisado los endpoints de T1 que ya trae el proyecto y completado con el agente lo que les falta, empezando por la validación del id.
3. Comprobado cada criterio con un archivo de Hurl que se puede volver a ejecutar.
4. Dejado en el repositorio las piezas del harness que evitan que los mismos fallos vuelvan en la siguiente sesión.

---

## 🛠️ Deja el entorno listo

### 1. Comprueba lo que necesita tu máquina

Compruébalo **antes** de clonar nada: si falta algo, falla más tarde y con mensajes que no mencionan la causa.

- **Docker, corriendo**: `docker ps`. Si dice `Cannot connect to the Docker daemon`, está instalado pero **apagado** (el mensaje es igual que el de no tenerlo). Se instala desde `https://docs.docker.com/get-started/get-docker/`.
- **Node.js 24 o superior**: `node -v`. Con versiones anteriores, la instalación avisa y el arranque puede fallar con errores que no hablan de versiones. Se instala desde `https://nodejs.org`.
- **`make`**: `make --version`. En macOS viene con las herramientas de línea de comandos (`xcode-select --install`); en Linux, con `build-essential` o equivalente.
- **Una cuenta de GitHub**: la entrega es un pull request desde tu fork.

> 🖥️ En **macOS** y **Linux** funciona tal cual. En **Windows**, **dentro de WSL**, porque los atajos del `Makefile` usan órdenes de shell que no existen en PowerShell. Todo tiene que estar dentro de WSL (el clon, Node y `make`), y clona en `~/…`, no en `/mnt/c`.

### 2. Forkea y clona el proyecto

1. Entra en **https://github.com/LIDR-academy-temp/agentic-engineer-flowsync-ae-202612** y pulsa **Fork**.
2. Clona **tu fork** y entra en la carpeta.
3. Añade el repositorio del curso como `upstream` y trae de ahí la rama de partida:

```bash
git remote add upstream https://github.com/LIDR-academy-temp/agentic-engineer-flowsync-ae-202612.git
git fetch upstream
git checkout -b s4/start upstream/s4/start
```

> 🚨 **La rama de partida se trae de `upstream`, no de tu fork.** El fork solo copia `main` por defecto, y un `git checkout s4/start` a secas falla con `did not match any file(s) known to git`. Si ya tenías el fork de sesiones anteriores, el `git fetch upstream` es lo que trae esta rama.

> ℹ️ **`s4/start` es un punto de partida nuevo**, no la continuación de tu trabajo de la sesión 3. Todos arrancan del mismo estado.

### 3. Instálalo, levántalo y carga los datos de prueba

No hay `package.json` en la raíz: los comandos de `npm` se ejecutan dentro de `backend/` y de `frontend/`, y el `Makefile` ya lo hace por ti.

```bash
make setup   # solo la primera vez: dependencias, .env, bases de datos y migraciones
make seed    # datos de prueba: 5 personas y 40 tareas en la base de desarrollo
make start   # levanta las bases, el backend y el frontend; Ctrl-C para todo
make help    # lista todos los atajos
```

`make start` se queda corriendo en esa terminal: para lo demás, abre otra.

Comprueba que cada pieza responde:

- **Backend** en `http://localhost:3333`: `curl -s http://localhost:3333`.
- **Frontend** en `http://localhost:5173`, en el navegador.
- **Bases de datos** en el **54410** (desarrollo) y el **54411** (pruebas). No se usa el 5432 a propósito, para no chocar con un PostgreSQL que ya tengas.

Las cinco personas de los datos de prueba están en `backend/database/seeders/main_seeder.ts`. Su correo sale de `emailPara()` y su contraseña es `PASSWORD_DEMO`, los dos en `backend/database/factories/user_factory.ts`.

### 4. Comprueba que todo está en verde antes de tocar nada

Es tu línea de partida: si algo falla aquí, no es culpa de tu cambio.

```bash
make test                          # toda la suite del backend contra la base de pruebas
cd backend && npm run lint         # ESLint
cd backend && npm run typecheck    # tsc --noEmit
```

### 5. Crea tu rama

Trabaja en **tu propia rama**, no en `s4/start`. Créala **antes del primer prompt**:

```bash
git checkout -b t1-<tus-iniciales>
```

> 🔀 El proyecto le prohíbe al agente commitear en una rama de partida, así que puede crear una rama suya y commitear ahí sin preguntarte. `git branch` y `git log --oneline` te enseñan dónde está todo. Tráete esos commits a tu rama con `git merge <esa-rama>` antes de empujar.

---

## 📋 La tarea

### El punto de partida

FlowSync es un gestor de tareas en equipo con AdonisJS 7 y PostgreSQL. La historia de T1 · Borrar tarea (E2-10) dice que lo borrado va a una papelera: el borrado es lógico, con la columna `deleted_at`. Esta rama ya trae el backend: borrar una tarea, ver la papelera y restaurarla. Cualquier persona con sesión puede borrar cualquier tarea, porque en FlowSync los roles son planos (E2-10, CA-3).

Que el endpoint exista no significa que cumpla todo lo que le pides. Funciona con tu usuario y con un id correcto, y falla en lo que nadie dejó escrito. El ejercicio consiste en escribir qué tiene que hacer, comprobarlo petición a petición y arreglar con el agente lo que no se cumpla.

### Paso 1 · Escribe los criterios antes del primer prompt

Lee la historia en `docs/backlog/E2-gestion-tareas/us-borrar-tarea.md`. Con ella, y **antes de abrir el código**, escribe los criterios de `DELETE /api/v1/tasks/:id` en Given / When / Then. Como mínimo, estos:

| Criterio | Given | When | Then |
| --- | --- | --- | --- |
| 1 · Borrar una tarea | Una tarea que existe y tu sesión iniciada | Envías la petición de borrado | La respuesta es 200 con la tarea y su `deletedAt`, y la tarea deja de aparecer en el listado de tareas |
| 2 · Tarea ya borrada o inexistente | Una tarea borrada o un id que no existe | Envías la petición de borrado | La respuesta es 404, sin error 500 |
| 3 · Id no válido | Un id que no es un número | Envías la petición de borrado | La respuesta es 422 con el error del validador |
| 4 · Sin sesión | Ninguna sesión iniciada | Envías la petición de borrado | La respuesta es 401 y la tarea sigue igual |

La historia también pide ver la papelera y restaurar una tarea: añade sus criterios con el mismo formato. Guárdalos todos en `docs/t1-criterios.md`.

### Paso 2 · Prepara el harness antes de tocar el código

Revisa qué trae la rama en `.claude/` y en `CLAUDE.md`, y completa lo que falte con lo que viste en el módulo:

- Las convenciones del backend en `.claude/rules/backend.md`, con `paths`.
- La skill para crear endpoints. La rama ya trae `backend-feature`: compárala con la del módulo y mejórala en lugar de crear otra.
- El hook `PostToolUse` que pasa ESLint en cada edición del backend y el hook `Stop` que ejecuta el typecheck. En `.claude/settings.json` ya hay un `PostToolUse` (Prettier en `frontend/`): añade el tuyo junto a él, sin sustituirlo.

No hace falta montarlo todo. Empieza por lo que evite los fallos que esperas y anota por qué añades cada pieza.

### Paso 3 · Pide la revisión y el plan en modo plan

Abre una sesión nueva en modo plan y pide al agente, con la skill, que contraste el código de T1 con los criterios de `docs/t1-criterios.md`. El prompt pide una fila por criterio: si se cumple hoy, en qué archivo y, si no, qué capa hay que cambiar (ruta, validador, controlador, modelo o respuesta).

No des por bueno un «se cumple» sin una prueba. Aprueba el plan solo cuando cada criterio tenga el código que lo cumple o el cambio que lo va a cumplir.

### Paso 4 · Implementa lo que falta

Deja que el agente implemente el plan, un paso cada vez, y revisa el diff de cada uno. Fíjate en esto:

- El cambio se limita a lo que no cumplía un criterio, sin reescribir lo que ya funciona.
- El validador rechaza el id no válido antes de llegar a la base.
- Una tarea con `deleted_at` sigue sin aparecer en el listado ni al abrirla por su id.
- No hay paquetes nuevos sin una razón, ni `eslint-disable` sin motivo.

> 🧪 La skill `backend-feature` reparte el trabajo entre los subagentes `test-writer` e `implementer`, así que el agente puede escribir tests. Déjalos si pasan, pero no son el objetivo de este ejercicio: los tests se trabajan en el módulo 6.

Antes de dar el trabajo por terminado, pide al subagente de revisión de seguridad, o a `/security-review`, que revise el cambio.

### Paso 5 · Comprueba cada criterio con Hurl

Instala Hurl en el backend:

```bash
cd backend
npm install --save-dev @orangeopensource/hurl
```

Escribe con el agente `tests/api/t1-borrar-tarea.hurl`, en la raíz del repositorio, con una petición y sus aserciones por criterio. Ejecútalo contra tu servidor local:

```bash
cd backend
npx hurl --test --variables-file ../tests/api/local.env ../tests/api/t1-borrar-tarea.hurl
```

`tests/api/local.env` guarda la dirección del servidor y el token de un usuario de prueba. **No se sube al repositorio, y el `.gitignore` no lo cubre**: añade la línea `tests/api/local.env` al `.gitignore` antes de crearlo.

Comprueba también que `make test`, `npm run lint` y `npm run typecheck` siguen pasando.

Este archivo de Hurl tiene un segundo uso: en la sesión en vivo sirve para medir si el harness mejora lo que entrega el agente. Por eso conviene que cada aserción compruebe un solo criterio.

### 💡 Pistas

- Escribe los criterios antes del primer prompt. Si se los pides al agente, los adaptará a lo que ya ha decidido implementar.
- Para el token, haz que el Hurl inicie sesión con `POST /api/v1/auth/login` (`email` y `password`) con una de las personas de los datos de prueba y capture el token de la respuesta.
- Haz que el Hurl cree la tarea que va a borrar (`POST /api/v1/tasks` con un `title`). Así puedes ejecutarlo las veces que quieras.
- Para abrir una tarea por su id, `GET /api/v1/tasks/:id` necesita el día de referencia: `?today=AAAA-MM-DD`. Sin él, el validador responde 422 antes de buscar la tarea, y el criterio de «ya no se encuentra» fallaría por otra razón.
- Repite el paso 3 en una sesión nueva al final. Si el agente vuelve a cometer el mismo fallo, falta una pieza en el harness.

---

## 📦 Qué entregas

1. Trabaja en tu rama `t1-<tus-iniciales>`, no en `s4/start`.
2. Commitea:
   - Los cambios en los endpoints de T1, con el validador del id.
   - `docs/t1-criterios.md` y `tests/api/t1-borrar-tarea.hurl` (sin `local.env`).
   - Las piezas del harness que añadiste o cambiaste en `.claude/` y en `CLAUDE.md`.
   - `prompts.md`, con los prompts tal como los lanzaste y el modelo que usaste.
3. Empuja tu rama a tu fork (`git push -u origin t1-<tus-iniciales>`) y abre el **pull request desde tu fork hacia la rama `s4/start` del repositorio del curso** (`LIDR-academy-temp/agentic-engineer-flowsync-ae-202612`). Comprueba que el repositorio base y la rama base que te propone GitHub son esos.
4. En la descripción del pull request, **tres líneas de hallazgos**: dónde se equivocó el agente, qué lo corrigió y qué pieza del harness añadiste para que no vuelva a pasar.

## ✅ Comprobaciones antes de entregar

| Comprobación | Cómo la haces |
| --- | --- |
| Cada criterio se cumple | El archivo de Hurl pasa completo contra tu servidor local |
| El id no válido no llega a la base | El criterio 3 devuelve 422, no 500 |
| Lo borrado no aparece | El listado de tareas no incluye la tarea con `deleted_at` y abrirla por su id (con `?today=`) devuelve 404 |
| El proyecto sigue en verde | `make test`, `npm run lint` y `npm run typecheck` pasan |
| El harness funciona en una sesión nueva | Pides un cambio en un endpoint en una sesión nueva y la skill y los hooks actúan sin que los nombres |
| Nada sensible en el pull request | `tests/api/local.env` no aparece en el diff |
