/**
 * 环境变量读取（零依赖，自动解析项目根目录 .env）
 */
const fs = require('fs');
const path = require('path');

(function loadEnv() {
  const envPath = path.join(__dirname, '..', '..', '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const val = m[2].replace(/^["']|["']$/g, '');
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
})();

module.exports = {
  get(key, fallback) {
    const v = process.env[key];
    return v === undefined || v === '' ? fallback : v;
  }
};
