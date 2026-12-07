module.exports = {
  apps: [
    {
      name: 'hasumi-bot',
      script: 'index.js',
      cwd: __dirname,
      instances: 1,
      // Discord bot 用長連線 WebSocket，應以 fork 模式執行；cluster 模式是給
      // 監聽埠口的 HTTP 伺服器用的，用在 bot 上可能導致 presence 不穩。
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '150M',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
