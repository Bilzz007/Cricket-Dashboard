# Global Genealogy Network Architecture

## 🎯 Vision

Transform from a private family tree application into a **global, collaborative genealogy social network** while maintaining privacy, data ownership, and accuracy.

---

## 🏗️ Core Architectural Principles

### 1. **Separation of Concerns**

```
User Accounts  ≠  Genealogy Profiles
   (login)         (family history)
```

**Why**: A person can have:
- One user account (for logging in)
- One genealogy profile (their place in history)
- Zero user accounts (deceased/unclaimed individuals)
- Both (living person who claimed their profile)

**Example**:
- John Smith (1950-2020) has a genealogy profile but NO user account (deceased)
- Sarah Smith (1980-) has BOTH a user account AND a claimed genealogy profile
- Guest user has an account but no genealogy profile (researcher)

### 2. **Global Individual Identity**

Every person in human history gets exactly ONE profile, identified by:
- UUID: `550e8400-e29b-41d4-a801-446655440000`
- Global ID: `IND-550e8400-e29b-41d4-a801-446655440000`

**Never duplicated, never reassigned, globally unique forever.**

### 3. **Family Trees as Views**

```
Global Graph (Truth)              Family Trees (Views)
     │                                 │
     ├─ Individual A ─────────────────┼─ Tree 1: Mirza Family
     ├─ Individual B ─────────────────┼─ Tree 1: Mirza Family
     │                                 ├─ Tree 2: Karachi Families  
     ├─ Individual C ─────────────────┼─ Tree 2: Karachi Families
     │                                 └─ Tree 3: Pakistan Genealogy
```

**Multiple trees can reference the same individuals without duplication.**

### 4. **Privacy by Default**

```
Default Visibility Rules:
├─ Deceased + Unclaimed     →  Public (after verification)
├─ Deceased + Claimed       →  Controlled by claimant
├─ Living + Unclaimed       →  PRIVATE (always)
└─ Living + Claimed         →  Controlled by claimant
```

**Living people are NEVER exposed without explicit consent.**

### 5. **Collaborative Truth**

Multiple users can contribute information about the same individual:
- Proposing relationships
- Adding sources
- Uploading photos
- Verifying facts

All changes are:
- Tracked in audit log
- Reversible
- Attributed to contributor
- Subject to verification

---

## 📊 Database Architecture

### Entity Relationship Overview

```
┌─────────────────┐
│  User Accounts  │  (Authentication)
│   auth.users    │
└────────┬────────┘
         │
         │ creates/edits
         ├──────────────────┐
         │                  │
         ▼                  ▼
┌─────────────────┐  ┌──────────────────┐
│  Individuals    │  │   Family Trees   │
│  (Global Repo)  │  │   (Views)        │
└────────┬────────┘  └────────┬─────────┘
         │                    │
         │ connected by       │ references
         ▼                    ▼
┌─────────────────┐  ┌──────────────────┐
│  Relationships  │  │ Tree Individuals │
│  (The Graph)    │  │  (Membership)    │
└─────────────────┘  └──────────────────┘
```

### Core Tables

#### 1. **users** (Application Users)
- Separate from genealogy profiles
- For authentication and permissions
- One per login

#### 2. **individuals** (Global Profile Repository)
- ONE profile per person in history
- UUID + human-readable global ID
- Privacy controls (visibility, claimed_by)
- Verification status
- Full audit trail

#### 3. **relationships** (The Graph)
- Directional edges between individuals
- Typed (parent, spouse, sibling, etc.)
- Status (proposed, confirmed, verified)
- Complete source citations

#### 4. **family_trees** (Curated Views)
- User-created collections
- References to global individuals
- Configurable depth and breadth
- Collaborative access control

#### 5. **tree_individuals** (Tree Membership)
- Many-to-many between trees and individuals
- Same individual can be in multiple trees
- Materialized for performance

---

## 🔐 Privacy & Security Model

### Access Control Layers

#### Layer 1: Visibility Settings
```sql
individual.visibility = 'public' | 'family' | 'claimed' | 'private'
```
- **public**: Anyone can view (deceased + verified)
- **family**: Only family tree collaborators
- **claimed**: Only claimant decides
- **private**: Only creator and explicitly granted users

#### Layer 2: Living Status
```sql
individual.is_living = true | false | null
```
- Living people: **NEVER** public without claiming
- Deceased people: Can be public after verification
- Unknown status: Treated as living (conservative)

#### Layer 3: Claiming
```sql
individual.claimed_by = user_id
```
- Living person can claim their own profile
- Claimant has full control over visibility
- Claiming requires verification

#### Layer 4: Granular Permissions
```sql
individual_permissions:
  - can_view_profile
  - can_view_birth_date
  - can_view_current_location  (sensitive!)
  - can_edit
  - can_add_relationships
```

