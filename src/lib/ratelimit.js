/**
 * 简易内存限流（单进程足够；key 建议带项目名，实现跨项目隔离）
 */
const buckets = new Map();

function createLimiter({ dailyLimit = 5, intervalMs = 10_000 } = {}) {
  return function allowed(key) {
    const now = Date.now();
    const today = new Date().toDateString();
    let b = buckets.get(key);
    if (!b || b.day !== today) {
      b = { day: today, last: 0, count: 0 };
      buckets.set(key, b);
    }
    if (now - b.last < intervalMs) return false;
    if (b.count >= dailyLimit) return false;
    b.last = now;
    b.count += 1;
    return true;
  };
}

module.exports = { createLimiter };
