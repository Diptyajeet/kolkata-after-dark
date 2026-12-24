# For the owner

Things only you can do, in order. Nothing here is needed to run the project on your laptop.

## 1. On your laptop

- [ ] Install pnpm once: `npm install -g pnpm`
- [ ] Run `pnpm install`, then `pnpm dev`, and walk through the city
- [ ] Open it on your own phone. No real phone has been tested. The local site only answers on this computer, so do this after step 3
- [ ] Turn on the sound and listen. It was made in code and nobody has judged it by ear

## 2. Content

- [ ] Read every Bengali text: `apps/web/src/lib/i18n.ts` and `apps/web/src/server/samples-data.ts`. Ask a second fluent reader too
- [ ] Decide if the 40 sample memories stay after launch. They are labelled as fiction
- [ ] Add a contact address and, if you need one, a privacy page. The About page covers only the basics
- [ ] Choose a licence for the code. Until you add one, others have no right to reuse it

## 3. Accounts and deployment

Make two different secrets first. Run this twice and keep both somewhere safe:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

**Database (Neon)**

- [ ] Create a Postgres project and copy the pooled connection address
- [ ] Create the tables, in the project folder:

```powershell
$env:DATABASE_URL = "your address"
pnpm db:migrate
pnpm samples:add
Remove-Item Env:DATABASE_URL
```

**Email (Resend)**

- [ ] Create an account, verify a domain and make an API key. Without this nobody can sign in by email

**Cloudflare**

- [ ] Create an account and turn on R2. Cloudflare may ask for a payment card even when use is free
- [ ] In `apps/edge`, run these one at a time. The secret must be the same `INTERNAL_SECRET` as on Vercel

```powershell
pnpm exec wrangler login
```

```powershell
pnpm exec wrangler r2 bucket create kolkata-after-dark-files
```

```powershell
pnpm exec wrangler deploy
```

```powershell
pnpm exec wrangler secret put INTERNAL_SECRET
```

- [ ] Note the Worker's address. It is your `EDGE_URL`

**Website (Vercel)**

- [ ] Import the GitHub repository and set the root directory to `apps/web`
- [ ] Add these settings, explained in `.env.example`: `SITE_URL`, `EDGE_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `INTERNAL_SECRET`, `ADMIN_EMAILS`, `EMAIL_API_KEY`, `EMAIL_FROM`. Never add `KAD_LOCAL`
- [ ] Deploy, then tell the Worker the website's address. Use this same command for every later Worker deployment, or it returns to localhost:

```powershell
pnpm exec wrangler deploy --var SITE_URL:https://your-site.example
```

**Optional**

- [ ] Google or GitHub sign-in. The return addresses are `/api/auth/callback/google` and `/api/auth/callback/github`
- [ ] Search by meaning: `EMBEDDING_URL`, `EMBEDDING_API_KEY`, `EMBEDDING_MODEL`. The model must understand Bengali and return 1024 numbers
- [ ] Error reports: `ERROR_WEBHOOK_URL`

## 4. Checks after deployment

This project has not been deployed yet, so check each of these:

- [ ] Sign in by email, leave a memory with a photo, and approve it in `/admin`
- [ ] Keep a second browser open and see the lantern arrive
- [ ] Hide the memory and check that it disappears
- [ ] Share a memory in a chat and look at the picture, in both languages
- [ ] Open the site on a mid-range Android phone. The target is 30 frames a second
- [ ] Check the free limits again: see the table in `DECISIONS.md`
- [ ] Turn on database backups in Neon
- [ ] Put the live address in `README.md`

## 5. On GitHub

- [ ] Turn on private vulnerability reporting under Settings, Security
- [ ] Add `docs/demo.gif` or a still as the social preview picture
