# T1 · Borrar tarea (E2-10). Criterios: docs/t1-criterios.md, una petición DELETE por criterio.
# Desde la raíz, con el backend arrancado y los datos del seeder:
#   hurl --test --variables-file tests/api/local.env tests/api/t1-borrar-tarea.hurl
# Crea su propia tarea y la deja en la papelera: escribe en la base de desarrollo.

# Preparación: sesión y tarea de control.
POST {{host}}/api/v1/auth/login
{ "email": "{{email}}", "password": "{{password}}" }
HTTP 200
[Captures]
token: jsonpath "$.data.token"

POST {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
{ "title": "T1 - tarea de control" }
HTTP 201
[Captures]
id: jsonpath "$.data.id"

# Criterio 3: sin sesión, 401...
DELETE {{host}}/api/v1/tasks/{{id}}
HTTP 401

# ...y la tarea no cambia.
GET {{host}}/api/v1/tasks/{{id}}?today=2026-12-16
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data.status" == "pending"

# Criterio 4: id no numérico, 422 sin detalles internos.
DELETE {{host}}/api/v1/tasks/abc
Authorization: Bearer {{token}}
HTTP 422
[Asserts]
jsonpath "$.errors[0].field" == "id"
body not contains "select "
body not contains "node_modules"
body not contains "stack"

# Criterio 2: un id que no existe, 404.
DELETE {{host}}/api/v1/tasks/2147483647
Authorization: Bearer {{token}}
HTTP 404

# Criterio 1: 200 y la tarea pasa a la papelera.
DELETE {{host}}/api/v1/tasks/{{id}}
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data.id" == {{id}}
jsonpath "$.data.deletedAt" exists

GET {{host}}/api/v1/tasks/trash
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{id}})]" exists
