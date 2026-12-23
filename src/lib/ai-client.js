/**
 * 通用 AI 客户端：OpenAI 兼容接口（默认智谱 GLM 免费 Flash）
 * 新项目复用此模块，只需传入自己的 systemPrompt 与用户内容。
 */
const env = require('./env');

async function callAI({ systemPrompt, userContent, model, maxTokens = 500, temperature = 0.9 }) {
  const key = env.get('ZAI_API_KEY', '');
  if (!key) throw new Error('missing_key');

  const base = env.get('ZAI_BASE', 'https://open.bigmodel.cn/api/paas/v4');
  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`
    },
    body: JSON.stringify({
      model: model || env.get('MODEL', 'glm-4-flash'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      response_format: { type: 'json_object' },
      max_tokens: maxTokens,
      temperature
    })
  });

  if (!resp.ok) throw new Error('upstream_' + resp.status);
  const data = await resp.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('empty_content');
  return JSON.parse(content);
}

module.exports = { callAI };
