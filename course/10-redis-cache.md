# Crash course 10: A cache with Redis

You know the idea from the URL shortener (SD-1): look in Redis first, and on a miss go to the database and save the result. Now you build it. The hard part isn't saving the data, it's knowing when the saved copy is old. The examples are on `Product`, as always.

## 1. Redis next to Postgres

Redis is another program in Docker, so it's one more service in `compose.yaml`:

```yaml
  redis:
    image: redis:8-alpine
    ports:
      - "127.0.0.1:6380:6379"
```

- **`6380:6379`**: inside the container Redis listens on 6379 (its usual port), on your computer it's 6380.
- **`127.0.0.1:`** means only your computer can connect. Without it, Docker opens the port to everybody on the same Wi-Fi, and our Redis has no password.
- **No volume**, unlike `db`. A cache is only a copy, so nothing is lost when it's deleted.

**Looking inside.** Redis has its own console, like `psql` for Postgres:

```powershell
docker compose exec redis redis-cli
```

| Command | What it does |
|---|---|
| `PING` | answers `PONG` when Redis works |
| `KEYS *` | all keys (only on your computer, on a big Redis it blocks everybody else) |
| `GET product:7` | the value under the key |
| `TTL product:7` | how many seconds are left |
| `DEL product:7` | deletes the key |
| `exit` | leaves the console |

**The connection is ready** in `src/redis/redis.service.ts`. It's shared by the whole app, like `PrismaService`. You ask for `RedisService` in a constructor and use `this.redis.client`.

---

## 2. Cache-aside in a service

The cache gets its own service, so `ProductsService` doesn't have to know anything about Redis, keys or JSON:

```ts
@Injectable()
export class ProductCacheService {
  private readonly logger = new Logger(ProductCacheService.name);

  constructor(private readonly redis: RedisService) {}

  async get(id: number): Promise<ProductDetail | null> {
    const saved = await this.redis.client.get(`product:${id}`);
    if (!saved) {
      this.logger.log(`miss product:${id}`);
      return null;
    }
    this.logger.log(`hit product:${id}`);
    return JSON.parse(saved) as ProductDetail;
  }

  async save(id: number, product: object): Promise<void> {
    await this.redis.client.set(`product:${id}`, JSON.stringify(product), {
      expiration: { type: 'EX', value: 60 },
    });
  }
}
```

- **The key** is `product:7`: what it is, a colon, and the id. The colon has no special meaning, it's a habit everybody keeps.
- **The value is text.** Redis doesn't store objects, so you turn it into JSON and back.
- **`expiration`** is the TTL. `EX` means seconds, so this copy is deleted after a minute.
- **`Logger`** is Nest's `console.log` with the time and the name of the class. You see it in the window where the API runs.
- **A new service** goes into `providers` in the module, otherwise Nest can't give it to anybody.

**Dates turn into text.** `JSON.stringify` makes a string from a `Date`, and `JSON.parse` leaves it as a string. So the same field is a `Date` from Prisma and a string from the cache. The browser can't tell, because it gets JSON both times. That's why `get` returns the type from `shared`, where dates are strings.

And the service that reads the product:

```ts
async findOne(id: number) {
  const cached = await this.cache.get(id);
  if (cached) return cached;

  const product = await this.prisma.product.findUnique({ where: { id } });
  if (!product) throw new NotFoundException(`Product ${id} not found`);

  await this.cache.save(id, product);
  return product;
}
```

---

## 3. Old data in the cache

The price of product 7 changes from 500 to 450. The database has 450, but `product:7` still says 500, and everybody sees 500 until the TTL ends. This is called **stale data**.

The fix: after every write, delete the copy. This is called **invalidation**.

```ts
const product = await this.prisma.product.update({ where: { id }, data: { price } });
await this.cache.delete(id);
```

The next read is a miss, takes the new price from the database and saves it again.

- **First the database, then the cache.** The other way round, somebody can read between the two steps: it's a miss, they read the old price and save it again.
- **After the transaction, not inside it.** Inside, nobody else can see the new data yet, so it's the same problem.
- **Every place that writes** has to do it. This is the usual bug: somebody adds a new endpoint a year later and doesn't know about the cache.
- **The TTL is the safety net.** When somebody forgets, or the delete fails, the old data lives for a minute and not forever.

**What's worth caching?** Things that are read much more often than they change, and where a short delay hurts nobody. Never put the price or the stock from a cache into an order.

**On the interview:** *"I use cache-aside: read the cache, on a miss read the database and save it with a TTL. After a write I delete the key, after the commit. The TTL is the safety net for the cases when the delete fails or somebody forgets it."*

---

## 4. When Redis is down

A cache makes the app faster. It mustn't be a reason why the app doesn't work. All the data is still in Postgres, so without Redis the app should only be slower.

The connection is set up for that: when Redis is down, every command throws an error at once and doesn't wait. You decide what happens with the error:

```ts
async delete(id: number): Promise<void> {
  try {
    await this.redis.client.del(`product:${id}`);
  } catch (error) {
    this.logger.warn(`Deleting product:${id} failed: ${String(error)}`);
  }
}
```

- **An error while reading is a miss**: return `null` and the product comes from the database.
- **An error while saving or deleting** goes to the log and the request continues. The user's change is already in the database.
- **`warn`, not silence.** Otherwise nobody finds out that the cache hasn't worked for a week.

You can try it by stopping Redis:

```powershell
docker compose stop redis
docker compose start redis
```

**On the interview:** *"If the cache is down, we read from the database. But I'd watch the load: a database that was used to a tenth of the traffic suddenly gets all of it."*
