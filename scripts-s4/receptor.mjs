import { createServer } from 'node:http'

createServer((req, res) => {
  console.log(new Date().toISOString(), req.method, req.url, req.headers['idempotency-key'] ?? '(sin clave)')
  res.writeHead(204).end()
}).listen(4000, () => console.log('Receptor en http://localhost:4000'))
