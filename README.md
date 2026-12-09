# FlowSync
 
Proyecto de práctica del programa Agentic Engineer: gestión de tareas en equipo. API en AdonisJS 7 (`backend/`) y frontend en React 19 con Vite (`frontend/`).
 
## Empezar
 
```bash
git clone https://github.com/LIDR-academy-temp/agentic-engineer-flowsync-ae-202612.git
cd agentic-engineer-flowsync-ae-202612
git checkout s1/start
```
 
`s1/start` es la rama del módulo 1. Cada módulo tiene la suya, y el contenido del módulo te indica cuál usar.
 
## Arrancar la app
 
El repo trae un `Makefile` con los atajos de desarrollo. Con dos comandos tienes todo en marcha:
 
```bash
make setup   # solo la primera vez: instala dependencias, crea los .env y migra
make start   # levanta backend (:3333) y frontend (:5173) a la vez
```
 
`make start` arranca los dos servidores juntos y `Ctrl-C` los para. `make help` lista todos los atajos.
 
- Backend en `http://localhost:3333`.
- Frontend en `http://localhost:5173`. Apunta al backend por defecto; para cambiarlo, ajusta `VITE_API_URL` en `frontend/.env`.
 

## Variables de entorno y seguridad

- Cada servicio documenta sus variables en un `.env.example` (`backend/.env.example` y `frontend/.env.example`), con valores ficticios.
- `make setup` copia esos archivos a `.env`. Si prefieres hacerlo a mano: `cp backend/.env.example backend/.env` y `cp frontend/.env.example frontend/.env`.
- Los `.env` reales están en `.gitignore`: nunca los subas al repositorio.
- No incluyas claves API, tokens, contraseñas ni datos reales de usuarios en el código, en los commits ni en los `.env.example`.
- Si añades una variable nueva, documéntala en el `.env.example` correspondiente con un valor ficticio.
