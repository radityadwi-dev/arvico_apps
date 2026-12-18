module.exports = {
  apps: [
    {
      name: 'arvico-backend',
      cwd: '/var/www/arvico_apps/backend',
      script: 'dist/server.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      kill_timeout: 15000,
      listen_timeout: 10000,
      merge_logs: true,
      time: true,
      env_production: {
        NODE_ENV: 'production',
        PORT: '3001',
      },
    },
  ],
};
