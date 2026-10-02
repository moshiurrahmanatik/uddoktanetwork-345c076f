// PM2: runs the built app (Worker build) locally via wrangler on port 3000
module.exports = {
  apps: [
    {
      name: "uddokta",
      cwd: "/opt/uddokta",
      script: "npx",
      args: "wrangler dev -c dist/server/wrangler.json --ip 127.0.0.1 --port 3000 --env-file .dev.vars",
      env: { NODE_ENV: "production" },
      max_memory_restart: "1G",
      autorestart: true,
    },
  ],
};
