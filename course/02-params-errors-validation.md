# Rychlokurz 2: parametry, chyby a validace

Čtyři věci, které v IA-2 uvidíš poprvé. Ukázky jsou zase na `Product`, ne na poptávkách. U každé je věta na pohovor, tentokrát rovnou anglicky.

## Kudy jde požadavek teď

```
PATCH /api/products/7   { "price": 1200 }
  → pipe        "7" udělá číslo 7, tělo zkontroluje podle schématu    (400, když nesedí)
  → controller  zavolá service s čistými daty
  → service     pravidla aplikace: produkt musí existovat           (404, když neexistuje)
  → Prisma      UPDATE ...
```

Pipe je kontrola u vstupu: zastaví špatná data dřív, než se dostanou k tvému kódu.

---

## 1. Parametr v cestě a `ParseIntPipe`

```ts
@Get(':id')
async getProduct(@Param('id', ParseIntPipe) id: number) {
  return { product: await this.productsService.findOne(id) };
}
```

- `:id` v cestě je proměnná. `@Param('id')` ji vytáhne.
- Z adresy přijde vždycky **řetězec** `"7"`. Databáze ale chce číslo.
- `ParseIntPipe` ho převede na `7`. Když to číslo není (`/api/products/abc`), sám vrátí **400** a tvoje metoda se vůbec nespustí.
- Import: `Param` a `ParseIntPipe` jsou z `@nestjs/common`.

**On the interview:** *"Route params are always strings, so I use `ParseIntPipe`. It converts the id and returns 400 before my handler runs if it isn't a number."*

---

## 2. Chyba jako HTTP odpověď

```ts
async findOne(id: number) {
  const product = await this.prisma.product.findUnique({ where: { id } });
  if (!product) throw new NotFoundException(`Product ${id} not found`);
  return product;
}
```

- Nest chytí vyhozenou výjimku a pošle z ní JSON se správným stavem:
  `{ "statusCode": 404, "message": "Product 7 not found", "error": "Not Found" }`
- Nejčastější: `BadRequestException` 400, `UnauthorizedException` 401, `ForbiddenException` 403, `NotFoundException` 404, `ConflictException` 409. Všechny jsou z `@nestjs/common`.
- **Patří do service.** „Produkt musí existovat“ je pravidlo aplikace. Service ho pak hlídá pro každého, kdo ho volá, ne jen pro jeden controller.
- `findUnique` vrací `null`, když řádek není. Proto ta kontrola `if (!product)`.

**On the interview:** *"The service throws `NotFoundException` and Nest turns it into a 404 response. The rule lives in the service, so every caller gets it."*

---

## 3. Validace těla požadavku se zod

**Proč vůbec:** TypeScript typy po převodu na JavaScript zmizí. Když napíšeš `body: { price: number }`, je to jen slib, nikdo to nekontroluje. Klient může poslat `{ "price": "hodně" }` nebo nic. Na hranici aplikace, tedy tam, kudy vstupují cizí data, se proto kontroluje za běhu.

**Schéma** popisuje, jak mají data vypadat:

```ts
// products/product.schemas.ts
import { z } from 'zod';

export const updatePriceSchema = z.object({
  price: z.number().int().positive(),
});
export type UpdatePriceBody = z.infer<typeof updatePriceSchema>;   // typ odvozený ze schématu, nepíšeš ho dvakrát
```

Pro výčet hodnot je `z.enum(['red', 'blue'])`. Výčet z Prismy jde předat rovnou, třeba `z.enum(Color)`, kde `Color` importuješ z `../generated/prisma/client.js`. Povolené hodnoty pak máš jen na jednom místě, ve schématu Prismy.

**Zapnutí jednou pro celou aplikaci** v `main.ts`:

```ts
import { StandardSchemaValidationPipe } from '@nestjs/common';
// ...
app.useGlobalPipes(new StandardSchemaValidationPipe());
```

**Použití v controlleru:**

```ts
@Patch(':id')
async changePrice(
  @Param('id', ParseIntPipe) id: number,
  @Body({ schema: updatePriceSchema }) body: UpdatePriceBody,
) {
  return { product: await this.productsService.updatePrice(id, body.price) };
}
```

Když tělo neprojde, Nest vrátí 400 se zprávou, co je špatně, například `"price: Invalid input: expected number, received string"`. Do metody se dostanou jen platná data.

**Starší způsob, který potkáš ve firmách:** třída DTO s dekorátory z `class-validator` (`@IsInt()`, `@IsPositive()`) a `ValidationPipe`. Funguje to stejně, jen se pravidla píšou jako dekorátory na třídě. Zod má výhodu, že stejné schéma použiješ i na frontendu ve formuláři.

**On the interview:** *"TypeScript types disappear at runtime, so I validate input at the boundary with a zod schema. Invalid requests get a 400 before they reach my code, and the type is inferred from the schema."*

---

## 4. Prisma: když řádek neexistuje

| Metoda | Když řádek není |
|---|---|
| `findUnique({ where: { id } })` | vrátí `null` |
| `update({ where: { id }, data })` | **vyhodí chybu** s kódem `P2025` |
| `delete({ where: { id } })` | vyhodí chybu s kódem `P2025` |

U `update` tedy chybu chytíš a přeložíš na 404:

```ts
import { Prisma } from '../generated/prisma/client.js';

async updatePrice(id: number, price: number) {
  try {
    return await this.prisma.product.update({ where: { id }, data: { price } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new NotFoundException(`Product ${id} not found`);
    }
    throw error;          // jinou chybu nespolkni, ať je vidět
  }
}
```

- `return await` uvnitř `try` je nutné. Bez `await` by chyba vyletěla až mimo `try` a `catch` by ji nechytil.
- **Proč ne nejdřív `findUnique` a pak `update`:** byly by to dva dotazy místo jednoho a mezi nimi by mohl někdo řádek smazat. Jeden dotaz a chycení chyby je kratší a spolehlivější.

**On the interview:** *"`update` throws P2025 when the record doesn't exist. I catch that specific code and rethrow it as a 404; any other error I rethrow unchanged, so it isn't swallowed."*

---

## 5. Test chyby

```ts
it('throws 404 when the product does not exist', async () => {
  prisma.product.findUnique.mockResolvedValue(null);
  await expect(service.findOne(7)).rejects.toBeInstanceOf(NotFoundException);
});

it('turns a missing record on update into 404', async () => {
  prisma.product.update.mockRejectedValue(
    new Prisma.PrismaClientKnownRequestError('Record not found', { code: 'P2025', clientVersion: 'test' }),
  );
  await expect(service.updatePrice(7, 100)).rejects.toBeInstanceOf(NotFoundException);
});
```

- `mockResolvedValue` = Promise skončí úspěchem, `mockRejectedValue` = Promise skončí chybou.
- `resolves` čeká úspěch, `rejects` čeká chybu.
- Testuj obě cesty: když to projde i když to selže. Chybová cesta je ta, na kterou se při psaní zapomíná.
