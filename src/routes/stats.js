/**
 * 访问统计路由：读取 Nginx 日志按天聚合，供统计页画图。
 * 访问控制：简单口令 ?key=xxx（口令存服务端 .env: STATS_KEY，不入库）。
 */
const env = require('../lib/env');
const { readAndAggregate } = require('../lib/log-parser');

const ALLOWED_DAYS = [7, 30, 90];
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 分钟缓存，避免每次打开页面全量扫日志
const cache = new Map();

function clampDays(raw) {
  const n = Number(raw);
  if (ALLOWED_DAYS.includes(n)) return n;
  return 7;
}

/**
 * @param {object} query  URL 查询参数 { key, days, path }
 * @param {string} ip     调用方 IP（预留，本期不做 IP 维度统计）
 */
function handle(query, ip) {
  const key = env.get('STATS_KEY', '');
  if (!key) throw Object.assign(new Error('stats_not_configured'), { status: 503 });
  if (query.key !== key) throw Object.assign(new Error('unauthorized'), { status: 401 });

  const days = clampDays(query.days);
  const path = typeof query.path === 'string' && query.path ? query.path : 'all';
  const logFile = env.get('NGINX_ACCESS_LOG', '/var/log/nginx/access.log');
  const cacheKey = `${days}:${path}`;

  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return { success: true, cached: true, ...hit.data };
  }

  const data = readAndAggregate({ days, path, logFile });
  cache.set(cacheKey, { at: Date.now(), data });
  return { success: true, cached: false, ...data };
}

module.exports = { handle };
