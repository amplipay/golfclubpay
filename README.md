# GolfClubPay / GolfCRM

Three Node.js apps, each in its own folder:

| Folder | What it is | Stack | Production port (PM2) |
|---|---|---|---|
| `golfBE` | REST API and business logic | Node.js, Express, MongoDB (Mongoose) | 50002 |
| `golfFE` | Admin dashboard | Next.js, custom `server.js` | 50001 |
| `golfLP` | Marketing / landing page | Next.js, custom `server.js` | 50000 |

Each app needs its own `.env`. Copy `.env.example` in each folder and fill in real values. Never commit `.env` files.

Node.js 22 LTS is required (golfLP needs >= 22.4.1).

```bash
cd golfBE && npm install && node app.js
cd golfFE && npm install --legacy-peer-deps && npm run build && PORT=3019 node server.js
cd golfLP && npm install && npm run build && PORT=3000 node server.js
```
