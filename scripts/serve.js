// Serves the built page locally. Browsers allow the camera on localhost.
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';

const port = Number(process.env.PORT) || 8080;
const page = new URL('../dist/index.html', import.meta.url);

createServer((request, response) => {
  if (request.url !== '/') {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  createReadStream(page).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`Air harp is at http://localhost:${port}`));
