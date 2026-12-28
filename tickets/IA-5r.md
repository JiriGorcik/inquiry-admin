# IA-5r: The inquiry detail from a cache

**From:** tech lead
**You'll practise:** Redis, cache-aside, clearing a cache after a write, an app that survives a failure

> The detail of an inquiry is opened again and again: Klára has it open while she calls, the workshop looks at it, and every time the page is reloaded, we ask the database for the inquiry, the notes and the history. Let's keep it in Redis. But when Klára closes an inquiry, everybody has to see it right away. And if Redis goes down, nobody may notice.

To be honest: with our few inquiries, Postgres answers in milliseconds and a cache isn't needed. We add it to learn it, and we'll need the same Redis later for limiting requests (IA-6b) and for sending e-mails (IA-10).

## What must hold

**Cache**

- **`GET /api/inquiries/:id`** looks in Redis first. On a miss it reads the database and saves the result.
- **The response is the same** from the cache and from the database.
- **A copy lives 5 minutes** at most.
- **An unknown inquiry** still gets 404.

**After a change**

- **A new status or a new note is in the detail right away**, in the history too.
- **Only the changed inquiry is deleted** from the cache, the others stay.

**Log**

- **Every read of the detail** writes one line with `hit` or `miss` and the key.

**Without Redis**

- **The app works, only slower:** reading, changing the status and adding a note. The error is in the log.

**Tests**

- E2E, see step 6.

## What you know and what's new

**Ready for you:** the connection to Redis (`src/redis/`), the `redis` library, and the address for tests in `.env.test`.

**You know, you write it yourself:** a service in Nest, `findOne`, `createNote` and `updateStatus` are yours, `try`/`catch`.

**New, with examples in [crash course 10](../course/10-redis-cache.md):** Redis in Docker (part 1), cache-aside (part 2), old data and deleting it (part 3), Redis is down (part 4).

## Steps

1. **Start Redis** (course, part 1).
   - Install the packages in the project root:
     ```powershell
     npm install
     ```
   - Add the `redis` service to `compose.yaml`. The `db` service has the port open to the whole network, so add `127.0.0.1:` there too. Then start it:
     ```powershell
     docker compose up -d
     ```
   - Add this line to `api/.env`:
     ```
     REDIS_URL="redis://localhost:6380"
     ```
   - Add `RedisModule` to the imports in `app.module.ts` and restart the API. The log must say `Connected to Redis`.
2. **Read through the cache** (course, part 2). Make `InquiryCacheService` in `src/inquiries/inquiry-cache.service.ts` and use it in `findOne`. The unit tests will break, because they don't know the new service: tell me and I'll fix them. Open a detail twice and look for `miss` and `hit` in the log.
3. **See the problem.** Don't fix anything yet. Open a detail, change its status and add a note. What does the detail show, and what does the list show? Tell me why.
4. **Fix it** (course, part 3).
5. **Turn Redis off** (course, part 4). Stop it, open a detail and see what happens. Then make it work without Redis.
6. **Tests.** Tell me what each one must check, I write them, you review them.
7. **Click Kontrola** and answer the questions below.
8. **Pull request.** This time you write the title and the description yourself (What, Why, How to test). I review it like a colleague.

## Out of scope

Caching the list: see question 2. A password for Redis: it's only on your computer.

## At the end, answer me in English

1. After a change we delete the copy. Why don't we just save the new version there?
2. We cache the detail, but not the list. What would make the list harder?
3. **Growth:** Redis goes down for one second, exactly when Klára closes an inquiry. The new status is in the database, but the delete failed. What does she see when Redis is back, and for how long? What would you do about it?

When Kontrola passes and the questions are done, write "IA-5r hotovo".
