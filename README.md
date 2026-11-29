This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Public website analytics

The existing Solomon Solutions GA4 stream is public marketing only. Only the home and website privacy pages send a normalized page view. It does not send contact form data, raw URLs or referrers, an account identifier, or advertising signals. Keep enhanced measurement, cross-domain measurement, Google Signals, user-provided data collection and ads integrations off when verifying the stream.

Production is Cloudflare-proxied, so the Next.js policy endpoint deliberately ignores Vercel and forwarded country headers. The local Worker in `edge/website-analytics-policy/` supplies an optional same-origin policy for the exact canonical endpoint using Cloudflare's request metadata. It is not deployed by this repository. Before enabling regional defaults, verify stream settings, confirm the exact Cloudflare route does not conflict with another Worker, and check the trusted country in production. Only after approval set the Worker’s `WEBSITE_ANALYTICS_ENABLED=1` and `WEBSITE_ANALYTICS_US_OPT_OUT=1` for that route. The checked-in Worker flags are both off.

Outside the U.S., if the country is unknown, or if the regional flag is off, an explicit opt-in is required when the overall integration is enabled. A failed policy request, private browsing storage failure, and browser privacy signals must not start default collection. Previews never send analytics. The existing `NEXT_PUBLIC_GA_ENABLED=false` build switch disables this integration.
On a production smoke test, check the policy under a U.S. browser, a non-U.S./unknown country, and a browser with GPC. Confirm that the footer link opens the privacy controls, opting out prevents future tag loads across reloads, and completing/contacting through the public form adds no GA events or inputs. The www alias currently serves the same site independently and remains explicit opt-in only; confirm that an old choice on www is neither cleared nor applied to the apex. Browser choices and analytics cookies are host-specific. Do not direct www traffic to an apex default-on rollout until a migration plan covers pre-existing www choices. Revert the Worker regional flag to return to explicit opt-in if the regional check cannot be verified.
