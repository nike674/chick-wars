# Chick Wars – Online Shop

Website for ordering Chick Wars card packs. Built with Next.js; Supabase, Stripe and Vercel are added in later phases.

## Run it on your computer

1. Install **Node.js** (the "LTS" version) from https://nodejs.org
2. Open a terminal in this folder (`chick-wars`).
3. Install the project's packages (only needed the first time):
   ```bash
   npm install
   ```
4. Start the site:
   ```bash
   npm run dev
   ```
5. Open http://localhost:3000 in your browser. Stop the site with `Ctrl + C` in the terminal.

## Where things are

| What | File |
| --- | --- |
| Logo (SVG, used on the site) | `src/components/Logo.tsx` |
| Logo as a standalone file | `public/logo.svg` |
| Colours (light + dark mode) | `src/app/globals.css` |
| All text in English and Bulgarian | `src/i18n/dictionaries.ts` |
| Sample packs (used only when Supabase isn't connected) | `src/lib/sample-data.ts` |
| Database setup script | `supabase/schema.sql` |
| Make an account the Owner | `supabase/make-owner.sql` |
| Login / sign-up page | `src/app/login/` |
| Home page | `src/app/page.tsx` |

## Secret keys

Secret keys go in a file called `.env.local` (copy `.env.example` and fill it in).
`.env.local` is listed in `.gitignore`, so it is **never** uploaded to GitHub.

## Build progress

- [x] Phase 1 – setup, logo, theme, layout, home page (sample data)
- [x] Phase 2 – Supabase: accounts, database, pack images, Owner account
- [x] Phase 3 – Shop, pack pages, cart, stock limits, pre-orders
- [x] Phase 4 – Checkout: pickup / Box Now, cash / card (Stripe test mode)
- [x] Phase 5 – Admin panel (run supabase/08-admin-panel.sql)
- [ ] Phase 6 – GitHub, Vercel, domain

## How stock works

- **Stock limit** = the total number of packs that can ever be sold for a collection (pre-orders included).
- **Pre-order limit** = how many of those can be ordered *before* the release date.
- Orders are created only by the database function `place_order`, which reads prices from the database
  and reserves stock in one safe step, so two people can never buy the same last pack.
- When the last pack is ordered, the pack switches to **Sold out** automatically.
- When an order is **Cancelled**, its packs go back into stock automatically.