**Example**: Share birth year but not exact date.

### Row-Level Security (RLS)

Postgres RLS policies enforce privacy at the database level:

```sql
-- Nobody can see living unclaimed individuals
WHERE NOT (is_living = true AND claimed_by IS NULL)

-- User can see individuals they created
OR created_by = auth.uid()

-- User can see individuals in their trees
OR individual_id IN (
  SELECT individual_id FROM tree_individuals
  WHERE tree_id IN (user's trees)
)
```

**Security is enforced in the database, not the application.**

---

## 🔍 Search & Discovery (Privacy-Safe)

### The Problem
Traditional search can leak private information:
- "Search for 'Sarah Smith'" → reveals existence of hidden profile
- Relationship queries → exposes family connections

### The Solution

#### 1. **Filtered Search Function**
```sql
search_individuals(query, user_id)
```
- Only returns individuals user can already see
- No hints about hidden profiles
- No count of hidden results

#### 2. **Relationship Path Validation**
```sql
find_relationship(person_a, person_b, user_id)
```
- Checks visibility of EVERY individual in path
- If ANY person is hidden, return "not found"
- No partial paths that leak information

#### 3. **Statistics Anonymization**
- Family stats only count visible individuals
- No "you're related to X hidden people"
- Deceased public profiles in aggregates

---

## 🤝 Profile Claiming Process

### Flow

```
1. User discovers their profile exists (via family tree)
   ↓
2. User submits claim request
   - Evidence (photo ID, family knowledge)
   - Relationship confirmation
   ↓
3. Review process
   - Automated checks (email, known relatives)
   - Manual review for disputes
   ↓
4. Claim approved
   - Profile marked as claimed
   - User gains full control
   - Can set visibility preferences
```

### Claiming Table

```sql
CREATE TABLE profile_claims (
  individual_id UUID,
  user_id UUID,
  status 'pending' | 'approved' | 'rejected',
  evidence TEXT,
  reviewed_by UUID
)
```

---

## 🔄 Duplicate Detection & Merging

### The Challenge
Same person might be added to multiple trees independently:
- "John Smith b. 1950" in Tree A
- "John Smith b. 1950" in Tree B
- Same person? Or two different Johns?

### The Solution

#### 1. **Automated Detection**
```sql
CREATE TABLE duplicate_candidates (
  individual1_id UUID,
  individual2_id UUID,
  match_score INTEGER,  -- 0-100
  match_reasons TEXT[]  -- ['same_name', 'same_parents']
)
```

Triggers on:
- Exact name + birth date + birth place
- Same name + shared parents/children
- Photos with matching faces (future)

#### 2. **Human Review**
- Present evidence side-by-side
- Show overlapping trees
- Allow manual confirmation/rejection

#### 3. **Merge Process**
```sql
CREATE TABLE merge_history (
  source_individual_ids UUID[],
  target_individual_id UUID,
  merged_data JSONB,  -- Complete backup
  can_undo BOOLEAN
)
```

**Merges are:**
- Fully logged
- Reversible (with backup)
- Require moderator approval for high-impact merges

---

## 📝 Complete Audit Trail

Every change is logged:

```sql
CREATE TABLE change_log (
  entity_type TEXT,
  entity_id UUID,
  change_type 'create' | 'update' | 'delete' | 'merge',
  old_values JSONB,
  new_values JSONB,
  changed_by UUID,
  changed_at TIMESTAMP,
  ip_address INET
)
```

### Queryable History
- "Who changed this person's birth date?"
- "Show all edits by user X"
- "Undo last 5 changes"
- "Export change history for person Y"

### Accountability
- Every edit attributed to a user
- IP addresses logged
- Timestamps preserved
- Reversible with reason

---

## 📈 Scalability Strategy

### Design for Millions

#### 1. **Partitioning**
```sql
-- Partition individuals by century
CREATE TABLE individuals_1900s PARTITION OF individuals
  FOR VALUES FROM ('1900-01-01') TO ('2000-01-01');
```

#### 2. **Caching Strategy**
- **tree_individuals**: Materialized tree membership
- **duplicate_candidates**: Pre-computed matches
- **Redis**: Hot individual profiles
- **CDN**: Public profile pages

#### 3. **Indexing**
```sql
-- Multi-column for common queries
CREATE INDEX idx_individuals_name_birth 
  ON individuals(surname, date_of_birth_min);

-- Full-text search
CREATE INDEX idx_individuals_search 
  ON individuals USING gin(search_vector);
```

#### 4. **Query Optimization**
- Limit tree depth (max 10 generations)
- Paginate large families
- Lazy-load photos
- Background relationship calculation

---

## 🔄 Migration Strategy

### From Private MVP to Global Platform

#### Phase 1: Architecture Foundation (NOW)
✅ Deploy new schema alongside existing
✅ Both schemas operational
✅ Current MVP continues working

