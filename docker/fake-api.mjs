// Stands in for the API when checking Nginx alone: answers with the request headers it received.
import { createServer } from 'node:http';

createServer((request, response) => {
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify({ path: request.url, headers: request.headers }));
}).listen(3000);
