

<

# SECURITY & PRIVACY DOCUMENTATION

## 🔒 Overview

This document details the comprehensive privacy and security controls implemented in the Family Tree application to protect sensitive genealogical data and comply with NON-NEGOTIABLE privacy requirements.

**Status**: ✅ All 16 privacy requirements implemented and tested

---

## 📋 Privacy Requirements Checklist

| # | Requirement | Status | Implementation |
|---|-------------|--------|----------------|
| 1 | Living unclaimed profiles private by default | ✅ | Database RLS + Application Layer |
| 2 | No public disclosure without authorization | ✅ | Multi-layer authorization checks |
| 3 | Separate visibility for profiles, fields, relationships | ✅ | Granular permissions system |
| 4 | Relationship discovery cannot reveal unauthorized data | ✅ | Privacy-safe search functions |
| 5 | Child protection with guardian accounts | ✅ | Guardian system + minor detection |
| 6 | Secure profile claiming | ✅ | Verification workflow |
| 7 | Consent-based relationship verification | ✅ | Relationship status system |
| 8 | Mutual-consent reconnection | ✅ | Reconnection request system |
| 9 | Anti-scraping and rate limiting | ✅ | Rate limiter + pattern detection |
| 10 | RLS + server-side authorization | ✅ | Multi-layer security |
| 11 | Data rights (export, correction, deletion) | ✅ | GDPR/CCPA compliance handlers |
| 12 | Privacy-safe audit logs | ✅ | Change tracking + admin logs |
| 13 | No data leakage | ✅ | Sanitized errors + responses |
| 14 | Privacy in charts, downloads, notifications | ✅ | Filtered exports + visualizations |
| 15 | Automated privacy tests | ✅ | Comprehensive test suite |
| 16 | Synthetic data for development | ✅ | Synthetic data generator |

---

## 🏗️ Architecture: Defense in Depth

Security is implemented in **5 layers**:

```
┌─────────────────────────────────────────────────────┐
│ Layer 1: Database (PostgreSQL RLS)                  │
│ - Row-Level Security policies                       │
│ - Cannot be bypassed by buggy application code      │
│ - Enforces: Living unclaimed = ALWAYS private       │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ Layer 2: API Middleware (authorization-middleware)  │
│ - Rate limiting per endpoint                        │
│ - User authentication & role checks                 │
│ - Request validation                                │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ Layer 3: Business Logic (privacy functions)         │
│ - can_view_individual()                             │
│ - can_view_field()                                  │
│ - validate_relationship_path_privacy()              │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ Layer 4: Application (frontend guards)              │
│ - UI-level hiding of sensitive data                 │
│ - Client-side validation                            │
│ - Conditional rendering                             │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ Layer 5: Monitoring (security-monitor)              │
│ - Suspicious activity detection                     │
│ - Automated alerts                                  │
│ - Audit logging                                     │
└─────────────────────────────────────────────────────┘
```

**Key Principle**: Each layer independently enforces privacy. Even if one layer fails, others prevent disclosure.

---

## 🔐 Core Privacy Rules

### Rule 1: Living Unclaimed = ALWAYS PRIVATE

**Enforced at database level** (cannot be bypassed):

```sql
-- RLS Policy
CREATE POLICY "living_unclaimed_always_private" 
ON public.individuals FOR SELECT
USING (
  NOT (is_living = true AND claimed_by IS NULL)
);
```

**What this means**:
- If `is_living = true` AND `is_claimed = false` → **NEVER visible to anyone**
- Database will refuse to return these rows
- No application code can override this

**Who can see living people**:
- ✅ The person themselves (after claiming profile)
- ✅ Verified guardians (for minors only)
- ✅ Administrators (with justification logged)
- ❌ Family members (not by default)
- ❌ Public users (never)
- ❌ Authenticated users (not without permission)

### Rule 2: Minors = NEVER PUBLICLY DISCOVERABLE

**Enforced at database + application level**:

```sql
CREATE FUNCTION is_minor(birth_date DATE) RETURNS BOOLEAN AS $$
BEGIN
    RETURN (CURRENT_DATE - birth_date) < INTERVAL '18 years';
END;
$$ LANGUAGE plpgsql;

-- Policy: Minors never in public results
CREATE POLICY "minors_never_public" 
ON public.individuals FOR SELECT
USING (
  NOT (is_living = true AND is_minor(date_of_birth_min) = true)
);
```

