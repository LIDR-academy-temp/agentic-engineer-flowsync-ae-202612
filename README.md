# FlowSync

Proyecto de práctica del programa Agentic Engineer: gestión de tareas en equipo. API en AdonisJS 7 (`backend/`) y frontend en React 19 con Vite (`frontend/`). Desde esta rama la base de datos es PostgreSQL 18 en Docker.

## Empezar

```bash
git clone https://github.com/LIDR-academy-temp/agentic-engineer-flowsync-ae-202612.git
cd agentic-engineer-flowsync-ae-202612
git checkout s3/start
```

`s3/start` es la rama con la que el mentor continúa la demo de la sesión 3. Para el ejercicio del contenido asíncrono se usa `ejercicio/s3`.

## Arrancar la app

Necesitas Node.js 24 o superior, npm, GNU Make, Git y Docker (encendido).

```bash
make setup   # solo la primera vez: instala dependencias, crea los .env, levanta las bases y migra
make start   # levanta las bases, el backend (:3333) y el frontend (:5173)
make test    # corre los tests del backend contra la base de pruebas
```

`make start` arranca todo junto y `Ctrl-C` lo para. `make help` lista todos los atajos.

- Backend en `http://localhost:3333`.
- Frontend en `http://localhost:5173`. Apunta al backend por defecto; para cambiarlo, ajusta `VITE_API_URL` en `frontend/.env`.
- Bases de datos: desarrollo en el puerto `54410` y pruebas en el `54411` (ver `compose.yaml`).
