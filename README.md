# Boomarkt API

[![CI](https://github.com/mrdave3000/boomarkt-api/actions/workflows/ci.yml/badge.svg)](https://github.com/mrdave3000/boomarkt-api/actions/workflows/ci.yml)

The REST API behind the [Boomarkt Android app](https://github.com/mrdave3000/boomarkt-android),
a location-based guide to local businesses. It serves nearby establishments for the map, brand
profiles with their products, coupons and events, full-text search, and coupon redemption.

The service was originally written in 2016 (Express 4, Mongoose 4, callbacks). In 2026 it was
revived as a standalone, tested service: modern Node, async/await, a reproducible Docker stack
with demo data, and fixes for the security issues the new tests uncovered. The HTTP contract the
Android app depends on is unchanged.

## Quick start

All you need is Docker:

```bash
docker compose up --build
```

This starts MongoDB 7 and the API on **http://localhost:6262**, and loads a demo data set of
fictional businesses in Quito, Ecuador. Try:

```bash
curl http://localhost:6262/api/near/-78.4891,-0.2105        # nearest establishments
curl http://localhost:6262/api/search/total/-78.4891,-0.2105/climbing
```

To use it from the Android emulator, point the app's API and static roots at
`http://10.0.2.2:6262` (the emulator's alias for the host machine).

## API

All coordinates are `longitude,latitude` (GeoJSON order). Responses are JSON. Errors return
`{ "error": "<message>" }` with a 400, 404 or 500 status.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/near/:location` | Up to 96 establishments, nearest first, each with its brand (`owner`) embedded |
| GET | `/api/category/:category/:location` | As `near`, filtered by brand category (`food`, `culture`, `sports`, …) |
| GET | `/api/explore/:location` | `{ establishments, products, cupons, events }` from brands within ~1 km |
| GET | `/api/establishment/:id` | One establishment with its brand's products, coupons and events. Counts a view |
| GET | `/api/profile/:id` | Brand profile with establishments, products, coupons and events |
| GET | `/api/product/:id` | Product with its brand and the brand's establishments |
| GET | `/api/cupon/:id` | Coupon with its brand and the brand's establishments |
| GET | `/api/event/:id` | Event with its brand and venue |
| GET | `/api/search/establishment/:location/:query` | Establishments matching name, description or tags, nearest first |
| GET | `/api/search/{product,cupon,event}/:location/:query` | Items from brands within ~2 km matching the query |
| GET | `/api/search/total/:location/:query` | All four content types at once, from brands within ~4 km |
| POST | `/api/code` | Redeem a promo code. Body: `{ email, DeviceID, code }`. Returns `{ store: true }` (201) or `{ store: false }` if the email, device or code was already used |
| GET | `/health` | Liveness check |
| GET | `/uploads/...` | Cover and avatar images referenced by the `cover` / `avatar` fields |

Multi-word searches match any word of 5–18 letters, so `poetry cinema` finds both.

## Development

Requirements: Node 20+ and a MongoDB instance (or just Docker for the database).

```bash
npm install
cp .env.example .env                 # optional: defaults work with a local MongoDB
docker compose up -d mongo           # or use your own MongoDB
npm run seed                         # load the demo data
npm run dev                          # start with auto-reload on http://localhost:6262
```

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `6262` | HTTP port |
| `MONGODB_URI` | `mongodb://localhost:27017/boomarkt` | MongoDB connection string |
| `SEED_DEMO_DATA` | `false` | Load the demo data on startup if the database is empty |

## Testing

```bash
npm test                 # 75 tests
npm run test:coverage    # with coverage (≈98% lines)
npm run lint
```

The tests use Node's built-in test runner, [supertest](https://github.com/ladjs/supertest)
and [mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server). Each test
file starts a real in-memory MongoDB and reseeds it before every test, so the geospatial
queries, populates and indexes run exactly as in production. Nothing is mocked.

CI runs lint and tests on Node 20 and 22, then builds the Docker image, starts the full
stack with `docker compose`, and queries the seeded API.

## Demo data

[`seed/data.json`](seed/data.json) holds nine fictional brands across the app's categories:
eight around La Floresta and La Mariscal in Quito, and one in Cuenca, ~300 km away, which
the tests use to check distance filtering. All names, emails (`.example`) and phone numbers
are invented. The placeholder images in `public/uploads/seed/` are generated from the same
file by [`scripts/generate_seed_images.py`](scripts/generate_seed_images.py).

## What changed from the 2016 version

The new test suite found these problems in the original service. Each one has a regression test.

- **Regex injection and ReDoS in search.** Search text was passed straight into
  `new RegExp(...)`. A query like `(a+)+$` could hang the server: the regression test took
  140 seconds against the old code. A query like `(((` crashed the request, and `.*` matched
  everything. User input is now escaped and limited to 100 characters.
- **Password hashes leaked.** Every endpoint that embedded a brand (`owner`) returned the
  whole document, including `password`. The field is now excluded from every query.
- **Server crash on unknown ids.** `/api/establishment/:id` read `est.views` on a `null`
  result. An unknown or malformed id threw inside a callback and brought the process down.
  Missing documents now return 404.
- **Coupon redemption bypass and false duplicates.** Emails and device ids were matched as
  regex substrings. `auser@x.com` was refused because `user@x.com` existed, and `.*` matched
  anyone. Matching is now exact (case-insensitive for email), and all fields are validated.
- **Errors swallowed.** Database errors were ignored and the API answered `200` with an
  empty body. Errors now return proper status codes.
- **Unsafe CORS.** The API echoed any `Origin` with `Allow-Credentials: true`. As a public,
  read-only API it now sends `Access-Control-Allow-Origin: *` without credentials.
- **Hardcoded secrets and unused infrastructure.** A hardcoded session secret and a Redis
  session store that no endpoint used have been removed.

Other changes: Express 5 and Mongoose 8 with async/await, Helmet security headers, request
body size limits, validated coordinates, atomic view counting, and graceful shutdown.

## Project structure

```
src/
├── app.js              # Express app (middleware, routes, error handling)
├── server.js           # Entry point: connect to MongoDB, seed if asked, listen
├── config.js           # Environment configuration
├── models.js           # Mongoose schemas (unchanged data model from 2016)
├── routes/
│   ├── api.js          # Route table
│   └── handlers.js     # Endpoint implementations
└── lib/
    ├── geo.js          # Coordinate parsing and geo query helpers
    ├── search.js       # Safe search-regex builder
    └── errors.js       # HTTP error types
seed/                   # Demo data set and loader (`npm run seed`)
test/                   # API and unit tests
public/uploads/seed/    # Generated demo images
```
