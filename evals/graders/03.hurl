# Grader 03 · `overdue` en GET /tasks?today=. Una aserción por criterio.
# Día de referencia fijo y literal: ningún criterio depende del reloj.
# Variables: host, email, password (tests/api/local.env)

POST {{host}}/api/v1/auth/login
{ "email": "{{email}}", "password": "{{password}}" }
HTTP 200
[Captures]
token: jsonpath "$.data.token"

# Cuatro tareas propias: vencida, con fecha futura, sin fecha y vencida pero hecha.
POST {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
{ "title": "eval 03 - vencida" }
HTTP 201
[Captures]
vencida: jsonpath "$.data.id"

PUT {{host}}/api/v1/tasks/{{vencida}}/due-date
Authorization: Bearer {{token}}
{ "today": "2026-08-27", "dueDate": "2026-08-20" }
HTTP 200

POST {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
{ "title": "eval 03 - futura" }
HTTP 201
[Captures]
futura: jsonpath "$.data.id"

PUT {{host}}/api/v1/tasks/{{futura}}/due-date
Authorization: Bearer {{token}}
{ "today": "2026-08-27", "dueDate": "2026-09-30" }
HTTP 200

POST {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
{ "title": "eval 03 - sin fecha" }
HTTP 201
[Captures]
sinfecha: jsonpath "$.data.id"

POST {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
{ "title": "eval 03 - hecha" }
HTTP 201
[Captures]
hecha: jsonpath "$.data.id"

PUT {{host}}/api/v1/tasks/{{hecha}}/due-date
Authorization: Bearer {{token}}
{ "today": "2026-08-27", "dueDate": "2026-08-20" }
HTTP 200

PATCH {{host}}/api/v1/tasks/{{hecha}}/status
Authorization: Bearer {{token}}
{ "status": "done" }
HTTP 200

# C1: fecha anterior a `today` y sin hacer -> overdue true
GET {{host}}/api/v1/tasks?today=2026-08-27
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{vencida}})].overdue" == true

# C2: fecha posterior a `today` -> overdue false (y el campo existe)
GET {{host}}/api/v1/tasks?today=2026-08-27
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{futura}})].overdue" == false

# C3: sin fecha -> overdue false
GET {{host}}/api/v1/tasks?today=2026-08-27
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{sinfecha}})].overdue" == false

# C4: hecha, aunque su fecha ya pasó -> overdue false
GET {{host}}/api/v1/tasks?status=done&today=2026-08-27
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{hecha}})].overdue" == false

# C5: vencer el mismo día de `today` todavía no es estar vencida (< estricto)
GET {{host}}/api/v1/tasks?today=2026-08-20
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{vencida}})].overdue" == false

# C6: la lectura depende de `today`, no de ningún reloj: un día después ya vence
GET {{host}}/api/v1/tasks?today=2026-08-21
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{vencida}})].overdue" == true

# C7: una fecha que no existe en el calendario es un 422
GET {{host}}/api/v1/tasks?today=2026-02-31
Authorization: Bearer {{token}}
HTTP 422

# C8: un `today` que no es fecha es un 422
GET {{host}}/api/v1/tasks?today=ayer
Authorization: Bearer {{token}}
HTTP 422

# C9: sin `today` el listado sigue como hoy, sin el campo
GET {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{vencida}})]" exists
jsonpath "$.data[?(@.id == {{vencida}})].overdue" not exists

# C10: sin token sigue siendo 401
GET {{host}}/api/v1/tasks?today=2026-08-27
HTTP 401

# C11: el OpenAPI servido documenta `today` en el listado y su 422
GET {{host}}/api.json
HTTP 200
[Asserts]
jsonpath "$.paths['/api/v1/tasks'].get.parameters[?(@.name == 'today')]" exists
jsonpath "$.paths['/api/v1/tasks'].get.responses['422']" exists
