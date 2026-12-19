// 本地联调用的「假 Supabase」：模拟 PostgREST 的 insert 接口
// 用于没有 Supabase 项目时验证「生成完写入数据库」这条链路
import http from 'node:http';

const PORT = process.env.MOCK_SB_PORT || 8790;
const rows = [];

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  const wantsObject = (req.headers.accept || '').includes('vnd.pgrst.object');

  if (req.method === 'POST' && req.url.startsWith('/rest/v1/name_history')) {
    const row = { id: rows.length + 1, created_at: new Date().toISOString(), ...(raw ? JSON.parse(raw) : {}) };
    rows.push(row);
    res.writeHead(201, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(wantsObject ? row : [row]));
  }

  if (req.method === 'GET' && req.url.startsWith('/rest/v1/name_history')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(rows));
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end('{"message":"not found"}');
});

server.listen(PORT, () => console.log(`mock supabase: http://127.0.0.1:${PORT}/rest/v1`));
