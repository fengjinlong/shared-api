/**
 * Nginx 访问日志解析与按天聚合（零依赖）
 * 数据源：Nginx access.log（combined 格式）。
 * 路径从日志动态分组，不写死现有接口名；后续新增 /api/ 接口自动纳入统计。
 */
const fs = require('fs');

const MONTHS = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12'
};

// 标准 combined 日志：IP - - [时间] "请求" 状态码 字节 "referer" "UA" "XFF"
const LINE_RE = /^(\S+) \S+ \S+ \[([^\]]+)\] "([^"]*)" (\d{3})/;

/**
 * 解析单行日志，返回 { date, method, path, status }；不符合统计口径返回 null
 * 口径：仅 /api/ 前缀、排除 OPTIONS 预检、排除健康检查 /api/health
 */
function parseLine(line) {
  const m = line.match(LINE_RE);
  if (!m) return null;
  const [, , time, request, statusStr] = m;

  const parts = request.split(' ');
  if (parts.length < 2) return null; // 扫描器乱请求，无方法/路径
  const method = parts[0];
  const path = parts[1].split('?')[0]; // 去掉查询串，避免 /api/health?_t=xxx 绕过排除

  if (method === 'OPTIONS') return null;
  if (!path.startsWith('/api/')) return null;
  if (path === '/api/health' || path === '/api/stats') return null; // 健康检查与统计自身不计入

  const dm = time.match(/^(\d{2})\/([A-Za-z]{3})\/(\d{4}):/);
  if (!dm || !MONTHS[dm[2]]) return null;
  const date = `${dm[3]}-${MONTHS[dm[2]]}-${dm[1]}`;

  return { date, method, path, status: Number(statusStr) };
}

/** 状态码归类：200 成功；429 限流；其余记为报错 */
function classify(status) {
  if (status === 200) return 'ok';
  if (status === 429) return 'rateLimited';
  return 'errors';
}

/** 生成最近 days 天的日期序列（含今天，服务器本地时区），格式 YYYY-MM-DD */
function recentDays(days) {
  const out = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    out.push(`${d.getFullYear()}-${mm}-${dd}`);
  }
  return out;
}

/**
 * 聚合记录
 * @param {Array} records  parseLine 结果数组
 * @param {{days:number, path:string}} opts  path 为 'all' 或精确路径
 */
function aggregate(records, { days, path }) {
  const dates = recentDays(days);
  const dateSet = new Set(dates);
  const series = dates.map((date) => ({
    date, total: 0, ok: 0, rateLimited: 0, errors: 0
  }));
  const byDate = Object.fromEntries(dates.map((d) => [d, series[dates.indexOf(d)]]));
  const pathCount = new Map();

  for (const r of records) {
    if (!dateSet.has(r.date)) continue;
    if (path !== 'all' && r.path !== path) continue;
    const bucket = byDate[r.date];
    const cls = classify(r.status);
    bucket.total += 1;
    bucket[cls] += 1;
    pathCount.set(r.path, (pathCount.get(r.path) || 0) + 1);
  }

  const topPaths = [...pathCount.entries()]
    .map(([p, count]) => ({ path: p, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const last = series[series.length - 1];
  const prev = series[series.length - 2];
  const summary = {
    today: last ? last.total : 0,
    yesterday: prev ? prev.total : 0,
    lastN: series.reduce((s, x) => s + x.total, 0),
    errors: series.reduce((s, x) => s + x.errors, 0),
    rateLimited: series.reduce((s, x) => s + x.rateLimited, 0)
  };

  return { range: { days, from: dates[0], to: dates[dates.length - 1] }, summary, series, topPaths };
}

/** 读取日志文件并聚合；文件不存在或不可读时返回空结果，不抛错 */
function readAndAggregate({ days, path, logFile }) {
  let lines = [];
  try {
    lines = fs.readFileSync(logFile, 'utf8').split('\n');
  } catch {
    return aggregate([], { days, path });
  }
  const records = lines.map(parseLine).filter(Boolean);
  return aggregate(records, { days, path });
}

module.exports = { parseLine, classify, recentDays, aggregate, readAndAggregate };
