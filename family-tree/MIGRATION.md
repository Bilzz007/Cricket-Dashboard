# Migration Guide: Private Family Tree → Global Genealogy Network

## 🎯 Overview

This guide explains how to migrate from the current private family tree MVP to the global genealogy network architecture **without breaking existing functionality**.

---

## 🚀 Migration Strategy: Dual Schema Approach

### Phase Overview

```
Current State          Transition              Future State
┌──────────┐          ┌──────────┐          ┌──────────┐
│  MVP     │   ───→   │   BOTH   │   ───→   │  Global  │
│  Schema  │          │  Running │          │  Schema  │
└──────────┘          └──────────┘          └──────────┘
   Week 0               Week 1-4              Week 5+
```

**Key Principle**: New schema runs alongside old schema. No downtime. Gradual migration.

---

## 📋 Pre-Migration Checklist

### 1. Backup Everything
```bash
# Full database backup
pg_dump -h your-supabase-host -U postgres \
  -d postgres -f backup-$(date +%Y%m%d).sql

# Export family data
npm run export-data
```

### 2. Review Current Data
```sql
-- Count records
SELECT 
  (SELECT COUNT(*) FROM individuals) as individuals,
  (SELECT COUNT(*) FROM relationships) as relationships,
  (SELECT COUNT(*) FROM user_profiles) as users;
```

### 3. Test Environment
- Create test database
- Run migration on test data
- Verify results

---

## 🔄 Migration Phases

### Phase 1: Deploy New Schema (Week 1)

#### Step 1.1: Run Global Schema
```bash
# In Supabase SQL Editor
psql -h your-host -U postgres -d postgres \
  -f lib/supabase/global-schema.sql
```

**Result**: New tables exist alongside old tables. No conflict.

#### Step 1.2: Verify Deployment
```sql
-- Check new tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('individuals', 'relationships', 'family_trees');
```

#### Step 1.3: Create Application Toggle
```typescript
// lib/config.ts
export const USE_GLOBAL_SCHEMA = process.env.NEXT_PUBLIC_USE_GLOBAL_SCHEMA === 'true';

// In data fetching
if (USE_GLOBAL_SCHEMA) {
  return fetchFromGlobalSchema();
} else {
  return fetchFromLegacySchema();
}
```

**MVP continues working. Global schema ready for testing.**

---

### Phase 2: Data Migration (Week 2)

#### Step 2.1: Create Migration Script

```typescript
// scripts/migrate-to-global.ts
import { supabase } from '../lib/supabase/client';
import familyData from '../data/family_tree_data.json';

async function migrateToGlobal() {
  console.log('Starting migration...');
  
  // 1. Create user account for tree owner
  const { data: user } = await supabase.auth.getUser();
  
  // 2. Migrate individuals
  const individualMapping = new Map<string, string>(); // old ID -> new UUID
  
  for (const person of familyData.individuals) {
    const { data, error } = await supabase
      .from('individuals')
      .insert({
        given_names: person.fullName.split(' ')[0],
        surname: person.fullName.split(' ').slice(1).join(' '),
        nickname: person.nickname,
        gender: person.gender,
        date_of_birth_min: person.dateOfBirth,
        date_of_birth_max: person.dateOfBirth,
        is_living: !person.isDeceased,
        birth_place_text: person.birthplace,
        occupation: person.occupation,
        biography: person.biography,
        visibility: 'private', // Start private!
        created_by: user.id,
      })
      .select()
      .single();
    
    if (data) {
      individualMapping.set(person.id, data.id);
      console.log(`Migrated: ${person.fullName} -> ${data.id}`);
    }
  }
  
  // 3. Migrate relationships
  for (const rel of familyData.relationships) {
    const fromId = individualMapping.get(rel.parentId || rel.person1Id);
    const toId = individualMapping.get(rel.childId || rel.person2Id);
    
    if (!fromId || !toId) continue;
    
    let relationType;
    if (rel.type === 'parent-child') {
      relationType = 'biological_parent';
    } else if (rel.type === 'marriage') {
      relationType = 'spouse';
    } else if (rel.type === 'sibling') {
      relationType = 'sibling';
    }
    
    await supabase
      .from('relationships')
      .insert({
        from_individual_id: fromId,
        to_individual_id: toId,
        relationship_type: relationType,
        status: 'confirmed',
        created_by: user.id,
      });
  }
  
  // 4. Create family tree
  const { data: tree } = await supabase
    .from('family_trees')
    .insert({
      name: 'Our Family Tree',
      description: 'Migrated from private family tree',
      owner_id: user.id,
      visibility: 'private',
    })
    .select()
    .single();
  
  // 5. Add all individuals to tree
  for (const [oldId, newId] of individualMapping.entries()) {
    const person = familyData.individuals.find(p => p.id === oldId);
    
    await supabase
      .from('tree_individuals')
      .insert({
        tree_id: tree.id,
        individual_id: newId,
        generation_from_root: person.generation || 0,
        added_by: user.id,
      });
  }
  
  console.log('Migration complete!');
  console.log(`Migrated ${individualMapping.size} individuals`);
  console.log(`Tree ID: ${tree.id}`);
}

migrateToGlobal();
```

