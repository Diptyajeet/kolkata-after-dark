# For the owner

Things only you can do, in order. Nothing here is needed to run the project on your laptop.

## 1. On your laptop

- [ ] Install pnpm once: `npm install -g pnpm`
- [ ] Run `pnpm install`, then `pnpm dev`, and walk through the city
- [ ] Open it on your own phone. No real phone has been tested. Use the live address
- [ ] Turn on the sound and listen. It was made in code and nobody has judged it by ear

## 2. Content

- [ ] Read every Bengali text: `apps/web/src/lib/i18n.ts` and `apps/web/src/server/samples-data.ts`. Ask a second fluent reader too
- [ ] Decide if the 40 sample memories stay. They are labelled as fiction
- [ ] Add a contact address and, if you need one, a privacy page. The About page covers only the basics
- [ ] Choose a licence for the code. Until you add one, others have no right to reuse it

## 3. Open the city for new memories

The site is live at https://kolkata-after-dark.vercel.app, but only for reading. Already set up:

| Part | Where |
|---|---|
| Website | Vercel project `kolkata-after-dark`. Every push to `main` deploys it. The server runs in Singapore, set on the project |
| Database | Neon `kolkata-db`, free plan, Singapore, with the tables and 40 samples |
| Live service | Cloudflare Worker `kolkata-after-dark-edge`, without file storage |
| Secrets | Made at random and stored only on Vercel and Cloudflare |

**File storage, for photos and sounds**

- [ ] In the Cloudflare dashboard, open R2 and turn it on. It may ask for a payment card even when use is free
- [ ] In `apps/edge`, run these one at a time

```powershell
pnpm exec wrangler r2 bucket create kolkata-after-dark-files
```

```powershell
pnpm exec wrangler deploy
```

**Sign-in with GitHub.** This is the quickest way, because it needs no domain.

- [ ] On GitHub, open Settings, Developer settings, OAuth Apps and make a new app
  - Homepage: `https://kolkata-after-dark.vercel.app`
  - Callback: `https://kolkata-after-dark.vercel.app/api/auth/callback/github`
- [ ] In the project folder, run these one at a time. Each asks for the value. `ADMIN_EMAILS` is the email address on your GitHub account, and it opens `/admin`

```powershell
npx vercel env add GITHUB_CLIENT_ID production
```

```powershell
npx vercel env add GITHUB_CLIENT_SECRET production
```

```powershell
npx vercel env add ADMIN_EMAILS production
```

```powershell
npx vercel --prod
```

**Optional**

- [ ] Sign-in by email: a Resend account with your own domain, then `EMAIL_API_KEY` and `EMAIL_FROM`. The email form appears by itself
- [ ] Google sign-in: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The callback ends in `/api/auth/callback/google`
- [ ] Search by meaning: `EMBEDDING_URL`, `EMBEDDING_API_KEY`, `EMBEDDING_MODEL`. The model must understand Bengali and return 1024 numbers
- [ ] Error reports: `ERROR_WEBHOOK_URL`

## 4. Checks after that

- [ ] Sign in, leave a memory with a photo, and approve it in `/admin`
- [ ] Keep a second browser open and see the lantern arrive
- [ ] Hide the memory and check that it disappears
- [ ] Share a memory in a chat and look at the picture, in both languages
- [ ] Open the site on a mid-range Android phone. The target is 30 frames a second
- [ ] Check the free limits again: see the table in `DECISIONS.md`
- [ ] Turn on database backups in Neon

## 5. On GitHub

- [ ] Turn on private vulnerability reporting under Settings, Security
- [ ] Add `docs/demo.gif` or a still as the social preview picture
