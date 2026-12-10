# Settled

**Know what you owe this Ramadan. Pay it. Be done.**

Settled works out a person's four Ramadan obligations in plain words — Zakat, Zakat al-Fitr, Fidya and Kaffarah — keeps one ledger of what they've given anywhere (family abroad, the masjid box, LaunchGood), and sends each remaining amount to the right kind of LaunchGood campaign.

Built for **BuildGood**, the Ramadan buildathon (Social Good track).

## The problem

- About 1 in 4 Muslims aren't confident they calculate Zakat correctly.
- The hard cases — worn gold jewellery, 401(k)s, long-term shares — have more than one scholarly answer, and most calculators hide that.
- Gold prices nearly doubled, so the gold and silver nisab are now far apart. Which one you use can decide whether you owe anything.
- People confuse Fidya (about one person's meals a day) with Kaffarah (fasting 60 days, or feeding 60 people) — a 60× difference — and many pay Fidya for fasts they should simply make up.
- Much Zakat is given outside any platform, so no tool can tell you "you're done".

## What it does

0. **What applies to me?** — 4 quick questions on Start; steps that don't apply are hidden.
1. **60-second estimate** — three questions, an instant rough number.
2. **Zakat** — cash, gold (karat + grams, no jeweller needed), silver, shares, retirement, crypto, debts. Gold vs silver nisab shown side by side in today's prices. Where scholars differ, you see the options and choose; "Not sure" uses the cautious option.
3. **Zakat al-Fitr** — tap + for each person, with a countdown to the expected Eid date (editable).
4. **Missed fasts** — tell it *why* you missed each fast; it says whether to make it up, pay Fidya, or do Kaffarah, by school of thought. Counters track make-up fasts and Kaffarah fasting days.
5. **Ledger** — log payments made anywhere. Zakat logged to non-eligible recipients is moved to sadaqah. Progress bar per obligation.
6. **Pay the rest** — Zakat and Zakat al-Fitr go only to Zakat-verified LaunchGood campaigns; Fidya and Kaffarah to feeding campaigns. Each campaign shows its own currency.
7. **Giving Plan** — type what you care about ("orphans and food, mostly Sudan and Gaza") or tap chips. Settled splits what's left across 1–5 live LaunchGood campaigns with a plain reason for each (cause, place, close to goal, emergency), lets you adjust with sliders or swap a campaign, and can spread it over the last nights of Ramadan (odd nights ×2). "Mark as given" logs it in the ledger.
8. **Settled ✓** — share that you're done, with no amounts.

Private by default: everything stays in the browser (localStorage). No account.

## Run it

```bash
node server.js        # no dependencies; Node 18+
npm test              # rules + API adapter tests (no network)
```

On Replit: import this folder (or the GitHub repo) and press **Run**.

## Connect the LaunchGood API

1. On LaunchGood: **Settings > Developer apps > Create app**. Tick **read public campaigns** only (scope `campaigns:read`). Don't tick "create campaigns": there is no sandbox.
2. Copy the **client ID** (starts with `lgc_`) and the **client secret** (shown once).
3. Add them as secrets on your host (Replit Secrets, or Render/Vercel environment variables), never in code or a web page:

| Secret | Value |
|---|---|
| `LG_CLIENT_ID` | `lgc_...` |
| `LG_CLIENT_SECRET` | the secret |
| `LG_API_BASE` | optional, default `https://api2.launchgood.com` |

4. Restart, then open `/api/health`. It should say `"launchgoodApi": "configured"`. Then open `/api/campaigns?type=zakat` and check `"source": "launchgood"`.

How it works: the server swaps the ID and secret for a 15-minute token, gets a new one before it expires, and keeps results for 10 minutes (the limit is 1,000 requests an hour). Zakat and Zakat al-Fitr only ever show `zakatVerified` campaigns; Fidya and Kaffarah show `food-water` campaigns. If the API is unreachable or busy, the app falls back to clearly labelled sample campaigns.

## How we calculate

- **Zakat:** 2.5% of net zakatable wealth (after debts due now) held for a lunar year, if at or above the nisab — 85 g gold or 612.36 g silver (the values in LaunchGood's Zakat guide).
- **Worn jewellery:** counted by Hanafi scholars; not by Shafi'i, Maliki and Hanbali scholars if worn regularly within custom.
- **Retirement:** choose between the amount withdrawable today (balance minus penalty and tax), the full balance, or paying once accessible.
- **Long-term shares:** 30% of market value as a proxy for the companies' zakatable assets, or full value (cautious).
- **Zakat al-Fitr:** a fixed amount per person, before the Eid prayer (set to your masjid's amount).
- **Fidya:** one person's meals per day, only for fasts you can't make up. Delayed make-ups add Fidya in the Shafi'i, Maliki and Hanbali schools.
- **Kaffarah:** fast 60 consecutive days; feed 60 people only if unable. For deliberate eating or drinking, Hanafi and Maliki scholars require it; Shafi'i and Hanbali only for intercourse.

Settled is a helper, not a fatwa. Complex cases should be checked with a scholar.

## Files

```
server.js            tiny Node server + /api/campaigns proxy
lg-adapter.js        LaunchGood API adapter (sample fallback)
public/index.html    the app
public/app.js        UI logic
public/rules.js      calculation engine (pure functions)
public/planner.js    Giving Plan engine (pure functions)
public/styles.css    styles
public/sample-campaigns.json
test/rules.test.js   engine tests
test/adapter.test.js API adapter tests (fake API)
test/planner.test.js Giving Plan tests
```

## Made during the event

Started from a blank project during BuildGood week (7–13 Dec 2026). No pre-existing code.