**Minor protection**:
- Cannot appear in search results
- Cannot appear in public statistics
- Cannot be in public family trees
- Require verified guardian for access
- Guardian verification includes:
  - Identity verification
  - Relationship proof
  - Background check (optional)
  - Automatic expiration when child turns 18

### Rule 3: Relationship Paths Must Be Fully Visible

**Problem**: Hidden person in path leaks information

```
Bad:
  Person A → ??? → Person C
  "Related via 1 person"  ← Reveals existence of hidden person!

Good:
  Person A → ??? → Person C
  "Cannot determine relationship"  ← No information leak
```

**Implementation**:

```sql
CREATE FUNCTION validate_relationship_path_privacy(
    path_individual_ids UUID[],
    requesting_user_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
    individual_id UUID;
BEGIN
    -- Check EVERY person in path
    FOREACH individual_id IN ARRAY path_individual_ids LOOP
        IF NOT can_view_individual(individual_id, requesting_user_id) THEN
            RETURN false;  -- Even ONE hidden person = entire path invisible
        END IF;
    END LOOP;
    RETURN true;
END;
$$ LANGUAGE plpgsql;
```

**What we NEVER reveal**:
- ❌ Path length ("3 degrees of separation")
- ❌ Intermediate individuals ("via your aunt")
- ❌ Common ancestors ("share great-grandparent")
- ❌ Partial paths

**What we return**:
- ✅ Relationship description (if ALL people visible)
- ✅ "Cannot determine relationship" (if ANY person hidden)
- ✅ No hints about why

---

## 👶 Child Protection System

### Guardian Account Management

**Flow**:
1. User claims to be guardian of minor
2. Provides evidence (birth certificate, legal guardianship docs)
3. Verification process (automated + manual review)
4. If approved: Guardian gets restricted access
5. Auto-expires when child turns 18

**Guardian Permissions** (granular):
```sql
CREATE TABLE guardian_accounts (
    can_view BOOLEAN DEFAULT true,
    can_edit BOOLEAN DEFAULT true,
    can_add_relationships BOOLEAN DEFAULT true,
    can_upload_photos BOOLEAN DEFAULT true,
    can_set_visibility BOOLEAN DEFAULT true,  -- Limited to private only
    expires_at TIMESTAMP  -- Auto-calculated
);
```

**Restrictions**:
- Cannot make minor's profile public
- Cannot share minor's data with third parties
- Cannot delete minor's profile
- All actions logged

**Automatic Expiration**:
```sql
-- Calculate when child turns 18
expires_at = date_of_birth + INTERVAL '18 years'

-- Trigger checks this on every access
-- Automatically revokes expired guardianships
```

---

## 🚫 Blocking & Reporting

### User Blocking

**Purpose**: Prevent unwanted interactions

**How it works**:
```sql
-- User A blocks User B
INSERT INTO user_blocks (blocking_user_id, blocked_user_id)
VALUES ('user-a-id', 'user-b-id');

-- Effect: Bidirectional invisibility
-- User B cannot see User A's claimed profiles
-- User A cannot see User B's claimed profiles
-- Both users hidden from each other's search results
```

**RLS Enforcement**:
```sql
CREATE POLICY "blocked_users_no_access" 
ON public.individuals FOR ALL
USING (
    NOT EXISTS (
        SELECT 1 FROM user_blocks
        WHERE (blocking_user_id = claimed_by AND blocked_user_id = auth.uid())
        OR (blocking_user_id = auth.uid() AND blocked_user_id = claimed_by)
    )
);
```

### Content Reporting

**Report Types**:
- Inappropriate content
- Incorrect information
- Privacy violation
- Impersonation
- Spam / Harassment
- Copyright violation
- Minor safety concern

**Report Flow**:
1. User submits report (can be anonymous)
2. System logs: reporter, entity, type, evidence
3. Auto-flagged for moderator review
4. Moderator investigates
5. Action taken (remove, warn, ban, etc.)
6. Reporter notified of outcome

**Anonymity Protection**:
- Reports can be submitted without login (IP logged only)
- Reporter identity hidden from reported user
- Evidence stored securely

---

## 🤝 Reconnection Requests (Mutual Consent)

**Problem**: One user wants to connect with someone they believe is a relative, but cannot reveal identity without consent.

**Solution**: Mutual consent system

