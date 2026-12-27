# Inquiry Admin

An internal app for a joinery shop: customer inquiries in one place, with a list, filters, a detail page and a status.

This is a guided practice project. I build it step by step from written briefs to learn full-stack development with NestJS and PostgreSQL.

- **What I write:** the application logic in the API and the web, and the tests up to IA-4.
- **What I was given:** the briefs, course notes, labs, parts of the project setup, and page markup and styling. Since IA-5, I describe what each test must check and review it, but I don't write the test code.

## Stack

- **API:** NestJS, Prisma, PostgreSQL, Redis, zod
- **Web:** React, Vite, React Router, TanStack Query, React Hook Form
- **Shared package:** zod schemas and types used by both sides (npm workspaces)
- **Tests:** Vitest, Supertest against a real database, Testing Library, MSW

## Run it

You need Node.js 22+ and Docker.

```sh
cp api/.env.example api/.env
npm install
docker compose up -d --wait

cd api
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

In a second terminal:

```sh
cd web
npm run dev
```

The web runs on http://localhost:5173 and the API on http://localhost:3000/api.

## Tests

```sh
cd api && npm test && npm run test:e2e
cd web && npm test
```

The e2e tests use their own database, so the development data stays untouched.

## What is where

| Folder | Content |
|---|---|
| `api` | NestJS API and the Prisma schema with migrations |
| `web` | React app |
| `shared` | schemas and types shared by both |
| `tickets` | briefs for each feature (the older ones in Czech) |
| `course` | notes for each topic |
| `labs` | SQL labs: query plans and indexes, schema design, transactions and locks |
