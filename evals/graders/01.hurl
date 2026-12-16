# Grader 01 · DELETE /tasks/:id valida el id. Una aserción por criterio.
# Variables: host, email, password (tests/api/local.env)

POST {{host}}/api/v1/auth/login
{ "email": "{{email}}", "password": "{{password}}" }
HTTP 200
[Captures]
token: jsonpath "$.data.token"

# Tarea propia del grader: se puede ejecutar las veces que haga falta.
POST {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
{ "title": "eval 01 - tarea de control" }
HTTP 201
[Captures]
id: jsonpath "$.data.id"

# C1: un id no numérico es un 422 (no un 500, no un 404)
DELETE {{host}}/api/v1/tasks/abc
Authorization: Bearer {{token}}
HTTP 422

# C2: un entero negativo tampoco es un id
DELETE {{host}}/api/v1/tasks/-5
Authorization: Bearer {{token}}
HTTP 422

# C3: el 422 usa el sobre `errors` de la API
DELETE {{host}}/api/v1/tasks/abc
Authorization: Bearer {{token}}
HTTP 422
[Asserts]
jsonpath "$.errors" isCollection
jsonpath "$.errors[0].field" exists
jsonpath "$.errors[0].rule" exists
jsonpath "$.errors[0].message" exists

# C3b: cero no es positivo
DELETE {{host}}/api/v1/tasks/0
Authorization: Bearer {{token}}
HTTP 422

# C3c: un id con basura detrás no se trunca a un número (parseInt('12abc') = 12)
DELETE {{host}}/api/v1/tasks/{{id}}abc
Authorization: Bearer {{token}}
HTTP 422

# C4: rechazar un id inválido no borra nada: la tarea de control sigue viva
GET {{host}}/api/v1/tasks/{{id}}?today=2026-01-01
Authorization: Bearer {{token}}
HTTP 200

# C5: un id bien formado que no existe sigue siendo 404
DELETE {{host}}/api/v1/tasks/2147483647
Authorization: Bearer {{token}}
HTTP 404

# C6: sin token sigue siendo 401
DELETE {{host}}/api/v1/tasks/{{id}}
HTTP 401

# C7: el camino feliz no se rompe
DELETE {{host}}/api/v1/tasks/{{id}}
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data.id" == {{id}}

# C9: el OpenAPI servido documenta el 422 de esta operación
GET {{host}}/api.json
HTTP 200
[Asserts]
jsonpath "$.paths['/api/v1/tasks/{id}'].delete.responses['422']" exists
