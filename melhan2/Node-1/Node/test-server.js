const http = require('http');

const server = http.createServer((req, res) => {
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', test: true, pid: process.pid }));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(5000, () => {
  console.log(`Test server listening on port 5000 (pid ${process.pid})`);
});

server.on('error', (err) => {
  console.error('Test server error:', err.message);
  process.exit(1);
});