#### Step 2.2: Run Migration
```bash
npm run migrate-to-global
```

#### Step 2.3: Verify Migration
```sql
-- Check migrated data
SELECT 
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE visibility = 'private') as private,
  COUNT(*) FILTER (WHERE is_living = true) as living
FROM individuals;

-- Check relationships
SELECT relationship_type, COUNT(*) 
FROM relationships 
GROUP BY relationship_type;

-- Check tree
SELECT name, visibility, 
  (SELECT COUNT(*) FROM tree_individuals WHERE tree_id = family_trees.id) as members
FROM family_trees;
```

**All data migrated. Still running old schema in app.**

---

### Phase 3: Application Updates (Week 3)

#### Step 3.1: Update Types
```typescript
// lib/types-global.ts
export interface GlobalIndividual {
  id: string;  // UUID
  global_id: string;  // IND-xxx
  given_names: string;
  surname: string;
  nickname?: string;
  full_name: string;
  gender: 'male' | 'female' | 'other' | 'unknown';
  date_of_birth_min?: string;
  date_of_birth_max?: string;
  is_living?: boolean;
  visibility: 'public' | 'family' | 'claimed' | 'private';
  claimed_by?: string;
  created_by: string;
}

export interface GlobalRelationship {
  id: string;
  from_individual_id: string;
  to_individual_id: string;
  relationship_type: 
    | 'biological_parent'
    | 'spouse'
    | 'sibling'
    | 'half_sibling';
  status: 'proposed' | 'confirmed' | 'verified';
  created_by: string;
}
```

#### Step 3.2: Update Data Layer
```typescript
// lib/api/individuals.ts
export async function getIndividuals() {
  if (USE_GLOBAL_SCHEMA) {
    // New schema
    const { data } = await supabase
      .from('individuals')
      .select('*')
      .order('surname');
    return data;
  } else {
    // Old schema (legacy)
    return legacyGetIndividuals();
  }
}
```

#### Step 3.3: Update Components
```typescript
// components/PersonCard.tsx
export function PersonCard({ person }: { person: GlobalIndividual }) {
  return (
    <div>
      <h3>{person.full_name}</h3>
      {person.claimed_by && <Badge>Claimed</Badge>}
      {person.visibility === 'public' && <Badge>Public</Badge>}
    </div>
  );
}
```

#### Step 3.4: Enable Global Schema
```bash
# .env.local
NEXT_PUBLIC_USE_GLOBAL_SCHEMA=true
```

#### Step 3.5: Test Thoroughly
- Browse family tree
- View profiles
- Search functionality
- Relationship finder
- Dashboard stats

**App now running on global schema!**

---

### Phase 4: Enable Privacy Controls (Week 4)

