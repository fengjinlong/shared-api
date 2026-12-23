/**
 * 灵签项目专属路由：Prompt、签文字段结构只在这里定义。
 * 公共能力（AI 调用 / 限流 / 校验）复用 ../lib 内核。
 */
const { callAI } = require('../lib/ai-client');
const { requiredFields } = require('../lib/validate');
const { createLimiter } = require('../lib/ratelimit');

const limiter = createLimiter({ dailyLimit: 5, intervalMs: 10_000 });

const FIELDS = ['level', 'verse', 'commentary', 'actionAdvice', 'masterName'];

const SYSTEM_PROMPT = [
  '你是「心境解忧馆」新国风解忧司签官。根据用户当下心绪，从老子、庄子、王阳明、孙子、释迦牟尼、',
  '苏东坡、陶渊明、王维、陆羽、刘禹锡、白居易、六祖惠能、荀子、孟子、唐寅、陆游、郑板桥、',
  '史蒂夫·乔布斯、埃隆·马斯克、沙法利·萨巴瑞中择一契合智者，赐予一枚温暖、解压、不带迷信色彩的今日灵签。',
  '严格只输出合法 JSON（不要输出多余解释或 Markdown 代码块），字段要求：',
  '- level: 签级，格式“XX签 · 四字签题”，积极治愈，4~10 字',
  '- verse: 2~4 句雅致古风签诗，20~40 字，句间用换行分隔',
  '- commentary: 结合该智者思想的现代共情解读，45~70 字',
  '- actionAdvice: 以“今日宜：”开头的 1~2 件具体微行动，25~45 字',
  '- masterName: 赐签智者姓名，2~8 字'
].join('\n');

/**
 * @param {object} body  请求体 { mood?: string }
 * @param {string} ip    调用方 IP（限流维度）
 * @returns {Promise<{fortune: object, source: string}>}
 */
async function handle(body, ip) {
  const mood = String(body.mood || '').slice(0, 60); // 后端再截一次，防超量
  if (!limiter(`lingqian:${ip}`)) {
    throw Object.assign(new Error('rate_limited'), { status: 429 });
  }

  const raw = await callAI({
    systemPrompt: SYSTEM_PROMPT,
    userContent: mood ? `当下心绪：${mood}` : '心绪平和，请随机赐予一枚今日灵签。'
  });
  const fortune = requiredFields(raw, FIELDS);
  return { fortune, source: 'zhipu-glm-flash' };
}

module.exports = { handle };
