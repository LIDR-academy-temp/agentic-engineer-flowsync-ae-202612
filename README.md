# FlowSync · Ejercicio del módulo 3: migración de SQLite a PostgreSQL

Esta rama es el punto de partida del ejercicio del módulo 3. FlowSync guarda sus datos en SQLite y tu tarea es pasarlo a PostgreSQL sin perder ni deformar ningún dato. El enunciado completo está en la lección 11 del módulo 3, en la plataforma del programa.

## Prepara el proyecto

Necesitas Node.js 24 o superior, npm, GNU Make, Git y Docker.

**1. Haz un fork y trae esta rama.** Al hacer el fork, GitHub copia por defecto solo la rama principal, así que esta rama se trae desde el repositorio del curso:

```bash
git clone https://github.com/<tu-usuario>/agentic-engineer-flowsync-ae-202612.git
cd agentic-engineer-flowsync-ae-202612
git remote add upstream https://github.com/LIDR-academy-temp/agentic-engineer-flowsync-ae-202612.git
git fetch upstream
git checkout -b ejercicio/s3 upstream/ejercicio/s3
```

**2. Levanta el proyecto con SQLite:**

```bash
make setup   # instala dependencias, crea los .env y aplica las migraciones en SQLite
```

**3. Carga los datos del ejercicio:**

```bash
cd backend
node database/ejercicio-m3/semilla.mjs
cd ..
```

La semilla carga usuarios, tareas y una sesión en `backend/tmp/db.sqlite3`, y al terminar muestra cuántas filas tiene cada tabla. Anota esos números: son los que tienes que encontrar en PostgreSQL. Si necesitas empezar de cero, vuelve a cargarla con `--reset`.

Los usuarios de la semilla no pueden iniciar sesión. Para probar la aplicación, regístrate con un usuario tuyo.

**4. Comprueba el punto de partida.** Antes de cambiar nada, la aplicación tiene que arrancar con `make start` y las pruebas tienen que pasar:

```bash
(cd backend && npm test)
```

## Trabaja en tu rama

Crea tu rama antes del primer prompt:

```bash
git checkout -b ejercicio-s3-<tus-iniciales>
```

Guarda los prompts que uses en `prompts.md`, en la raíz del repositorio, cada uno en su propio bloque de código y con el modelo y la herramienta que usaste.

## Cómo se entrega

1. Sube tu rama a tu fork: `git push -u origin ejercicio-s3-<tus-iniciales>`.
2. Abre un pull request desde tu fork hacia `LIDR-academy-temp/agentic-engineer-flowsync-ae-202612`, con la rama base **`ejercicio/s3`**. Así el pull request muestra solo tus cambios.
3. Comprueba que el pull request incluye lo que pide la lección 11: los cambios del proyecto, `docs/migracion-sqlite-postgresql.md`, el ADR del cambio de motor, `CLAUDE.md` actualizado y `prompts.md`.