#### Phase 2: Data Migration (Gradual)
1. Create global individuals from private family data
2. Mark all as "private" initially
3. Assign ownership to current user
4. Create single family tree with all individuals

#### Phase 3: Claiming Enable
1. Email family members about claiming
2. Guided claim process
3. Gradually make deceased public

#### Phase 4: Collaboration Enable
1. Invite additional family editors
2. Test multi-user workflows
3. Resolve conflicts

#### Phase 5: Global Launch
1. Open registration
2. Enable cross-tree discovery (privacy-safe)
3. Duplicate detection active
4. Full social features

---

## 🚧 Current MVP Limitations

### What Works Now
✅ Single family tree
✅ Private data only
✅ One owner
✅ All individuals visible to owner
✅ Simple relationship model

### What Needs Migration
⚠️ User account ≠ profile separation
⚠️ Global IDs
⚠️ Privacy controls
⚠️ Claiming system
⚠️ Multi-tree support
⚠️ Granular permissions

---

## 🎯 Architectural Decisions

### Decision 1: UUID vs Auto-Increment IDs
**Chosen**: UUID
**Why**: 
- Globally unique across all servers
- No ID collision risk in merges
- Can generate client-side
- Harder to enumerate (privacy)

### Decision 2: Directed vs Undirected Relationships
**Chosen**: Directed
**Why**:
- Parent → Child is not the same as Child → Parent
- Easier to traverse graph (follow direction)
- More precise semantics
- Can create reciprocal relationships

### Decision 3: Trees as Views vs Separate Databases
**Chosen**: Trees as views
**Why**:
- Single source of truth
- Automatic propagation of edits
- No sync issues
- Enables global duplicate detection

### Decision 4: RLS vs Application-Level Security
**Chosen**: Row-Level Security (RLS)
**Why**:
- Enforced at database level
- Cannot be bypassed by buggy code
- Works with any client (web, mobile, API)
- PostgreSQL-native

### Decision 5: Soft Delete vs Hard Delete
**Chosen**: Soft delete (audit trail)
**Why**:
- Reversible mistakes
- Complete audit trail
- Merge history preserved
- Legal compliance (GDPR right to be forgotten handled separately)

---

## 🔮 Future Extensions

### Prepared Architecture Supports:

1. **DNA Integration**
   - `dna_matches` table ready
   - Link genetic relationships
   - Verify family connections

2. **Historical Records Integration**
   - `sources` table for external databases
   - Census, birth/death certificates
   - Automated matching

3. **Collaborative Stories**
   - `stories` table with individual links
   - Multi-contributor memories
   - Photo albums

4. **Family Events**
   - `events` table (weddings, reunions)
   - Calendar integration
   - Notifications

5. **Messaging & Collaboration**
   - `messages` table
   - In-app notifications
   - Collaboration requests

6. **Advanced Analytics**
   - Migration patterns
   - Surname distributions
   - Genetic traits
   - Historical insights

---

## ✅ Implementation Checklist

### MVP Preservation
- [x] New schema designed
- [ ] Deploy alongside existing schema
- [ ] Update application to use new schema
- [ ] Test current functionality
- [ ] Data migration script
- [ ] Rollback plan

### Privacy & Security
- [x] RLS policies defined
- [ ] Permission system tested
- [ ] Privacy audit completed
- [ ] Search privacy verified
- [ ] Claiming workflow tested

### Documentation
- [x] Architecture documented
- [x] Schema fully commented
- [ ] API documentation
- [ ] Privacy policy
- [ ] Terms of service

---

## 📚 Additional Resources

- **Schema**: `lib/supabase/global-schema.sql`
- **Migration Guide**: `MIGRATION.md`
- **Privacy Policy**: `PRIVACY.md`
- **API Documentation**: `API.md`

---

## 🙋 FAQ

### Q: Can I still use this as a private family tree?
**A**: Yes! Set your tree to `visibility='private'` and all individuals to `visibility='private'`. Works exactly like the MVP.

### Q: What if I don't want to go global?
**A**: The architecture supports both. You can stay private forever. The global features are opt-in.

### Q: How is privacy protected in search?
**A**: Search function only returns individuals you can already see. No hints about hidden profiles.

### Q: What happens if I merge two people incorrectly?
**A**: Complete merge history is preserved. Undo is possible. Both profiles backed up.

### Q: How does claiming work for deceased people?
**A**: Claiming deceased profiles grants stewardship, not ownership. You manage their public information.

### Q: Can I delete my genealogy profile?
**A**: Living claimed profiles can be deleted. Historical profiles (deceased) remain with identifying information removed.

---

**This architecture provides the foundation for a privacy-first, globally scalable genealogy platform while preserving the simplicity of the current MVP.**
