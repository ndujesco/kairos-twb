# Design

This site uses the original Kairos design: the Twitter-style layout, green on white (and on black in dark mode), emoji covers on gradient cards, Geist type. Keep it.

A full redesign (ochre/green/indigo palette, Elms Sans and Literata, budget strips instead of covers) was built on 11 December and then set aside at the user's request. It is kept on the git branch `new-design-archive` if anything from it is wanted later.

## What changed on top of the original, and why

Only changes that are objectively better, not matters of taste:

- **"Do not send money to a personal account."** Shown to givers under the Donate button on every cause page (not to the organizer) and on the bank-transfer step, next to the escrow account details. `src/components/NoPersonalAccounts.tsx`.
- **Claims match what is built.**
  - The NGO chip says "NGO", not "NGO · CAC verified". CAC verification is not built.
  - The document list no longer shows "reuse check clean, dates consistent". Those were stored defaults, never computed.
  - Updates no longer say "location & time verified".
  - "Organizer identity verified" shows only when the stored flag is true, and the share image follows the same rule.
  - The vendor payment steps no longer claim a CAC account-name check.
- **Simulated steps are labelled.** The checkout, the Remita receipt and the identity step say they are simulated. Turn the labels off with `NEXT_PUBLIC_SHOW_SIMULATED=0`. `src/lib/simulated.ts`.
- **Bugs fixed.**
  - Explore search no longer breaks on characters like `(` or `*`.
  - The donate box read "and youcan follow" (missing space).
  - The payment-alerts pill had no way to dismiss it; it now has a ✕ that is remembered.
  - The close button in the donate box has an accessible label.

## Checking a screen

```sh
node scripts/shoot.mjs --as ugo --routes /,/wallet --sizes 1280x900,390x844 --themes light,dark
```

Screenshots land in `.shots/` (ignored by git). Every seeded account's password is `password`.