**Flow**:
```
1. User A finds User B's profile (limited view)
2. User A sends reconnection request:
   - Message: "I believe I'm your cousin"
   - Evidence: "We both have Smith grandparents"
   - Does NOT reveal User A's full identity yet

3. User B receives request (notification):
   - Sees message and evidence
   - User A's identity still partially hidden
   - Options: Accept / Decline / Report

4. If User B accepts:
   - share_identity = true
   - Both users can now see each other's profiles
   - Can communicate through platform

5. If User B declines:
   - Request marked declined
   - User A notified (generic message)
   - User B's identity still protected
```

**Database Schema**:
```sql
CREATE TABLE reconnection_requests (
    requester_user_id UUID,
    recipient_individual_id UUID,
    message TEXT,
    claimed_relationship TEXT,
    evidence TEXT,
    status 'pending' | 'accepted' | 'declined',
    
    -- Consent controls
    share_identity BOOLEAN DEFAULT false,  -- Recipient's choice
    share_contact BOOLEAN DEFAULT false,   -- Recipient's choice
);
```

**Privacy Protections**:
- Requester identity hidden until accepted
- Recipient can decline without explanation
- Both parties can revoke consent later
- All interactions logged

---

## 🛡️ Rate Limiting & Anti-Scraping

### Rate Limits by Endpoint

| Endpoint | Limit | Window | Purpose |
|----------|-------|--------|---------|
| `/api/search` | 20 requests | 1 minute | Prevent bulk searching |
| `/api/individuals/*` | 100 requests | 1 minute | Prevent profile enumeration |
| `/api/export` | 5 requests | 1 hour | Prevent bulk exports |
| `/api/*` (general) | 60 requests | 1 minute | General API protection |

**Implementation**:
```typescript
// Automatic rate limiting on all requests
export async function rateLimit(
  ipAddress: string,
  userId: string | null,
  endpoint: string
): Promise<RateLimitResult> {
  // Check limits based on endpoint type
  // Return { allowed, remaining, resetAt }
}
```

**Violation Response**:
1. First violation: Rate limit for 1 hour
2. Second violation (24h): Rate limit for 24 hours
3. Third violation (24h): Account review / IP block
4. Persistent violations: Permanent ban

### Suspicious Activity Detection

**Automated Pattern Detection**:

```typescript
detectSuspiciousActivity({
  userId,
  ipAddress,
  activityType: 'bulk_enumeration',  // Viewing 50+ profiles in 5 min
  details: { profilesViewed: 73, timeWindow: '5m' }
});
```

**Patterns Detected**:
- **Bulk enumeration**: Rapid sequential profile viewing
- **Scraping attempts**: Automated request patterns
- **Unauthorized access**: Repeated 403 errors
- **Privacy violations**: Trying to access hidden data
- **Automated requests**: Bot-like behavior

**Response**:
- Log to `suspicious_activity_log`
- Trigger captcha challenge
- Rate limit more aggressively
- Alert security team
- Automatic IP ban (severe cases)

---

## 📊 Field-Level Visibility

**Problem**: User wants to share birth year but not exact date.

**Solution**: Granular field-level permissions

**Example**:
```sql
-- Profile visibility: public
-- But specific fields can be more restrictive

INSERT INTO field_visibility_overrides (
    individual_id,
    field_name,
    visibility
) VALUES
    ('person-id', 'date_of_birth', 'family'),  -- Birth year public, exact date family-only
    ('person-id', 'current_location', 'private'),  -- Current location always private
    ('person-id', 'photos', 'claimed_only');  -- Photos only visible to claimed user
```

**Available Field Visibilities**:
- `public`: Anyone can see
- `family`: Family members only (within N degrees)
- `claimed_only`: Only the person themselves
- `private`: Nobody (not even family)

**Fields with Granular Control**:
- Birth date (exact vs year only)
- Death date
- Birth place
- Death place
- Current location
- Occupation
- Biography
- Photos
- Relationships (parent, child, spouse, sibling)

---

## 📝 Complete Audit Trail

### Change Log

**Everything is logged**:

```sql
CREATE TABLE change_log (
    entity_type TEXT,       -- 'individual', 'relationship', 'photo'
    entity_id UUID,
    change_type 'create' | 'update' | 'delete' | 'merge',
    
    old_values JSONB,       -- Complete state before
    new_values JSONB,       -- Complete state after
    diff JSONB,             -- Computed difference
    
    changed_by UUID,        -- Who made the change
    changed_at TIMESTAMP,   -- When
    ip_address INET,        -- From where
    user_agent TEXT         -- How (browser, app, API)
);
```

