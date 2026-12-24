/**
 * 共享后端入口（Node 零依赖）
 * 路由约定：POST /api/<项目名>/<动作>
 * 新增项目：在 routes/ 下加一个模块，在这里注册一条路由即可。
 */
const http = require('http');
const env = require('./lib/env');
const lingqian = require('./routes/lingqian');
const stats = require('./routes/stats');

const PORT = Number(env.get('PORT', 3000));

function sendJson(res, code, obj) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 8192) req.destroy();
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { reject(new Error('bad_json')); }
    });
    req.on('error', reject);
  });
}

// 路由表：方法 + 路径 → 处理器(body, ip)
const routes = {
  'POST /api/lingqian/draw-fortune': (body, ip) => lingqian.handle(body, ip),
  'GET /api/stats': (body, ip, query) => stats.handle(query, ip)
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // CORS 预检
  if (req.method === 'OPTIONS') return sendJson(res, 204, {});

  // 健康检查
  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { status: 'ok' });
  }

  const handler = routes[`${req.method} ${url.pathname}`];
  if (!handler) return sendJson(res, 404, { success: false, error: 'not_found' });

  try {
    const body = await readBody(req);
    const ip = req.socket.remoteAddress || 'unknown';
    const query = Object.fromEntries(url.searchParams);
    const result = await handler(body, ip, query);
    sendJson(res, 200, { success: true, ...result });
  } catch (e) {
    // 限流 429；鉴权/配置错误透传状态码；其余 AI / 解析失败 502，由前端回落本地兜底
    const code = e.status || 502;
    const known = ['rate_limited', 'unauthorized', 'stats_not_configured'];
    const error = known.includes(e.message) ? e.message : 'ai_unavailable';
    sendJson(res, code, { success: false, fallback: code < 500, error });
  }
});

server.listen(PORT, () => {
  console.log(`共享后端已启动：http://localhost:${PORT}`);
  if (!env.get('ZAI_API_KEY', '')) console.log('⚠️  未配置 ZAI_API_KEY，AI 接口将回落前端本地兜底。');
});
