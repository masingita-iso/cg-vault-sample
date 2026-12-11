# The Vault: setup

The app runs in two modes:

- **Demo mode** (no keys set): everything stays in the browser you use. Good for trying the app.
- **Live mode**: Supabase (logins + database) and Cloudflare R2 (song files). All 5 members share one Vault.

Both services have free tiers that cover about 100 M4A songs (R2: 10 GB free).

## Try it now (demo mode)

```powershell
cd C:\Users\masin\Documents\Claude\vault
npm install
npm run dev
```

Open http://localhost:5173 and pick a member.

## Go live

### 1. Supabase (logins and database)

1. Create a free project at supabase.com.
2. **SQL Editor > New query**: paste all of `supabase/schema.sql` and run it.
3. **Authentication > Sign In / Providers > Email**: turn **off** "Allow new users to sign up". Only invited members get in.
4. **Authentication > URL Configuration**: set **Site URL** to the app's address (step 4), e.g. `https://cg-vault.pages.dev`.
5. **Project Settings > API**: copy the **Project URL** and the **anon public** key.

### 2. Cloudflare R2 (song files)

1. Cloudflare dashboard > **R2** > create a bucket named `cg-vault`. Leave it private.
2. **R2 > Manage API tokens** > create a token with **Object Read & Write** on `cg-vault`. Copy the Access Key ID, Secret Access Key and your Account ID.
3. Bucket > **Settings > CORS policy**, paste (with your real app address):

```json
[
  {
    "AllowedOrigins": ["https://cg-vault.pages.dev", "http://localhost:5173"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

### 3. Deploy the file signer (Supabase Edge Function)

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase secrets set R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... R2_BUCKET=cg-vault
npx supabase functions deploy vault-files
```

`YOUR_PROJECT_REF` is the code in your Project URL (`https://YOUR_PROJECT_REF.supabase.co`).

### 4. Put the app online

1. Create `.env.local` in this folder (copy `.env.example`) with the Project URL and anon key.
2. `npm run build` makes the `dist` folder.
3. Upload `dist` to Cloudflare Pages or Netlify (both free). Set the same two `VITE_` variables in their dashboard if you build there.

### 5. Invite the 5 members

Make `members.csv` (keep it out of any shared folder):

```csv
email,artist
masi@example.com,MASi
prxme@example.com,Prxme!
tony@example.com,Tony
fkh@example.com,FKH
xaba@example.com,Xaba
```

In a terminal, with the **service_role** key from Project Settings > API (it bypasses all security, so never put it in `.env.local`, the app or a chat):

```powershell
$env:SUPABASE_SERVICE_ROLE_KEY = "paste-here"
python scripts/vault_import.py invite members.csv
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY
```

Each member gets an email, opens the link, and picks a password. MASi is the admin.

### 6. Bulk import existing songs

```powershell
python scripts/vault_import.py scan "D:\path\to\songs"
```

This writes `manifest.csv`. Open it in Excel and check each row:

| column | what to put |
|---|---|
| title | song name |
| artists | e.g. `Tony, FKH` or `ChainGang, Xaba` |
| status | released, unreleased, demo, snippet or beat |
| version | e.g. Remix, Rough mix (blank for the original) |
| project | album, EP or mixtape (sub-folder names are filled in) |
| version_of | title of the original song, when this row is another version |
| bandlab_url | optional BandLab link |

Then upload (signs in as you, asks for your password):

```powershell
python scripts/vault_import.py upload manifest.csv
```

Titles, artists and cover art embedded in M4A files are picked up automatically. If it stops halfway, run it again: finished rows are skipped.

## Who can do what

| | Any member | Uploader | MASi (admin) |
|---|---|---|---|
| See and play every song | yes | | |
| Upload songs | yes | | |
| Edit or delete a song | | yes | yes |
| Add or change a BandLab link | yes | | |
| Private playlist | only its owner | | not visible |
| Shared playlist: play, add songs | yes | | |
| Shared playlist: rename, delete, remove others' songs | creator | | yes |

These rules are enforced by the database (`supabase/schema.sql`), not only the app.

## Checks

```powershell
npm test          # tag and permission rules
npm run test:db   # database security rules, in a throwaway in-memory Postgres
npm run build
```
