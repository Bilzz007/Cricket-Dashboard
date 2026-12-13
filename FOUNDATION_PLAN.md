# Family Tree — Foundation Plan

Temporary product name: **Family Tree**  
Status: Planning locked for Slice 1. No invented family data. You enter all people.

---

## Product direction

| Decision | Choice |
|----------|--------|
| Data home | Private cloud + login |
| Backend | Supabase (Postgres + phone OTP) |
| Client | Mobile web first (WhatsApp-friendly) |
| Language | English only (v1) |
| Scope path | Your family first, then extend to others |
| Codebase | **Start fresh** foundation; old chart experiments = reference only |
| Chart look | Decide later from 2–3 sketches (before building chart UI) |

---

## Users & access

- **Many trees from day one.** Anyone can create their own tree.
- People can:
  - **Collaborate inside your tree** (shared tree; you own it), and
  - **Link their tree to yours** (same-person / branch links).
- Details of collaborate-vs-link will be refined in later brainstorming; both are in scope.
- **Invites:** WhatsApp link.
- **Join rule:** You approve each person + link expires in **7 days** (re-send anytime).
- **Sign-in:** Phone number + OTP. Default country **Pakistan (+92)**; user can change country.
- **Invitee powers (after you approve join):**
  - View tree
  - Suggest corrections
  - Propose new people
  - Propose relationships  
  → **Nothing goes live until you approve.**
- **Notifications:** In-app Approvals inbox + WhatsApp to you.

---

## Privacy (v1)

- Living people: visible to **all approved members** of that tree.
- Children under 18: **same visibility** as adults (v1).
- No public tree. Members only.

---

## Data you control

- **You add all real family data.** The app does not invent people or scrape the chart into the database.
- Required fields when adding a person: **full name + gender + living/deceased**.
- No profile photos in v1.
- Owner can **edit** and **delete** people in Slice 1.
- **Export/backup** anytime (JSON/file).

---

## First screen

After sign-in: **empty tree + “Add first person.”**

Relationships later via:

- Person profile → Add parent / child / spouse, and
- Separate “Add relationship” screen  

(Not in Slice 1.)

Chart tab: always available conceptually (even with 1 person), but **visual design chosen from sketches later** — not built in Slice 1 beyond a simple placeholder if needed.

---

## Build order

### Slice 1 — Foundation (build first)

1. Phone OTP sign-in (Supabase)
2. Create your empty tree
3. Add person (name, gender, living/deceased)
4. People list + open profile
5. Edit / delete person
6. Export backup

**Out of Slice 1:** relationships, WhatsApp invites, join approval, pending proposals, tree linking, chart polish, WhatsApp notify pipeline.

### Slice 2 — Links (next)

- Add relationship (profile + dedicated screen)
- Parent / child / spouse only (keep types small)
- Chart still minimal or placeholder

### Slice 3 — Sharing

- WhatsApp invite links (7-day expiry)
- Join request → owner approve/deny
- In-app approvals + WhatsApp notification
- Invitee view-only until proposals exist

### Slice 4 — Collaboration

- Propose person / relationship / correction
- Owner approve / reject queue
- Optional: roles refined

### Slice 5 — Multi-tree

- Create own tree
- Request link between trees / same person
- Owner approval on links

### Slice 6 — Chart

- Present 2–3 visual sketch options
- You pick
- Implement chart that only draws **approved** data

---

## Explicit non-goals (for now)

- Guessing / importing the handwritten chart into the DB
- Polishing layout on fake or incomplete data
- Native app store builds (mobile web first)
- Urdu UI
- Photos
- Public discovery / global search of living people

---

## Next step after this plan

When you say go: implement **Slice 1 only** on a fresh foundation (Supabase + mobile web), empty of family data until you add it.