#### Step 4.1: Add Privacy Settings UI
```typescript
// components/PrivacySettings.tsx
export function PrivacySettings({ individual }: Props) {
  const [visibility, setVisibility] = useState(individual.visibility);
  
  return (
    <select 
      value={visibility}
      onChange={(e) => updateVisibility(individual.id, e.target.value)}
    >
      <option value="private">Private (only me)</option>
      <option value="family">Family (tree collaborators)</option>
      <option value="claimed">Claimed (I control)</option>
      <option value="public" disabled={individual.is_living}>
        Public {individual.is_living && '(not available for living)'}
      </option>
    </select>
  );
}
```

#### Step 4.2: Test Privacy Rules
```typescript
// Test privacy enforcement
async function testPrivacy() {
  // Create test user
  const testUser = await createTestUser();
  
  // Try to view private individual
  const { data, error } = await supabase
    .from('individuals')
    .select('*')
    .eq('id', privatePersonId);
  
  // Should return empty (RLS blocks it)
  expect(data).toBeNull();
  
  // Add permission
  await grantPermission(privatePersonId, testUser.id);
  
  // Now should work
  const { data: data2 } = await supabase
    .from('individuals')
    .select('*')
    .eq('id', privatePersonId);
  
  expect(data2).not.toBeNull();
}
```

**Privacy controls active and tested.**

---

### Phase 5: Enable Collaboration (Week 5)

#### Step 5.1: Tree Sharing
```typescript
// Add collaborator to tree
async function inviteCollaborator(treeId: string, email: string, role: string) {
  // Find user by email
  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .single();
  
  if (!user) {
    // Send invitation email
    await sendTreeInvitation(email, treeId);
    return;
  }
  
  // Add to tree
  await supabase
    .from('tree_collaborators')
    .insert({
      tree_id: treeId,
      user_id: user.id,
      role: role,
      invited_by: currentUser.id,
    });
}
```

#### Step 5.2: Test Multi-User
1. Invite family member
2. They accept invitation
3. Both can see tree
4. Both can edit (if permitted)
5. Changes sync immediately

**Multiple users collaborating!**

---

### Phase 6: Claiming System (Week 6)

#### Step 6.1: Enable Claiming
```typescript
// User claims their own profile
async function claimProfile(individualId: string, evidence: string) {
  const { data } = await supabase
    .from('profile_claims')
    .insert({
      individual_id: individualId,
      user_id: currentUser.id,
      status: 'pending',
      claim_evidence: evidence,
    })
    .select()
    .single();
  
  // Notify admin for review
  await notifyAdminOfClaim(data.id);
  
  return data;
}
```

#### Step 6.2: Review Process
```typescript
// Admin reviews claim
async function reviewClaim(claimId: string, approve: boolean, notes: string) {
  const { data: claim } = await supabase
    .from('profile_claims')
    .select('*, individuals(*)')
    .eq('id', claimId)
    .single();
  
  if (approve) {
    // Approve claim
    await supabase
      .from('individuals')
      .update({
        claimed_by: claim.user_id,
        is_claimed: true,
        visibility: 'claimed',
      })
      .eq('id', claim.individual_id);
    
    await supabase
      .from('profile_claims')
      .update({
        status: 'approved',
        reviewed_by: currentUser.id,
        reviewed_at: new Date().toISOString(),
        review_notes: notes,
      })
      .eq('id', claimId);
    
    // Notify user
    await notifyClaimApproved(claim.user_id);
  } else {
    // Reject claim
    await supabase
      .from('profile_claims')
      .update({
        status: 'rejected',
        reviewed_by: currentUser.id,
        reviewed_at: new Date().toISOString(),
        review_notes: notes,
      })
      .eq('id', claimId);
  }
}
```

**Claiming system operational!**

---

## 🔧 Rollback Plan

### If Migration Fails

#### Immediate Rollback
```bash
# 1. Switch back to old schema
NEXT_PUBLIC_USE_GLOBAL_SCHEMA=false

# 2. Restart application
npm run build && npm start

# 3. Old schema still intact, app works
```

