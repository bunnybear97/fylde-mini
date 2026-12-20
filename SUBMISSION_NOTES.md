# Fylde task notes

## Part 1 bugs

1. pricing.ts computeTotals. The delivery fee is a string so it was getting joined onto the subtotal as text instead of added (149 + "4.99" gave "1494.99"). Customers would be charged the wrong amount. I convert it to a number first now.
2. pricing.ts computeTotals. VAT was worked out as 20% on top of the price but the prices already include VAT. On a 12 pound item the VAT should be 2.00 not 2.40, so invoices and VAT reports were wrong.
3. pricing.ts isPriceLockActive. It rounded down to whole days so customers still got the lock price for nearly 26 days instead of 25. That loses money on late reorders.
4. pricing.ts lastSinglePenDispatch. It took the first matching order instead of the latest dispatch, so a returning customer could be checked against an old order and miss out on a price they should get.
5. app.ts get order by id. It didn't check who the order belonged to, so any customer could see another patient's order. Now it only returns your own orders and gives a 404 otherwise.
6. app.ts payment webhook. The referrer got another 5 pounds every time the same paid webhook came in, and it paid out on every order not just the first. Now repeats are ignored and credit is only given on the first paid order.
7. app.ts create order. Quantity could be 0, negative or a decimal. Now it has to be a whole number above 0.

There are tests for each of these in the test folder.

## Part 2 nextDispatchDate

I convert the time to UK time with Intl.DateTimeFormat so I don't have to deal with GMT and BST myself. Then I just work with the UK date so moving to the next day isn't affected by the clocks changing.

If it's a weekday, not a closure day and before 12 it goes out the same day. If not I move forward to the next open weekday. I stop the loop after a year in case every day is closed.

Tests cover 11:59 and 12:00, summer time, just after midnight, both clock change weekends in 2027, closure days, a Friday morning and an invalid date.

## Questions

Q1. I wouldn't do it all at once. First add the column as nullable or with a fixed default. Then change the code so it always fills in the new column. Then fill in the old rows in small batches so the table isn't locked for long. When there are no empty values left make it NOT NULL. Last, release the code that depends on it.

Q2. A shared secret in a header can leak and then anyone could fake a payment. I'd check the payment provider's signature instead and reject old requests so they can't be replayed. I'd save each event id so the same event isn't handled twice, and check with the provider that the payment really went through for the right amount before marking the order paid. The secret would go in a secrets manager, not in the code.

Q3. Get the order id and look at the order in the database. Check the payment provider's dashboard to make sure the payment went through. Look at our logs to see if the paid webhook reached us and why it failed. Fix the cause and resend the webhook so the order updates properly. Let the customer know and check if other orders were hit too. Longer term add a check that compares payments with pending orders.

Q4. I'd store money as whole pence instead of decimals and strings. Decimals can give small rounding errors and keeping money as a string is what caused the delivery bug.

## AI

I used Claude to help me go through the code, find possible bugs and write the tests and notes. I ran and checked everything myself and I can explain every change.
