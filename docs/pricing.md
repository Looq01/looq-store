# Hosted pricing: cost model

Hosted plan: **₹299 a month + GST** or **₹2,999 a year**. There is no fee per order, and the self-hosted version is free (AGPL-3.0).

The price is set from the most a store could cost us in a busy month, worked out for **100 stores**.

## Worst-case monthly cost for 100 stores

| Item | Assumption | USD / month |
|---|---|---|
| App server | 1 small VM (2 vCPU, 4 GB) or Workers paid plan; it serves every tenant from one build | 10 |
| Database + backups | Managed Postgres/D1 starter tier, daily backups | 10 |
| Images | Product photos stay in the owner's sheet/Drive; we cache thumbnails only (~20 GB) | 3 |
| Wildcard domain + HTTPS | `*.looqstore.com` domain; free TLS | 2 |
| Transactional email | Order and login mails, ~30k a month | 15 |
| AI assistant | Every store uses its full 1,000 replies: 6k input + 400 output tokens per reply on Claude Haiku 5.5 ($0.10 / $0.50 per MTok) ≈ $0.80 per store | 80 |
| Monitoring, logs, spare | | 10 |
| **Total** | | **≈ $130 ≈ ₹11,000** |

That is **≈ ₹110 per store** in the worst month. A typical month (stores using about 20% of their AI replies) is about **₹40 per store**.

## Why ₹299

- **Revenue at 100 stores:** 100 × ₹299 = ₹29,900 a month, net of GST.
  - Subtract the payment-processor fee (~2.5%) for the subscription itself.
  - That leaves **≈ 60% gross margin in the worst case**, and about 85% in a typical month.
- **Comparison:**
  - It matches the cheapest store plans Indian small sellers already pay: Dukaan Starter at about ₹299 plus a fee per order, and Shopify Starter at ₹399.
  - We take no cut of sales. That is the difference we market on.
- **AI usage is bounded:**
  - The 1,000-reply cap is the only usage-based cost.
  - A store that needs more adds its own model key, so our worst case never grows past the table above.
- **Yearly plan:** ₹2,999 is roughly 2 months free. It brings cash in early and cuts churn.

Revisit this once real usage data exists: AI replies per store, emails per order, and image cache size.
