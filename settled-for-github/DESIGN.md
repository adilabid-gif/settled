# Ada design system

Ada is built for a LaunchGood buildathon, so it looks and sounds like LaunchGood's product: white pages, black type, one confident green, pill buttons, soft white cards. These values were read from launchgood.com's live styles on 10 Dec 2026. Ada never uses LaunchGood's logo; it has its own check-mark mark.

**Rule for every change:** use only the tokens below. No new colours, fonts, radii or shadows. If something seems to need one, it doesn't.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--green` | `#4AA567` | Primary buttons, progress fill, "Zakat-verified", active step, links |
| `--green-dark` | `#3B8A54` | Hover and pressed state of green |
| `--green-soft` | `#EDF7F0` | Selected chip and option backgrounds, success panels |
| `--ink` | `#000000` | Headings, amounts, body text |
| `--ink-2` | `#171717` | Secondary buttons' text, strong labels |
| `--muted` | `#525252` | Helper text, captions, metadata (donors, "of $X") |
| `--line` | `#E5E7EB` | Borders, dividers, input outlines |
| `--track` | `#E5E5E5` | Progress bar track |
| `--bg` | `#FFFFFF` | Page and cards |
| `--bg-soft` | `#FAFAFA` | Page sections behind cards, sticky bar |
| `--red` | `#EF4444` | Errors only |

**Type:** Plus Jakarta Sans (Google Fonts), weights 400, 500, 600, 700. One family for everything.

| Role | Size / line height | Weight |
|---|---|---|
| Page title | 30px / 36px (26px on phones) | 700 |
| Card title | 20px / 28px | 700 |
| Big amount | 24px / 32px | 600 |
| Body | 16px / 24px | 400 |
| Small, meta | 14px / 20px | 400 |
| Pill label | 12px / 16px | 600 |

**Shape and depth**
- Cards: white, radius 16px, shadow `0 1px 2px rgba(0,0,0,.05), 0 4px 16px rgba(0,0,0,.06)`, no border, padding 20–24px.
- Buttons: pill, radius 9999px.
  - Primary: green fill, white text, 16px/500, padding 14px 24px.
  - Big call to action: 18px/600, padding 16px 32px.
  - Secondary: white, 1px `#A3A3A3` outline, `--ink-2` text.
  - Small chip button: 12px/600, padding 4px 16px.
- Inputs: radius 12px, 1px `--line`, 16px text, 48px tall; focus ring green.
- Progress bars: 4px tall, radius 8px, `--track` behind `--green`.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48px.
- Content width: 720px, one column; the sticky bottom bar spans the screen.

## Components
- **Step bar:** six numbered steps; done steps show a green check, the current step is green, later steps are grey.
- **Campaign card:** organiser line (small, muted), title (600), progress bar, "$X raised of $Y" (amount 600, rest muted), "Zakat-verified" in green 14px when true, actions as pills.
- **Bottom bar:** Back (secondary), the live figure ("Left to give $X"), Continue (primary).
- **Toast:** black pill, white text, bottom centre.

## Voice
LaunchGood writes short, warm and direct: "Give now", "Donate", "Give with confidence", "Discover more".
- Sentence case everywhere. Buttons are verbs: Continue, Add, Suggest campaigns, Give, Mark as given.
- Say "you". One idea per sentence. No jargon: "the amount you must own before Zakat is due", not just "nisab".
- Never show build or developer language: no "sample data", "API", "configure", "AI", tool or model names, or notes to the builder. If something fails, say what the person can do: "Campaigns couldn't load. Try again."
- Faith terms stay as people use them (Zakat, Zakat al-Fitr, Fidya, Kaffarah, Laylat al-Qadr) with a plain-words line the first time.

## Look and feel (added 11 Dec)

- **Background pattern**: a faint 8-point star tile (`--pattern`, green at 9% opacity) behind the page. Cards stay plain white so content reads cleanly.
- **Scenes**: two inline SVG illustrations, no images to load.
  - Day scene (welcome): soft green sky, green crescent, stars, a simple skyline of domes and minarets.
  - Night scene (Tonight's list): `--night #0F2E21` to `--night-2 #1D4B35`, moon `--moon #F3E7C4`. White text on top.
- Use the scenes only at the top of the welcome card and the Tonight card. Don't add them elsewhere.
- Status card: green 1px border, pattern fading in from the right. Ada card (when all settled): 2px green border, green wash at the top.
- No photos of people, no LaunchGood logo, no clip-art icons.

## Name

The app is called **Ada** (أداء, fulfilling what is due, on time; renamed from Settled on 11 Dec). Shown as **Ada · أداء**. The Arabic is set in Amiri, in `--green-dark`, a little smaller than the English.

## Light Ramadan theme (added 11 Dec)

- Warm accents next to the green: `--cream #FFFBF3`, `--gold #C9A24D`, `--gold-soft #F6EBD0`. Gold is for small details only (lanterns, moon, stars, verse frames). Buttons and progress stay green.
- Page background `#FBFAF5` (a warm off-white) with the star pattern.
- Hanging lanterns: three original SVG lanterns that sway slowly. They appear only on the home banner and the welcome art, and they stay still when the device asks for reduced motion.
- Verses sit in an arch-shaped frame (rounded top, gold diamond at the peak, cream fill).
- Original drawings only. Don't use stock or template assets.


## v2 layout (11 Dec 2026)
- Three steps only: Tell Ada → Your plan → Give. Detail screens (What I owe, Already given, Cart, When to give) open from Your plan and return with “← My plan / Done”.
- Full-width bands instead of a narrow column of cards: night-sky hero (stars, crescent, lanterns) on Tell Ada; cream band for the plan summary; white band with a swipeable campaign carousel; soft green band for nights.
- Motion: numbers count up, sections rise in on scroll, cards lift on hover, swap pops. All off with reduced motion.
- Name: plain “Ada” (no macron, no Arabic beside the logo). No share picture.
