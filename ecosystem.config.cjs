module.exports = {
  apps: [
    {
      name: 'general-multi-bot',
      script: 'src/index.js',
      node_args: [],
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '200M',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
