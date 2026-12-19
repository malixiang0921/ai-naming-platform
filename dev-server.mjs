// 不装 Vercel CLI 也能本地跑：node dev-server.mjs
// 作用：把 index.html 和 api/ 下的两个 Serverless 函数当成普通 HTTP 服务跑起来，
// 请求/响应对象与 Vercel 的 (req, res) 签名兼容，方便课堂无网环境自测。
import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const nameHandler = (await import('./api/name.js')).default;
const historyHandler = (await import('./api/history.js')).default;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // Vercel 风格辅助方法
  res.status = code => { res.statusCode = code; return res; };
  res.json = obj => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
    return res;
  };

  // 读取请求体
  if (req.method === 'POST') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    try {
      req.body = raw ? JSON.parse(raw) : {};
    } catch {
      req.body = raw;
    }
  }

  try {
    if (pathname === '/api/name') return await nameHandler(req, res);
    if (pathname === '/api/history') return await historyHandler(req, res);

    const file = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
    const abs = path.join(__dirname, file);
    if (abs.startsWith(__dirname) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      const ext = path.extname(abs);
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
      res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
      fs.createReadStream(abs).pipe(res);
      return;
    }
    res.status(404).json({ error: 'Not Found' });
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ error: err.message });
    else res.end();
  }
});

server.listen(PORT, () => {
  console.log(`本地预览：http://localhost:${PORT}`);
});
