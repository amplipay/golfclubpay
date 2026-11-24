// PM2 process list for GolfCRM. Start with: pm2 start ecosystem.config.cjs
// Each app reads the rest of its settings from its own .env file.
module.exports = {
  apps: [
    {
      name: "golfBE",
      cwd: "./golfBE",
      script: "app.js",
      env: { NODE_ENV: "production", PORT: 4456 },
    },
    {
      name: "golfFE",
      cwd: "./golfFE",
      script: "server.js",
      env: { NODE_ENV: "production", PORT: 3019 },
    },
    {
      name: "golfLP",
      cwd: "./golfLP",
      script: "server.js",
      env: { NODE_ENV: "production", PORT: 3000 },
    },
  ],
};
