# GARDIN Cosmetics

GARDIN’s three-product body care storefront runs on Next.js. The bag keeps product selections on the customer’s device. Each checkout link opens the matching listing or a merchant-generated Shopier product selection. Customers add their quantities on Shopier, where stock, shipping and payment are handled.

Update `src/lib/catalog.ts` when Shopier listing prices or IDs change. Multi-product links are generated under Products for Sale, Bulk Operations, Share Products.

## Local development

Use an up-to-date supported Node.js 22 or 24 LTS patch.

```bash
npm ci
npm run dev -- --port 3010
```

Open http://localhost:3010. The main page is in `src/app/page.tsx`, styling in
`src/app/globals.css`, and media in `public/`.

## Verification

```bash
npm run lint
npm test
npm run build
npm run typecheck
npm run verify:production
npm run audit:production
```

Build before running the standalone type check so Next.js can regenerate its
route types. Do not run build/type generation and the type check concurrently.
The production verification script starts/stops its own loopback-only server on
an available port and never sends a real signup to Formspree.

## Deployment and security

Set `SITE_URL` to the canonical HTTPS origin if using a custom domain. Copy
`.env.example` to an ignored local env file for configuration; do not commit keys.
Vercel provides its deployment hostname automatically.

See [SECURITY.md](SECURITY.md) for controls, residual risks, hosting-level
configuration, and the payment-launch checklist. In-process rate limits are
best-effort only; persistent WAF/rate limits and privacy/legal review remain
required. No payment-provider approval or regulatory compliance is implied.

Tailwind 4 uses the matching `@tailwindcss/postcss` plugin and the CSS-first
`@import "tailwindcss"` entry. Source detection is restricted to `src/`. There is
no legacy Tailwind JavaScript config or separate Autoprefixer step. Upgrade
`tailwindcss` and `@tailwindcss/postcss` together and run the verification commands
above before merging a dependency update. Dependabot groups the Tailwind packages
into one update proposal. Tailwind 4 requires Safari 16.4+,
Chrome 111+, or Firefox 128+.

The existing Google Fonts stylesheet is linked in the root document head rather
than imported through the CSS bundler, keeping the brand typefaces available.

The development-tool override patches minimatch's glob amplification issue;
review/remove it when upstream dependencies incorporate the fixed version.
