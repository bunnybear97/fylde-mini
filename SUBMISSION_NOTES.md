# Fylde Clinic developer task – submission notes

## Part 1: bugs found

1. src/lib/pricing.ts (computeTotals) – the delivery fee is a Money string, so `subtotal + delivery` joined the two as text (149 + "4.99" gave "1494.99"). Customers would be charged the wrong amount. Fixed by converting to a number and formatting the total to 2 decimals.
2. src/lib/pricing.ts (computeTotals) – VAT was calculated as price × 20 / 100, as if VAT were added on top. Our prices already include VAT, so the VAT inside a price is price × 20 / 120. Invoices showed too much VAT (2.40 instead of 2.00 on a £12 item), which is a tax reporting problem.
3. src/lib/pricing.ts (isPriceLockActive) – the code rounded the elapsed time down to whole days and used `<= 25`, so the lock price was still given up to almost 26 days after dispatch. The rule is exactly 25 × 24 hours. This lost revenue on every late reorder.
4. src/lib/pricing.ts (lastSinglePenDispatch) – it used `find`, which returns the first matching order in the list, not the most recent dispatch. A returning customer could be measured from an old dispatch and wrongly lose the lock price they are entitled to.
5. src/app.ts (GET /orders/:id) – the endpoint returned any order by id without checking it belonged to the logged-in user. Any customer could read another patient's order, which is a serious health data breach. It now only returns the user's own orders and responds 404 otherwise, so it does not reveal that other orders exist.
6. src/app.ts (payment webhook) – a repeated "paid" webhook added the £5 referral credit again each time, and every paid order from a referred customer triggered it, not just the first. The webhook now ignores repeats for an order that is no longer pending, and only rewards the referrer on the customer's first paid order.
7. src/app.ts (POST /orders) – quantity accepted 0, negative and fractional numbers, which could create zero or negative totals. Quantities must now be whole positive numbers.

Each fix has a test in test/pricing.test.ts or test/api.test.ts that fails on the original code.

## Part 2: notes on nextDispatchDate

- I convert the approval instant to Europe/London clock time with `Intl.DateTimeFormat` (no extra dependency), so GMT and BST are handled by the platform's time zone data rather than by hand.
- I then work only with the UK calendar date (held as a UTC-midnight Date), so stepping forward a day never runs into a daylight-saving jump.
- Same-day dispatch only if the UK date is Monday to Friday, not in `closures`, and the UK hour is before 12. Otherwise I step to the next weekday that is not closed.
- Tests added: exactly 12:00, 11:59, summer time either side of midday, just after midnight BST on a Monday, both clock-change weekends in 2027, a morning approval on a closed weekday, a closure on the next working day, Friday morning, and an invalid date.
- A loop cap of 366 days stops an endless loop if the closures list blocked every day.

## Q1. Adding a required column to a 50,000-row Postgres table without downtime

I would do it in steps so old and new code both keep working:
1. Add the column as nullable (or with a constant default, which Postgres 11+ adds instantly without rewriting the table).
2. Deploy code that writes the new column on every insert and update, while still tolerating nulls when reading.
3. Backfill existing rows in small batches so the table is not locked for long.
4. Once there are no nulls left, add the NOT NULL constraint. For large tables I would add a CHECK constraint as NOT VALID, validate it, then set NOT NULL.
5. Finally deploy code that relies on the column being present.
So the database change goes first, then code that writes it, then the constraint, then code that depends on it.

## Q2. Making sure a "paid" payment webhook is genuine

A shared secret header can leak and be replayed. In production I would verify the provider's signature (for example an HMAC of the raw request body with the webhook signing secret), compare it in constant time, and reject requests whose timestamp is too old to stop replays. I would also record each event id so duplicates are ignored, and before marking an order paid I would confirm the payment status, amount and currency with the provider's API rather than trusting the webhook body alone. The secret itself would live in a secrets manager, not in code.

## Q3. "I was charged but my order still says pending"

1. Get the order id and the customer's payment reference, and check the order record (status, paymentId).
2. Look in the payment provider's dashboard to confirm the payment really succeeded, and for which order and amount.
3. Check whether the "paid" webhook was sent, and our logs for that delivery: did it reach us, and did we return an error (401 bad secret, 400 validation, 404 order not found, a timeout or a 500)?
4. If it failed, find out why (for example the order id did not match, or a deploy broke the handler), fix it, and replay the webhook from the provider so the order is updated through the normal path.
5. Tell the customer what happened, and check whether any other orders were affected in the same time window.
6. Add monitoring or a regular job that compares provider payments with pending orders so this is caught before customers notice.

## Q4. One thing I would change in this codebase

I would store money as integer pence (or use a decimal library) instead of floating point numbers converted to strings. Floating point arithmetic can give rounding errors such as 0.1 + 0.2 = 0.30000000000000004, and the string Money type made the delivery bug easy to write. Working in pence everywhere and formatting only at the edges would remove a whole class of pricing and VAT bugs.

## AI tools

I used Claude (Anthropic) as an assistant: to help read through the code against the rules, suggest likely bugs and edge cases, and draft tests and these notes. I reviewed, ran and checked every change myself and can explain each one.
