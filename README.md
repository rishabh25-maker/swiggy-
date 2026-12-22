# Campus Meal Pass — Toing concept prototype

A mobile-responsive, browser-only hackathon prototype for predictable everyday meals on campus.

## Run locally

No build step or external API key is required.

```bash
cd campus-meal-pass
python -m http.server 4173
```

Open `http://localhost:4173` in a browser.

## Demo flow

1. Click **Explore meal passes** and choose the 5-meal or 20-meal pass.
2. Complete simulated student verification (use any demo name, email-shaped address and last 2–4 ID characters; do not enter a real ID).
3. Activate the pass. Checkout is simulated; no payment is collected.
4. Pick a meal date, slot and thali, then confirm the booking.
5. Open **Deliveries** and click **Simulate next update** to advance the status.
6. Skip a meal before the simulated kitchen cut-off to see one credit restored.
7. Submit a rating and open **Pilot operations** from the footer to inspect batch counts and illustrative unit economics.

All state is stored in the browser's localStorage. Use **Reset demo data** in the footer to start over.

## What is real vs simulated

- Functional in the browser: tab navigation, local demo verification, pass activation, credits, meal booking, duplicate-slot prevention, skip/restore, delivery status progression, feedback, and operations metrics.
- Simulated: payment, identity checks, real kitchens, food safety audits, notifications, delivery tracking, shared rider batching and Swiggy ordering.
- No user data is sent to a server. Avoid entering actual student IDs or payment details.

## Swiggy MCP integration

The `server/swiggyMcpAdapter.example.ts` file shows the intended backend adapter seam. The browser uses `integrations/demoMcpAdapter.js`, which returns fixture data and never calls Swiggy.

Swiggy Food MCP is documented at `https://mcp.swiggy.com/food` and exposes restaurant/menu discovery, cart, ordering and tracking tools. MCP authentication uses OAuth 2.1 + PKCE. For a production integration, connect from a trusted backend and obtain the necessary Swiggy Builders Club access. Keep tokens out of frontend bundles.

MCP can help with restaurant discovery, menus, carts, order placement and order tracking. It does not, based on the public tool catalogue, establish the subscription-credit ledger, student verification, campus hand-off or shared dispatch batching. Those remain Campus Meal Pass domain/operations services and must be validated with Swiggy.

## Project files

- `index.html` — app shell and views
- `styles.css` — responsive visual system
- `app.js` — user journey and local state
- `integrations/demoMcpAdapter.js` — safe fixture adapter
- `server/swiggyMcpAdapter.example.ts` — backend MCP integration seam
- `docs/` — supporting integration notes