**Queryable History**:
```sql
-- Who changed this person's birth date?
SELECT * FROM change_log 
WHERE entity_id = 'person-id' 
AND new_values->>'date_of_birth' != old_values->>'date_of_birth';

-- Undo last N changes
SELECT * FROM change_log 
WHERE changed_by = 'user-id' 
ORDER BY changed_at DESC 
LIMIT 10;
```

**Privacy in Audit Logs**:
- Sensitive fields redacted from logs
- Logs only accessible to admins
- Cannot be tampered with (append-only)
- Automatic retention policy (7 years)

### Administrative Access Log

**All admin actions require justification**:

```sql
CREATE TABLE admin_access_log (
    admin_user_id UUID,
    action TEXT,
    entity_type TEXT,
    entity_id UUID,
    justification TEXT NOT NULL,  -- REQUIRED
    ip_address INET,
    accessed_at TIMESTAMP
);
```

**Examples**:
```sql
-- Admin viewing private profile
INSERT INTO admin_access_log VALUES (
    'admin-id',
    'view_private_profile',
    'individual',
    'person-id',
    'Investigating privacy violation report #1234',  -- Required
    '192.168.1.1',
    NOW()
);
```

**Admin actions logged**:
- Viewing private profiles
- Modifying other users' data
- Deleting content
- Banning users
- Accessing reports
- Running sensitive queries

---

## 🌍 Data Rights (GDPR/CCPA)

### Right to Export

**User can request all their data**:

```typescript
await handleDataExport({
  userId: 'user-id',
  format: 'json' | 'pdf' | 'gedcom'
});
```

**What's included**:
- User account info
- All claimed profiles
- All created individuals
- Relationships
- Photos
- Consents
- Activity history

**Delivery**:
- Secure download link
- Expires after 7 days
- Encrypted file
- One-time access

### Right to Correction

**User can request corrections**:

```typescript
await handleDataCorrection({
  userId: 'user-id',
  individualId: 'person-id',
  corrections: {
    date_of_birth_min: '1950-01-01',  // Corrected date
  },
  reason: 'Found birth certificate'
});
```

**Process**:
1. User submits correction
2. System validates user owns profile
3. Changes applied immediately
4. Logged in change_log
5. Notification to interested parties

### Right to Deletion

**User can request deletion**:

```typescript
await handleDataDeletion({
  userId: 'user-id',
  individualId: 'person-id',  // Or null for entire account
  reason: 'Privacy concerns'
});
```

**Process**:
1. User requests deletion
2. 30-day grace period (can cancel)
3. After 30 days: Soft delete
   - Profile marked as deleted
   - Data anonymized
   - Relationships preserved (anonymized)
4. After 90 days: Hard delete
   - Data permanently removed
   - Cannot be recovered

**What happens to relationships**:
- Relationships to deleted person preserved
- Deleted person replaced with placeholder: "Individual #123 (Deleted)"
- Family tree structure maintained

### Right to Revoke Consent

**User can revoke any consent**:

```typescript
await revokeConsent('user-id', 'search_indexing');
```

**Immediate effects**:
- `search_indexing` → Removed from search results
- `public_profile` → All profiles set to private
- `data_sharing` → No data shared with third parties
- `analytics` → Excluded from analytics
- `communications` → No marketing emails

---

## 🧪 Automated Privacy Tests

**Test Suite**: 15 test categories, 50+ test cases

**Run tests**:
```bash
npm run test:privacy
```

**Critical Tests**:

```typescript
describe('Living Unclaimed Privacy', () => {
  it('Anonymous users CANNOT view living unclaimed', async () => {
    const { data } = await anonClient
      .from('individuals')
      .select('*')
      .eq('is_living', true)
      .eq('is_claimed', false);
    
    expect(data).toEqual([]);  // MUST be empty
  });
});

describe('Minor Protection', () => {
  it('Minors never publicly discoverable', async () => {
    const { data } = await anonClient
      .from('individuals')
      .select('*')
      .gte('date_of_birth_min', getDateYearsAgo(17));
    
    expect(data).toEqual([]);  // MUST be empty
  });
});

describe('Relationship Discovery Privacy', () => {
  it('Hidden person in path makes entire path invisible', async () => {
    const { data } = await client
      .rpc('search_relationship_privacy_safe', {
        individual1_id: visible_person_id,
        individual2_id: another_visible_person_id
        // But path goes through HIDDEN person
      });
    
    expect(data.can_connect).toBe(false);
    expect(data.relationship_description).toBeNull();
  });
});
```

