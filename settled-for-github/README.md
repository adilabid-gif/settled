# Ada

_Ada: fulfilling what is due, on time._

**Know what you owe this Ramadan. Pay it. Be done.**

Ada works out a person's four Ramadan obligations in plain words — Zakat, Zakat al-Fitr, Fidya and Kaffarah — keeps one ledger of what they've given anywhere (family abroad, the masjid box, LaunchGood), and sends each remaining amount to the right kind of LaunchGood campaign.

Built for **BuildGood**, the Ramadan buildathon (Social Good track).

## The problem

- About 1 in 4 Muslims aren't confident they calculate Zakat correctly.
- The hard cases — worn gold jewellery, 401(k)s, long-term shares — have more than one scholarly answer, and most calculators hide that.
- Gold prices nearly doubled, so the gold and silver nisab are now far apart. Which one you use can decide whether you owe anything.
- People confuse Fidya (about one person's meals a day) with Kaffarah (fasting 60 days, or feeding 60 people) — a 60× difference — and many pay Fidya for fasts they should simply make up.
- Much Zakat is given outside any platform, so no tool can tell you "you're done".

## What it does

**Three screens** (Dec 2026): **Tell Ada** (speak, type, or four quick answers) → **Your plan** (what you owe, campaigns Ada picked, and your nights, all on one screen; tap any part to change it) → **Give** (tonight's list). The detailed screens below are still there, opened from Your plan.


A welcome screen, then one guided flow in six steps. Or **just tell Ada**: speak (or type) something like “2 lakh in the bank, 3 tolas of 22 karat gold, we’re 6, I missed 4 fasts when I was sick”. A built-in reader (`public/listen.js`, no AI, no key) picks out the facts and shows “Here’s what I heard”; the tested rules engine works out what's owed, and one tap fills the giving cart. Small ⓘ tips explain the tricky words (nisab, hawl, Fidya, Kaffarah, Zakat-eligible) right where they come up.

1. **Start**: savings? missed fasts? how many people? Plus currency (USD, GBP, EUR, PKR) and school of thought. Steps that don't apply are hidden.
2. **What I owe**: Zakat (cash, gold by karat and grams, silver, shares, retirement, crypto, debts; gold vs silver nisab side by side), Zakat al-Fitr per person with a countdown to Eid, and missed fasts with a verdict per reason (make up, Fidya or Kaffarah) and the amount.
3. **Already given**: log what you gave anywhere. Zakat to someone who can't receive Zakat is counted as Sadaqah.
4. **Giving cart**: **Suggest campaigns** fills the cart with live LaunchGood campaigns and says what each gift counts as; change the type or amount, remove, or browse and add your own. Zakat and Fitr only go to Zakat-verified campaigns; Fidya and Kaffarah to food and water campaigns.
5. **When to give**: every night (21 to 29), odd nights only, or all at once, with a slider from even to more on odd nights to most on the 27th. Each night has just one or two gifts. **Add reminders to my calendar** adds a reminder at Maghrib each giving night ("Night 23 tonight: 2 gifts"), timed for your city or location, plus a Zakat al-Fitr check two days before Eid. Zakat al-Fitr goes on the first night and is marked "Due before Eid"; if it's still unpaid late, Ada warns you.
6. **Done**: a status card (left to give, next night, one button) and the **Ada card**: a tick per obligation. When every tick is green, it says “All settled”.

**Tonight**: during the last 10 nights Ada opens straight to tonight's list: Give (opens LaunchGood), Copy amount, Done. Missed nights can be given now or spread over the nights left. If a campaign in the plan ends or is fully funded, Ada swaps in a similar one (same rules) and tells you.

**Family Fitr**: on Done, list who pays for how many and share one link. Family members open it with no account and see their share.

**Five languages**: English, العربية, اردو, Français and Türkçe, picked from the top bar (Ada starts in the phone's language). Arabic and Urdu switch the whole layout to right-to-left. Religious terms use common local forms (for example زکوٰۃ, صدقۂ فطر, فدیہ, کفارہ in Urdu; Zekât, Fitre, Fidye, Kefaret in Turkish). The Qur'an is shown in Arabic with its reference; the English rendering (Pickthall) appears only in English. Translations are first drafts to be checked by native speakers, and the “just tell Ada” reader understands English only for now.

**Hide amounts**: one tap in the top bar hides every figure, for using Ada around others.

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

Ada is a helper, not a fatwa. Complex cases should be checked with a scholar.

## Files

```
server.js            tiny Node server + /api/campaigns proxy
lg-adapter.js        LaunchGood API adapter
public/index.html    the app
public/app.js        UI logic
public/rules.js      calculation engine (pure functions)
public/planner.js    campaign suggestions and night schedule (pure functions)
public/styles.css    styles (follows DESIGN.md)
public/i18n.js       languages: Arabic, Urdu, French, Turkish, and right-to-left layout
public/listen.js     the built-in reader for “just tell Ada”
DESIGN.md            colours, type, components and voice
public/sample-campaigns.json
test/rules.test.js   engine tests
test/adapter.test.js API adapter tests (fake API)
test/planner.test.js Giving Plan tests
```

## Made during the event

Started from a blank project during BuildGood week (7–13 Dec 2026). No pre-existing code.
