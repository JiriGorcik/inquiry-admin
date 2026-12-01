# IA-4: Klára zapíše poptávku z telefonu a vyřídí ji

**Zadal:** tech lead
**Odhad:** 4 až 5 hodin, klidně na dvakrát
**Procvičíš:** nový endpoint s validací, formulář s react-hook-form a zod, mutace a obnovení cache, testy formulářů

> Část zákazníků Kláře volá, místo aby vyplnili formulář na webu. Takové poptávky teď nemá kam zapsat. Chci v aplikaci formulář na novou poptávku a na detailu tlačítko, kterým poptávku označí jako vyřízenou. Po změně musí aplikace hned ukazovat nový stav, bez obnovení stránky.

## Co má platit

**API**

- **`POST /api/inquiries`** uloží novou poptávku a vrátí **201** s `{ inquiry }`, stejně jako detail.
- **Povinné** jsou jméno, e-mail, druh zakázky a zpráva. Prázdný text nebo jen mezery se počítají jako nevyplněné. E-mail musí být platný.
- **Druh zakázky** je jedna z pěti hodnot: `kuchyne`, `skrine`, `schody`, `nabytek`, `jine`. Jinou hodnotu API odmítne (400). Ve formuláři se vybírá ze seznamu: Kuchyně, Vestavěné skříně, Schody, Nábytek na míru, Něco jiného.
- **Telefon je nepovinný.** Když chybí, je `null` nebo je to prázdný text, uloží se `null`.
- **Stav nové poptávky je vždy `new`.** Klient ho nastavit nemůže, ani když ho pošle v těle.
- **Neplatná data vrátí 400** a nic se neuloží.
- **E2E testy** pro POST: uložení (201 a kontrola v databázi) a aspoň jedna 400.

**Web**

- **Formulář na `/inquiries/new`**, na seznam z něj vede odkaz. Pole má stejná pravidla jako API a chyby ukáže u polí ještě před odesláním. Neplatný formulář nic neodešle.
- **Po uložení** se otevře detail nové poptávky.
- **Během ukládání** nejde formulář odeslat znovu.
- **Když uložení selže,** formulář zůstane i s vyplněnými údaji a ukáže chybu.
- **Tlačítko na detailu** přepne stav: u nové ji označí jako vyřízenou, u vyřízené ji vrátí mezi nové. Detail pak hned ukáže nový stav. Když změna selže, ukáže chybu.
- **`npm run build` ve složce `web` projde.**
- **Testy komponent:** formulář (neplatný nic neodešle, platný pošle správná data) a změna stavu. Falešné API přes `server.use`, psaní a klikání přes user-event. `npm test` projde.

**Texty a popisky** (kontrola podle nich prvky hledá, ostatní texty včetně chyb u polí jsou na tobě):

| Prvek | Text |
|---|---|
| odkaz ze seznamu | Nová poptávka |
| popisky polí (`<label>`) | Jméno, E-mail, Telefon, Druh zakázky, Zpráva |
| tlačítko formuláře | Uložit poptávku |
| chyba při uložení (`role="alert"`) | Poptávku se nepodařilo uložit. |
| tlačítko stavu | Označit jako vyřízenou / Vrátit mezi nové |
| chyba při změně stavu (`role="alert"`) | Stav se nepodařilo změnit. |

Vzhled neřešíme a nehodnotím ho. Rozložení formuláře ti na požádání vygeneruju. Napojení polí přes `register`, zobrazení chyb a odeslání ale píšeš sám, to je ta nová část.

## Co znáš a co je nové

**Znáš, píšeš sám** a ptáš se, když potřebuješ radu: controller, service a zod schéma v Nestu (IA-2), e2e testy se supertestem (IA-2b), `useQuery`, klíče, `ApiError`, stavy obrazovky a testy s MSW (IA-3).

**Nové, s ukázkou v [rychlokurzu 5](../course/05-forms-mutations.md)**: `useMutation` a obnovení cache, react-hook-form se zod schématem, `.transform` a zahozená pole v zod, testy formulářů přes user-event. Kurz si přečti před začátkem.

## Postup

Pořadí je jen návrh. Klidně ho uprav, jak ti to dává smysl.

1. **Knihovny.** Ve složce `web`:
   ```powershell
   npm install react-hook-form@7.92.0 @hookform/resolvers@7.0.6 zod@4.6.7
   ```
2. **Kostra.** Trasa `/inquiries/new` se stránkou jen s nadpisem a odkaz na ni ze seznamu. Ověř v prohlížeči, že `/inquiries/new` neukáže detail.
3. **Formulář.** Pole, zod schéma a chyby u polí. Odeslání zatím jen vypíše hodnoty do konzole (kurz, část 3).
4. **Endpoint.** `POST /api/inquiries` se schématem a e2e testy (kurz, část 4). Vyzkoušej ho i v `requests.http`.
5. **Uložení.** `useMutation`, po úspěchu obnovit cache a otevřít detail. Chyba a zablokované tlačítko (kurz, části 1 a 2).
6. **Stav.** Tlačítko na detailu, druhá mutace a obnovení cache.
7. **Testy komponent** (kurz, část 5).
8. **Proklikej to.** Proti skutečnému API: nová poptávka ze seznamu, uložení, detail, změna stavu, zpět na seznam.

Commitů můžeš udělat víc, jeden za každý hotový kus.

## Mimo zadání

Úprava údajů existující poptávky. Filtry, hledání a stránkování v IA-5.

## Na konci mi odpověz anglicky

Nahlas a nadiktovaně, jako kolegovi na callu. U každé odpovědi řekni **co** a hned **proč**.

1. Why do you invalidate queries after a mutation, and why with the key `['inquiries']` and not only the detail's key?
2. You validate the inquiry in the form and again in the API. Why both?
3. Why is the save button disabled while the request is running?
4. A client sends `status: "done"` in the body of `POST /api/inquiries`. What happens, and why?

Potom klikni na **Kontrola**. Když projde, napiš „IA-4 hotovo“.