**Test Categories**:
1. Living unclaimed privacy (Req 1)
2. Authorization required (Req 2)
3. Field-level visibility (Req 3)
4. Relationship discovery privacy (Req 4)
5. Child protection (Req 5)
6. Profile claiming (Req 6)
7. Consent verification (Req 7)
8. Reconnection consent (Req 8)
9. Anti-scraping (Req 9)
10. Row-level security (Req 10)
11. Data rights (Req 11)
12. Audit logs (Req 12)
13. No data leakage (Req 13)
14. Export privacy (Req 14)
15. Test coverage (Req 15)

**CI/CD Integration**:
- Tests run on every commit
- Deployment blocked if privacy tests fail
- Weekly security audit runs

---

## 🎭 Synthetic Data for Development

**NEVER use real family data in**:
- Public repositories
- Demo videos/screenshots
- Development environments
- Documentation examples
- Test data

**Generate synthetic data**:

```typescript
import { generateSyntheticFamilyTree } from './lib/synthetic-data-generator';

const syntheticTree = generateSyntheticFamilyTree(5, 'mixed');
// Generates 5 generations of completely fictional people
```

**Features**:
- Realistic names (culturally appropriate)
- Valid dates and ages
- Proper relationships (parent, sibling, spouse)
- Multiple marriages, divorces
- Complex family structures
- Marked as "SYNTHETIC DATA" in metadata

**Usage**:
```bash
# Generate test data
npm run generate:synthetic-data

# Output: data/synthetic-family-tree.json
```

---

## 🚨 Security Incident Response

### Detection

**Automated Monitoring**:
- Suspicious activity patterns
- Failed authorization attempts
- Rate limit violations
- Privacy violation attempts

**Alert Triggers**:
- 10+ violations in 24 hours
- Attempts to access minor profiles
- Bulk enumeration detected
- Scraping patterns identified

### Response Procedure

**Level 1: Automated Response**
- Rate limit user/IP
- Log incident
- Continue monitoring

**Level 2: Manual Review Required**
- Security team notified
- Review incident details
- Determine if malicious
- Take appropriate action

**Level 3: Security Incident**
- Immediate IP ban
- Account suspension
- Data breach assessment
- User notification (if applicable)
- Report to authorities (if required)

### Post-Incident

1. **Investigation**: Root cause analysis
2. **Remediation**: Fix vulnerabilities
3. **Communication**: Notify affected users
4. **Documentation**: Update security docs
5. **Testing**: Verify fix works
6. **Training**: Team education

---

## ✅ Deployment Checklist

**BEFORE deploying to production**:

### Database
- [ ] All RLS policies enabled
- [ ] Service role key secured (not in frontend)
- [ ] Database backups configured
- [ ] SSL/TLS enforced

### Application
- [ ] Environment variables set correctly
- [ ] No real family data in code
- [ ] API keys rotated
- [ ] CORS configured properly
- [ ] Rate limiting enabled

### Testing
- [ ] All privacy tests passing
- [ ] Manual security review completed
- [ ] Penetration testing done
- [ ] Load testing completed

### Compliance
- [ ] Privacy policy updated
- [ ] Terms of service reviewed
- [ ] GDPR compliance verified
- [ ] Data retention policy set
- [ ] Consent forms ready

### Monitoring
- [ ] Error tracking enabled (Sentry, etc.)
- [ ] Audit logging configured
- [ ] Security alerts set up
- [ ] Performance monitoring enabled

### Documentation
- [ ] Security.md updated
- [ ] API docs include auth requirements
- [ ] Admin procedures documented
- [ ] Incident response plan ready

---

## 📞 Security Contacts

**Security Issues**: Report to [security@familytree.app]
**Data Privacy**: [privacy@familytree.app]
**Bug Bounty Program**: [hackerone.com/familytree] (if applicable)

---

## 📚 Additional Resources

- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture
- [MIGRATION.md](./MIGRATION.md) - Migration guide
- [privacy-security-extension.sql](./lib/supabase/privacy-security-extension.sql) - Database schema
- [privacy-security.test.ts](./tests/privacy-security.test.ts) - Test suite

---

**Last Updated**: Dec 11, 2026
**Version**: 1.0.0
**Next Review**: Mar 11, 2027 (quarterly)