#### Clean Rollback
```sql
-- Remove new tables (if needed)
DROP TABLE IF EXISTS change_log CASCADE;
DROP TABLE IF EXISTS merge_history CASCADE;
DROP TABLE IF EXISTS duplicate_candidates CASCADE;
DROP TABLE IF EXISTS evidence CASCADE;
DROP TABLE IF EXISTS sources CASCADE;
DROP TABLE IF EXISTS profile_claims CASCADE;
DROP TABLE IF EXISTS individual_permissions CASCADE;
DROP TABLE IF EXISTS tree_collaborators CASCADE;
DROP TABLE IF EXISTS tree_individuals CASCADE;
DROP TABLE IF EXISTS family_trees CASCADE;
DROP TABLE IF EXISTS relationships CASCADE;
DROP TABLE IF EXISTS individuals CASCADE;
DROP TABLE IF EXISTS user_roles CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Restore from backup
psql -h your-host -U postgres -d postgres -f backup-20261211.sql
```

---

## ✅ Post-Migration Verification

### Checklist

- [ ] All individuals migrated correctly
- [ ] All relationships preserved
- [ ] Family tree displays correctly
- [ ] Search works
- [ ] Relationship finder works
- [ ] Privacy controls enforced
- [ ] RLS policies active
- [ ] Audit log recording changes
- [ ] Performance acceptable
- [ ] Mobile app works
- [ ] Backup created

### Verification Queries

```sql
-- Compare counts
SELECT 'Old Schema' as source, COUNT(*) as count FROM old_schema.individuals
UNION ALL
SELECT 'New Schema', COUNT(*) FROM individuals;

-- Check data integrity
SELECT 
  COUNT(*) as total_individuals,
  COUNT(DISTINCT created_by) as creators,
  COUNT(*) FILTER (WHERE visibility = 'private') as private_profiles
FROM individuals;

-- Check relationships
SELECT 
  r.relationship_type,
  COUNT(*) as count
FROM relationships r
JOIN individuals i1 ON r.from_individual_id = i1.id
JOIN individuals i2 ON r.to_individual_id = i2.id
GROUP BY r.relationship_type;
```

---

## 📝 Migration Log Template

```
Migration Date: _________________
Performed By: __________________
Database: ______________________

Pre-Migration:
- Individuals: _______
- Relationships: _______
- Backup Created: [ ] Yes [ ] No
- Backup Location: _________________

Migration Steps:
[ ] Phase 1: Schema deployed
[ ] Phase 2: Data migrated
[ ] Phase 3: App updated
[ ] Phase 4: Privacy enabled
[ ] Phase 5: Collaboration enabled
[ ] Phase 6: Claiming enabled

Post-Migration:
- Individuals: _______
- Relationships: _______
- Trees Created: _______
- Verification Passed: [ ] Yes [ ] No

Issues Encountered:
_________________________________
_________________________________

Rollback Needed: [ ] Yes [ ] No
```

---

## 🎓 Training & Documentation

### For Family Members
1. Send email: "Your Family Tree is Getting Better!"
2. Explain new claiming feature
3. Guide to claiming their profile
4. Privacy controls tutorial

### For Administrators
1. Schema architecture overview
2. Privacy policy enforcement
3. Claim review process
4. Duplicate detection

---

## 🚀 Next Steps After Migration

1. **Gradually Make Deceased Public**
   - Review each deceased person
   - Verify information
   - Set to public visibility

2. **Invite More Collaborators**
   - Share tree with family
   - Assign appropriate roles
   - Guide them through claiming

3. **Enable Advanced Features**
   - Duplicate detection
   - Source citations
   - Photo tagging

4. **Performance Monitoring**
   - Query performance
   - Cache hit rates
   - User experience

---

**Migration is a journey, not a destination. Take it step by step, test thoroughly, and keep the rollback plan handy.**
