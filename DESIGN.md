# Kairos design system

What every screen follows. Tokens live in `src/app/globals.css`; this file says why, so new screens stay consistent.

## The idea

Kairos is a record of money: held, then paid to a named provider. The interface spends its colour, its type and its one animation on that, and stays quiet everywhere else.

## Colour

Colour means the state of money. Nothing is coloured for decoration.

| Token | Light | Dark | Means |
|---|---|---|---|
| `held` / `held-ink` / `held-wash` | `#b97509` / `#8a5503` / `#fbf2e1` | `#e6a23c` | Held in escrow (the sand in the hourglass) |
| `paid` / `paid-ink` / `paid-wash` | `#0b7a50` / `#08643f` / `#e3f2eb` | `#3fbf8a` | Paid to a provider |
| `indigo` / `indigo-wash` | `#2a3b8f` / `#eceef8` | `#a9b5ff` | Something you can press (adire indigo) |
| `alert` / `alert-wash` | `#b42318` / `#fdecea` | `#ff8a80` | Errors only |
| `ink`, `ink-2`, `muted` | `#141830`, `#474d6b`, `#676d8c` | | Text, from most to least important |
| `paper`, `wash`, `line`, `line-strong` | `#fff`, `#f3f4f8`, `#e2e4ed`, `#c8cbdb` | | Surfaces and rules |

- Light first. Dark mode is indigo night (`#0e1124`), not black, and follows the device unless the person chooses.
- Use `-ink` variants for text on paper (contrast); use the plain token for fills.
- Held money in a bar is hatched (`.held-hatch`) so it reads without colour.
- The unread dot, the bell badge and the tab underline are indigo, never ochre or green.

## Type

Two faces, one rule: **Elms Sans for what Kairos records, Literata for what people say.**

- Elms Sans (Gida Type Studio, Abuja): amounts, names, titles, labels, buttons. It is the default `font-sans`.
- Literata (`.voice`): stories, comments, updates, a bio, the organiser's answers in the interview.
- Money uses `.amount` (tabular, lining figures, slight negative tracking). Tables of figures use `.figures`.
- Both faces are loaded with the `latin`, `latin-ext` and `vietnamese` subsets. That is where ₦, ẹ, ọ and ṣ live; drop a subset and Nigerian names break.
- Share images use Elms Sans TTFs in `src/lib/og/`. Satori cannot position combining marks, so `ogText()` drops tone marks that have no precomposed form.
- Sentence case everywhere. No all-caps labels, no monospace labels, no letter-spaced eyebrows.

Scale in use: 12.5 (fine print), 13 (`text-meta`), 14 to 15 (body and controls), 16 to 17 (reading), 19 to 22 (headings), 27 (cause title), 38 to 44 (the one big number on a page).

## Shape

- Primary actions are pills (`rounded-full`). There is one primary action per view.
- Chips, filters and tags: 4 to 6px. Inputs and small panels: 8px. Cards, dialogs and receipts: 10 to 14px.
- Shadows only on things that float (dialogs, the alert prompt): `shadow-[var(--lift)]`.
- Lists are rows divided by rules, not stacks of identical cards.

## Signature pieces

- **Budget strip** (`components/BudgetStrip.tsx`). One segment per published budget line, sized by amount. Green is spent; hatched ochre is escrow poured into the unpaid lines in published order; the rest is still needed. It replaces cover images and progress bars.
- **Receipt slip** (`.receipt-edge`). A torn bottom edge, tabular figures and a dashed rule above the total. Used for alerts, the Remita receipt and the cause page receipts. It is the only place the product looks like paper.
- **Safety note** (`components/NoPersonalAccounts.tsx`). "Do not send money to a personal account." Shown to givers beside the Give button on every cause page and on the bank-transfer step. A shield and a hairline box, not a red banner: it is guidance, and red is kept for errors.
- **The hourglass** (`KairosMark`, `sand`). Held sand above, paid sand below. It doubles as the loading mark (`animate-breathe`).

## Motion

One moment that means something: `animate-settle`, money moving from held to paid. `animate-rise` is used only for things a person opened (a dialog, a new message, a confirmed step). Nothing fades in on scroll. `prefers-reduced-motion` turns all of it off.

## Words

- Plain verbs, sentence case. A button says what happens: "Give", "Pay", "Continue to bank transfer", "Turn on alerts".
- An action keeps its name through the flow: "Give" leads to "Gift received".
- "Giver" in the interface, "provider" for whoever is paid, "organiser" for the person raising.
- Errors say what happened and what to do, without apology.
- No middle-dot meta strings ("A · B · C"), no em dashes in copy, no slogans.
- Anything simulated says so (`SHOW_SIMULATED` in `src/lib/simulated.ts`).

## Checking a screen

```sh
node scripts/shoot.mjs --as ugo --routes /wallet --sizes 1280x900,390x844 --themes light,dark
node scripts/shoot.mjs --as guest --routes /login
node scripts/shoot.mjs --as amina_gives --routes /cause/help-mama-funmi-keep-her-flat \
  --tag give --eval '[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Give to this cause").click()'
```

Screenshots land in `.shots/` (ignored by git). Look at each in light and dark, on desktop and phone, before committing.
