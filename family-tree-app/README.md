# Family Tree (Slice 1)

Private mobile-web foundation. **You add every person** — nothing is invented.

## Slice 1 features

- Phone OTP sign-in (Supabase) with Pakistan (+92) default
- Create empty tree on first sign-in
- Add / edit / delete person (name, gender, living/deceased)
- People list + profile
- Export JSON backup

## Local mode (this VM / before secrets)

If `SUPABASE_URL` and `SUPABASE_ANON_KEY` are unset, the app runs in **local mode** (browser `localStorage`). Use any phone number and any OTP code.

## Supabase setup

1. Create a Supabase project.
2. Authentication → Providers → enable **Phone** (configure SMS provider).
3. Run `supabase/migrations/001_slice1_foundation.sql` in the SQL editor.
4. Add secrets for the published app:
   - `SUPABASE_URL` — Project URL from Supabase Settings → API
   - `SUPABASE_ANON_KEY` — `anon` `public` key from the same page  
   (Cursor Apps → App Secrets, or the secure form in chat)

## Scripts

```bash
cd family-tree-app
npm run dev
npm run build
```

## Out of scope (later slices)

Relationships, WhatsApp invites, approvals, tree linking, chart design.
