# shared-api · 多项目共享后端

Node 零依赖的共享后端：公共能力（环境变量、AI 调用、限流、校验）沉淀在 `lib/`，各业务项目以独立路由挂在 `routes/`，前端静态项目与后端解耦。

## 目录结构

```
service/
├── .env                 # 真实密钥（本机填写，已被 .gitignore 排除，禁止提交）
├── .env.example         # 环境变量占位（可提交）
├── package.json         # 启动脚本，无第三方运行时依赖
├── src/
│   ├── server.js        # 入口：路由分发、CORS、健康检查、统一错误兜底
│   ├── lib/             # 公共内核（与业务无关，所有项目复用）
│   │   ├── env.js       #   环境变量读取（自动解析 .env）
│   │   ├── ai-client.js #   OpenAI 兼容 AI 调用（智谱/火山/DeepSeek 可切换）
│   │   ├── ratelimit.js #   按「项目 + IP」维度限流
│   │   └── validate.js   #   必填字段校验
│   └── routes/
│       └── lingqian.js   # 灵签项目专属：Prompt + 签文字段结构
└── README.md
```

## 本地启动

```bash
cp .env.example .env     # 填入 ZAI_API_KEY
npm start                # 或 node src/server.js
# 访问 http://localhost:3000/api/health
```

需 Node 18+（内置 `fetch`）。未配置 Key 时，AI 接口返回降级标记，由前端回落本地数据。

## 路由约定

- 格式：`POST /api/<项目名>/<动作>`
- 灵签：`POST /api/lingqian/draw-fortune`
  - 请求：`{ "mood": "≤60 字心绪" }`
  - 成功：`{ "success": true, "fortune": { level, verse, commentary, actionAdvice, masterName }, "source": "zhipu-glm-flash" }`
  - 失败/限流：`{ "success": false, "fallback": true, "error": "rate_limited" | "ai_unavailable" }`

## 新增一个项目接入

1. 在 `src/routes/` 新建 `xxx.js`，导出 `handle(body, ip)`；内部复用 `lib/ai-client`、`lib/ratelimit`、`lib/validate`。
2. 在 `src/server.js` 的 `routes` 表注册一条：`'POST /api/xxx/action': (body, ip) => xxx.handle(body, ip)`。
3. 前端调用 `/api/xxx/action`。

## 前端对接

- 后端**不托管前端页面**；前端为纯静态部署，接口走统一后端。
- 同源部署（Nginx 反代 `/api/` 到本服务）：前端用相对路径 `/api/...`。
- 跨域/独立域名：前端把接口基址指向后端域名即可，后端已开启 CORS（`*`）。

## 安全与限流

- 密钥只存在服务端 `.env`，前端代码与网络请求中不出现 Key。
- 限流按 `项目名:IP` 维度：单 IP 每日 5 次、间隔 ≥10 秒（在对应路由 `createLimiter` 处调整）。
- 后端对心绪再次截断至 60 字；返回 JSON 校验必填字段，非法即降级。

## 部署

- **Node 常驻（推荐）**：服务器装 Node 18+，PM2 跑 `src/server.js`，Nginx 反代 `/api/`：
  ```nginx
  location /api/ { proxy_pass http://127.0.0.1:3000; }
  ```
- **云函数**：将 `routes/` 对应逻辑迁到函数，`lib/` 随函数打包；前端指向函数 URL。

## 环境变量

| 变量 | 说明 | 默认 |
|------|------|------|
| `ZAI_API_KEY` | 智谱 API Key（必填） | 无 |
| `MODEL` | 模型 ID | `glm-4-flash` |
| `PORT` | 服务端口 | `3000` |
| `ZAI_BASE` | OpenAI 兼容端点 | `https://open.bigmodel.cn/api/paas/v4` |
