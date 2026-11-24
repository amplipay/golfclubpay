# Developer Handoff

## Source conversion

The supplied static Golf ERP landing page has been converted into a Next.js App Router project.

## Login

The two landing-page Log In controls point to:

https://golfclubpay.com/signin

The previous browser-only login modal was removed.

## Backend status

No backend was present in the supplied landing page. The enquiry form remains browser-only and should be connected to the production CRM/API before launch.

## Main files

- `app/page.tsx` — home route
- `app/SiteBehavior.tsx` — browser interactions
- `app/globals.css` — design system
- `content/home.html` — landing page markup
- `app/terms/page.tsx`
- `app/privacy/page.tsx`
- `app/cookies/page.tsx`
- `next.config.ts` — Next configuration and standalone tracing for content files
- `README.md` — installation/deployment guide
