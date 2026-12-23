/**
 * PM2 进程配置：在服务器 /opt/shared-api 下常驻运行后端。
 *
 * 常用命令（在服务器 /opt/shared-api 目录执行）：
 *   pm2 start ecosystem.config.js --only shared-api   # 首次启动
 *   pm2 reload shared-api                            # 重载（不停机）
 *   pm2 logs shared-api                              # 查看日志
 *   pm2 save                                         # 保存进程列表（配合开机自启）
 */
module.exports = {
  apps: [
    {
      name: 'shared-api',
      script: 'src/server.js',
      cwd: '/opt/shared-api',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '200M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      }
    }
  ]
};
