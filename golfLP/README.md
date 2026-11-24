# Golf ERP / Golf CRM Landing Site — Next.js

This package is a developer-ready Next.js conversion of the supplied `golf-erp-site` landing page.

## Stack

- Next.js 15 App Router
- React 19
- TypeScript
- Node.js 22.4.1+ (Node 22 LTS recommended)
- Plain CSS using the supplied design system
- No database or backend dependency
- No UI component library required

> If your server documentation says “Node.js 22.41+”, verify the exact Node version string. Node versions are normally written like `22.4.1`. This project uses the engine requirement `>=22.4.1`.

## Important login change

All Golf ERP **Log In** controls on the landing page now point directly to:

`https://golfclubpay.com/signin`

The previous demo login modal was removed. Developers do not need to wire a fake login form into this landing page.

If the login URL ever changes, update the two login anchors in:

`content/home.html`

Search for:

`https://golfclubpay.com/signin`

## Project structure

```text
golf-erp-nextjs/
├── app/
│   ├── cookies/
│   │   └── page.tsx
│   ├── privacy/
│   │   └── page.tsx
│   ├── terms/
│   │   └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   ├── page.tsx
│   ├── robots.ts
│   ├── sitemap.ts
│   └── SiteBehavior.tsx
├── content/
│   ├── home.html
│   ├── cookies.html
│   ├── privacy.html
│   └── terms.html
├── public/
│   ├── favicon.svg
│   └── images/
│       └── logo/
│           └── edata-logo-blue.png
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Included functionality

The supplied website behavior has been carried into the Next.js project:

- Sticky header
- Responsive desktop/mobile navigation
- Mobile navigation drawer
- Scroll progress indicator
- Hero cursor spotlight
- Hero image parallax
- Product/dashboard card tilt interaction
- Scroll reveal animations
- Animated statistics counters
- Sticky-header shadow on scroll
- Cookie consent banner using `localStorage`
- Enquiry/demo form client-side validation and success state
- Dynamic copyright year
- Responsive layout
- SEO metadata
- Open Graph/Twitter metadata
- `robots.txt` through Next.js metadata API
- `sitemap.xml` through Next.js metadata API
- Privacy, Terms and Cookie Policy routes

## Run locally

### 1. Install Node.js

Use Node.js 22 LTS or newer.

Verify:

```bash
node -v
npm -v
```

### 2. Install dependencies

From the project root:

```bash
npm install
```

### 3. Configure environment

Copy:

```bash
cp .env.example .env.local
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Set the production/public URL:

```env
NEXT_PUBLIC_SITE_URL=https://your-real-golf-site.com
```

If you do not set it, the project falls back to:

`https://golf.edatafinancialgroup.com`

### 4. Start development

```bash
npm run dev
```

Open:

`http://localhost:3000`

### 5. Production build

```bash
npm run build
npm start
```

## Deployment

### Standard Node.js server

Recommended production flow:

```bash
npm ci
npm run build
npm start
```

The Next.js server normally listens on port 3000.

To use another port:

```bash
PORT=4000 npm start
```

For CWP/Apache/Nginx, proxy the public domain to the Next.js process, for example:

```text
Public HTTPS domain
        |
        v
Apache/Nginx reverse proxy
        |
        v
Next.js Node process :3000
```

Do not expose the Node process directly if the hosting environment already provides Apache/Nginx reverse proxy and SSL termination.

## Important production note about the enquiry form

The supplied source site had a **client-side-only enquiry form**. It validates the fields in the browser and then displays a success state, but it does not send the enquiry anywhere.

Before production launch, developers should connect the form to one of:

- Your CRM API
- A Next.js Route Handler
- SendGrid
- Amazon SES
- HubSpot
- Another approved lead-management endpoint

Do not put SMTP passwords, API secrets, or private credentials in browser-side code.

## Login integration

The landing page does not authenticate users.

The landing page sends users to:

`https://golfclubpay.com/signin`

The actual authentication/session system should remain owned by the Golf Club Pay application.

If the landing page and login application eventually need SSO, the developers can replace the simple external link with the agreed SSO/OAuth flow.

## Content updates

Most of the supplied landing-page markup is intentionally retained in:

`content/home.html`

This makes it easy for the design/content team to edit headings, feature descriptions, sections, contact information and CTA text without having to rebuild a large React component tree.

The global design system is in:

`app/globals.css`

Interactive browser behavior is in:

`app/SiteBehavior.tsx`

## Images

The supplied eData logo has been moved to:

`public/images/logo/edata-logo-blue.png`

The supplied design also uses externally hosted Unsplash golf photography. If production licensing, performance, or CDN policy requires it, replace those external image URLs with licensed local assets under:

`public/images/golf/`

The dashboard image directory is reserved for real licensed product screenshots:

`public/images/dashboard/`

## SEO

The project includes:

- Title
- Description
- Keywords
- Canonical URL
- Open Graph
- Twitter card metadata
- Robots metadata
- Generated sitemap
- Generated robots file

Update `NEXT_PUBLIC_SITE_URL` before production deployment so canonical URLs and sitemap URLs use the real production domain.

## Developer checklist

```text
[ ] Confirm exact Node.js version requirement with infrastructure team
[ ] npm ci
[ ] npm run typecheck
[ ] npm run build
[ ] Test mobile navigation
[ ] Test all CTA links
[ ] Test Login links
[ ] Confirm https://golfclubpay.com/signin opens correctly
[ ] Connect enquiry form to the production CRM/API
[ ] Replace temporary Unsplash photography if required
[ ] Confirm production domain in NEXT_PUBLIC_SITE_URL
[ ] Configure SSL
[ ] Configure Apache/Nginx reverse proxy if using CWP
[ ] Configure process manager (PM2/systemd/etc.)
[ ] Test robots.txt
[ ] Test sitemap.xml
[ ] Test Terms / Privacy / Cookies pages
[ ] Run final SEO and accessibility checks
```

## Notes for developers

This is a **frontend/marketing site conversion**, not the Golf ERP application itself.

The landing page does not include:

- User authentication backend
- Database
- Golf club/member database
- Tee-time API
- Payment processing
- Billing backend
- CRM API
- Email delivery service
- Admin dashboard backend

Those capabilities belong to the Golf ERP product/API and can be integrated later through Next.js server actions, route handlers, REST APIs, GraphQL, or the existing Golf Club Pay backend.

## License / source notes

The original uploaded package was used as the visual/content source for this conversion. Review the licensing of any third-party photography before production use.
