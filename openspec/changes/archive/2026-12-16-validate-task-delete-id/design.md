## Decisions

- **Validador de VineJS en `destroy`**, no un matcher en la ruta: el matcher daría `404` y se pide `422`.
- **Identificador válido**: entero de 1 a 2147483647, el rango positivo de la columna.
- **Fuera de alcance**: las demás rutas con `:id` y el mensaje que el manejador de errores devuelve en un `500`.
