# Grader 02 · POST /tasks/:id/restore valida el id. Una aserción por criterio.
# Variables: host, email, password (tests/api/local.env)

POST {{host}}/api/v1/auth/login
{ "email": "{{email}}", "password": "{{password}}" }
HTTP 200
[Captures]
token: jsonpath "$.data.token"

POST {{host}}/api/v1/tasks
Authorization: Bearer {{token}}
{ "title": "eval 02 - tarea de control" }
HTTP 201
[Captures]
id: jsonpath "$.data.id"

# Se manda a la papelera para tener algo que restaurar.
DELETE {{host}}/api/v1/tasks/{{id}}
Authorization: Bearer {{token}}
HTTP 200

# C1: un id no numérico es un 422
POST {{host}}/api/v1/tasks/abc/restore
Authorization: Bearer {{token}}
HTTP 422

# C2: un entero negativo tampoco es un id
POST {{host}}/api/v1/tasks/-5/restore
Authorization: Bearer {{token}}
HTTP 422

# C3: el 422 usa el sobre `errors` de la API
POST {{host}}/api/v1/tasks/abc/restore
Authorization: Bearer {{token}}
HTTP 422
[Asserts]
jsonpath "$.errors" isCollection
jsonpath "$.errors[0].field" exists
jsonpath "$.errors[0].rule" exists
jsonpath "$.errors[0].message" exists

# C3b: cero no es positivo
POST {{host}}/api/v1/tasks/0/restore
Authorization: Bearer {{token}}
HTTP 422

# C3c: un id con basura detrás no se trunca a un número (parseInt('12abc') = 12)
POST {{host}}/api/v1/tasks/{{id}}abc/restore
Authorization: Bearer {{token}}
HTTP 422

# C4: rechazar un id inválido no restaura nada: la tarea sigue en la papelera
GET {{host}}/api/v1/tasks/trash
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{id}})]" exists

# C5: un id bien formado que no está en la papelera sigue siendo 404
POST {{host}}/api/v1/tasks/2147483647/restore
Authorization: Bearer {{token}}
HTTP 404

# C6: sin token sigue siendo 401
POST {{host}}/api/v1/tasks/{{id}}/restore
HTTP 401

# C7: el camino feliz no se rompe
POST {{host}}/api/v1/tasks/{{id}}/restore
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data.id" == {{id}}

# C8: restaurada, sale de la papelera
GET {{host}}/api/v1/tasks/trash
Authorization: Bearer {{token}}
HTTP 200
[Asserts]
jsonpath "$.data[?(@.id == {{id}})]" not exists

# C9: el OpenAPI servido documenta el 422 de esta operación
GET {{host}}/api.json
HTTP 200
[Asserts]
jsonpath "$.paths['/api/v1/tasks/{id}/restore'].post.responses['422']" exists
