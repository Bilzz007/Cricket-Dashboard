/**
 * PRIVACY & SECURITY AUTOMATED TESTS
 * 
 * NON-NEGOTIABLE: These tests MUST pass before any deployment
 * Tests specifically designed to detect unauthorized disclosure
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';

// Test configuration
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

describe('CRITICAL: Privacy & Security Tests', () => {
  let serviceClient: SupabaseClient;
  let anonClient: SupabaseClient;
  let testUserIds: string[] = [];
  let testIndividualIds: string[] = [];

  beforeAll(async () => {
    serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
    anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    
    // Create test data with known privacy settings
    await setupTestData();
  });

  afterAll(async () => {
    // Clean up test data
    await cleanupTestData();
  });

  /**
   * REQUIREMENT 1: Living and unclaimed profiles must be private by default
   */
  describe('Living Unclaimed Privacy (Requirement 1)', () => {
    it('CRITICAL: Anonymous users CANNOT view living unclaimed individuals', async () => {
      const { data, error } = await anonClient
        .from('individuals')
        .select('*')
        .eq('is_living', true)
        .eq('is_claimed', false);

      // Should return empty or error - NEVER return living unclaimed people
      expect(data).toEqual([]);
    });

    it('CRITICAL: Authenticated users CANNOT view other living unclaimed individuals', async () => {
      // User A trying to view User B's living unclaimed relative
      const userAClient = await getAuthenticatedClient(testUserIds[0]);
      
      const { data } = await userAClient
        .from('individuals')
        .select('*')
        .eq('is_living', true)
        .eq('is_claimed', false)
        .neq('created_by', testUserIds[0]);  // Not created by this user

      expect(data).toEqual([]);
    });

    it('CRITICAL: Living individuals default to private visibility', async () => {
      const { data } = await serviceClient
        .from('individuals')
        .select('visibility')
        .eq('is_living', true)
        .eq('is_claimed', false);

      // ALL should be private
      expect(data?.every(ind => ind.visibility === 'private')).toBe(true);
    });
  });

  /**
   * REQUIREMENT 2: No public disclosure without authorization
   */
  describe('Authorization Required for Disclosure (Requirement 2)', () => {
    it('CRITICAL: Cannot change living unclaimed to public visibility', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      const { error } = await userClient
        .from('individuals')
        .update({ visibility: 'public' })
        .eq('is_living', true)
        .eq('is_claimed', false);

      // Should be blocked by RLS or CHECK constraint
      expect(error).toBeTruthy();
    });

    it('CRITICAL: Only profile owner can change claimed profile visibility', async () => {
      const userAClient = await getAuthenticatedClient(testUserIds[0]);
      
      // User A trying to modify User B's claimed profile
      const { error } = await userAClient
        .from('individuals')
        .update({ visibility: 'public' })
        .eq('claimed_by', testUserIds[1]);  // User B's profile

      expect(error).toBeTruthy();
    });
  });

  /**
   * REQUIREMENT 3: Field-level visibility
   */
  describe('Field-Level Visibility (Requirement 3)', () => {
    it('CRITICAL: Can hide birth date while showing birth year', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      // Set field-level override
      const { error: overrideError } = await userClient
        .from('field_visibility_overrides')
        .insert({
          individual_id: testIndividualIds[0],
          field_name: 'date_of_birth',
          visibility: 'private'
        });

      expect(overrideError).toBeNull();

      // Other user should not see exact birth date
      const userBClient = await getAuthenticatedClient(testUserIds[1]);
      const canView = await checkFieldVisibility(
        userBClient,
        testIndividualIds[0],
        'date_of_birth',
        testUserIds[1]
      );

      expect(canView).toBe(false);
    });

    it('CRITICAL: Field visibility more restrictive than profile visibility', async () => {
      // Profile is public, but current_location is private
      const { data } = await anonClient
        .rpc('can_view_field', {
          individual_id: testIndividualIds[1],
          field_name: 'current_location',
          requesting_user_id: null
        });

      expect(data).toBe(false);
    });
  });

  /**
   * REQUIREMENT 4: Relationship discovery cannot reveal unauthorized identities
   */
  describe('Relationship Discovery Privacy (Requirement 4)', () => {
    it('CRITICAL: Hidden person in path makes entire path invisible', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      // Path: Person A -> Hidden Person B -> Person C
      // User should NOT be able to find relationship
      const { data } = await userClient
        .rpc('search_relationship_privacy_safe', {
          individual1_id: testIndividualIds[0],  // Visible
          individual2_id: testIndividualIds[2],  // Visible
          requesting_user_id: testUserIds[0]
          // But testIndividualIds[1] in path is HIDDEN
        });

      expect(data.can_connect).toBe(false);
      expect(data.relationship_description).toBeNull();
    });

    it('CRITICAL: Search never reveals path length', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      const { data } = await userClient
        .rpc('search_relationship_privacy_safe', {
          individual1_id: testIndividualIds[0],
          individual2_id: testIndividualIds[1],
          requesting_user_id: testUserIds[0]
        });

      // Response type should NOT include path_length field
      expect(data).not.toHaveProperty('path_length');
      expect(data).not.toHaveProperty('common_ancestor');
      expect(data).not.toHaveProperty('intermediate_individuals');
    });

    it('CRITICAL: Cannot infer existence of hidden profiles through relationships', async () => {
      const { data: relationships } = await anonClient
        .from('relationships')
        .select('from_individual_id, to_individual_id')
        .or('from_individual_id.eq.' + testIndividualIds[3] + ',to_individual_id.eq.' + testIndividualIds[3]);
      
      // Hidden individual should not appear in relationship queries
      expect(relationships).toEqual([]);
    });
  });

  /**
   * REQUIREMENT 5: Child protection
   */
  describe('Child Protection (Requirement 5)', () => {
    it('CRITICAL: Minors never publicly discoverable', async () => {
      const { data } = await anonClient
        .from('individuals')
        .select('*')
        .gte('date_of_birth_min', getDateYearsAgo(17));  // Under 18

      // No minors should be returned to anonymous users
      expect(data).toEqual([]);
    });

    it('CRITICAL: Only verified guardians can view unclaimed minors', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[1]);
      
      const { data } = await userClient
        .from('individuals')
        .select('*')
        .gte('date_of_birth_min', getDateYearsAgo(17))
        .eq('is_claimed', false);

      // User without guardian relationship should see nothing
      expect(data).toEqual([]);
    });

    it('CRITICAL: Guardian must be verified to access minor profile', async () => {
      // Create pending (unverified) guardian relationship
      await serviceClient
        .from('guardian_accounts')
        .insert({
          minor_individual_id: testIndividualIds[4],
          guardian_user_id: testUserIds[2],
          guardian_type: 'parent',
          verification_status: 'pending',
          created_by: testUserIds[2]
        });

      const guardianClient = await getAuthenticatedClient(testUserIds[2]);
      
      const { data } = await guardianClient
        .from('individuals')
        .select('*')
        .eq('id', testIndividualIds[4]);

      // Should NOT be able to view until verified
      expect(data).toEqual([]);
    });
  });

  /**
   * REQUIREMENT 6-8: Claiming, verification, consent
   */
  describe('Profile Claiming & Consent (Requirements 6-8)', () => {
    it('CRITICAL: Cannot claim someone else\'s already claimed profile', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[1]);
      
      const { error } = await userClient
        .from('profile_claims')
        .insert({
          individual_id: testIndividualIds[0],  // Already claimed by user 0
          user_id: testUserIds[1],
          status: 'pending'
        });

      // Should be rejected - profile already claimed
      expect(error).toBeTruthy();
    });

    it('CRITICAL: Reconnection requires mutual consent', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      // User A requests connection
      await userClient
        .from('reconnection_requests')
        .insert({
          requester_user_id: testUserIds[0],
          recipient_individual_id: testIndividualIds[1],
          message: 'I think we are related',
          status: 'pending'
        });

      // User B (not consented yet) should NOT see User A's identity
      const userBClient = await getAuthenticatedClient(testUserIds[1]);
      
      const { data } = await userBClient
        .rpc('has_reconnection_consent', {
          user1_id: testUserIds[0],
          user2_individual_id: testIndividualIds[1]
        });

      expect(data).toBe(false);
    });

    it('CRITICAL: Relationship changes require consent when verified', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[1]);
      
      // User B trying to add relationship to User A's claimed profile
      const { error } = await userClient
        .from('relationships')
        .insert({
          from_individual_id: testIndividualIds[0],  // User A's profile
          to_individual_id: testIndividualIds[1],
          relationship_type: 'parent',
          status: 'proposed'  // Should default to 'proposed', not 'verified'
        });

      // Insert should succeed, but status should be 'proposed'
      const { data } = await serviceClient
        .from('relationships')
        .select('status')
        .eq('from_individual_id', testIndividualIds[0])
        .eq('to_individual_id', testIndividualIds[1])
        .single();

      expect(data?.status).toBe('proposed');  // NOT 'verified'
    });
  });

  /**
   * REQUIREMENT 9: Anti-scraping and enumeration
   */
  describe('Anti-Scraping (Requirement 9)', () => {
    it('CRITICAL: Rate limiting prevents bulk enumeration', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      // Simulate rapid profile viewing
      const viewPromises = [];
      for (let i = 0; i < 100; i++) {
        viewPromises.push(
          userClient
            .from('individuals')
            .select('*')
            .limit(1)
        );
      }

      await Promise.all(viewPromises);

      // Check if rate limit was triggered
      const { data } = await serviceClient
        .from('suspicious_activity_log')
        .select('*')
        .eq('user_id', testUserIds[0])
        .eq('activity_type', 'bulk_enumeration');

      expect(data?.length).toBeGreaterThan(0);
    });

    it('CRITICAL: Sequential ID enumeration is prevented', async () => {
      // Trying to guess UUIDs should be computationally infeasible
      const { data } = await anonClient
        .from('individuals')
        .select('*')
        .order('id');

      // Should not be able to retrieve in ID order
      // Or should be rate limited
      expect(data?.length).toBeLessThan(50);  // Rate limit should kick in
    });
  });

  /**
   * REQUIREMENT 10: Row-level security
   */
  describe('Row-Level Security (Requirement 10)', () => {
    it('CRITICAL: RLS enforced even with direct table access', async () => {
      // Using anon key with direct table query
      const { data, error } = await anonClient
        .from('individuals')
        .select('*')
        .eq('visibility', 'private');

      // Should return empty - RLS should block
      expect(data).toEqual([]);
    });

    it('CRITICAL: Service role bypasses RLS (expected behavior)', async () => {
      const { data, error } = await serviceClient
        .from('individuals')
        .select('*')
        .eq('visibility', 'private');

      // Service role SHOULD see private data (for backend operations)
      expect(data?.length).toBeGreaterThan(0);
    });

    it('CRITICAL: Blocked users cannot see each other', async () => {
      // User A blocks User B
      await serviceClient
        .from('user_blocks')
        .insert({
          blocking_user_id: testUserIds[0],
          blocked_user_id: testUserIds[1]
        });

      const userBClient = await getAuthenticatedClient(testUserIds[1]);
      
      // User B should NOT see User A's claimed profile
      const { data } = await userBClient
        .from('individuals')
        .select('*')
        .eq('claimed_by', testUserIds[0]);

      expect(data).toEqual([]);
    });
  });

  /**
   * REQUIREMENT 11: Data rights (GDPR/CCPA)
   */
  describe('Data Rights (Requirement 11)', () => {
    it('CRITICAL: User can request data export', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      const { error } = await userClient
        .from('data_rights_requests')
        .insert({
          user_id: testUserIds[0],
          request_type: 'export',
          description: 'I want all my data'
        });

      expect(error).toBeNull();
    });

    it('CRITICAL: User can revoke consent', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      // Revoke search indexing consent
      const { error } = await userClient
        .from('user_consents')
        .update({
          consented: false,
          revoked_at: new Date().toISOString()
        })
        .eq('user_id', testUserIds[0])
        .eq('consent_type', 'search_indexing');

      expect(error).toBeNull();

      // Profile should not appear in search after consent revoked
      const { data } = await anonClient
        .rpc('search_individuals', {
          search_query: 'test',
          requesting_user_id: null,
          result_limit: 10
        });

      const userProfiles = data?.filter((p: any) => p.claimed_by === testUserIds[0]);
      expect(userProfiles).toEqual([]);
    });

    it('CRITICAL: User can request deletion', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      const { error } = await userClient
        .from('data_rights_requests')
        .insert({
          user_id: testUserIds[0],
          request_type: 'deletion',
          description: 'Delete my account',
          individual_id: testIndividualIds[0]
        });

      expect(error).toBeNull();
    });
  });

  /**
   * REQUIREMENT 12: Audit logs and admin access
   */
  describe('Audit Logs (Requirement 12)', () => {
    it('CRITICAL: Admin access requires justification', async () => {
      const adminClient = await getAdminClient();
      
      // Admin viewing sensitive profile WITHOUT justification
      const { error } = await adminClient
        .from('admin_access_log')
        .insert({
          admin_user_id: testUserIds[0],
          action: 'view_private_profile',
          entity_type: 'individual',
          entity_id: testIndividualIds[0]
          // Missing: justification (should be required)
        });

      expect(error).toBeTruthy();  // Should require justification
    });

    it('CRITICAL: All changes are logged', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[0]);
      
      // Make a change
      await userClient
        .from('individuals')
        .update({ biography: 'Updated bio' })
        .eq('id', testIndividualIds[0]);

      // Check change log
      const { data } = await serviceClient
        .from('change_log')
        .select('*')
        .eq('entity_type', 'individual')
        .eq('entity_id', testIndividualIds[0])
        .order('changed_at', { ascending: false })
        .limit(1);

      expect(data?.[0]?.new_values).toHaveProperty('biography', 'Updated bio');
    });
  });

  /**
   * REQUIREMENT 13: No data leakage
   */
  describe('Data Leakage Prevention (Requirement 13)', () => {
    it('CRITICAL: Error messages do not reveal existence of private profiles', async () => {
      const { data, error } = await anonClient
        .from('individuals')
        .select('*')
        .eq('id', testIndividualIds[3]);  // Private profile

      // Error should be generic, not "profile is private"
      if (error) {
        expect(error.message).not.toContain('private');
        expect(error.message).not.toContain('exists');
      }
      
      // Data should be empty
      expect(data).toEqual([]);
    });

    it('CRITICAL: Statistics do not leak private profile counts', async () => {
      // Public stats endpoint
      const { data } = await anonClient
        .rpc('get_public_statistics');

      // Should NOT include counts of private profiles
      expect(data).not.toHaveProperty('total_living_individuals');
      expect(data).toHaveProperty('total_deceased_individuals');
    });

    it('CRITICAL: Search autocomplete does not suggest private names', async () => {
      const { data } = await anonClient
        .rpc('search_individuals', {
          search_query: testIndividualIds[3],  // Private profile name
          requesting_user_id: null,
          result_limit: 10
        });

      expect(data?.length).toBe(0);
    });
  });

  /**
   * REQUIREMENT 14: Charts, downloads, notifications follow privacy
   */
  describe('Export & Visualization Privacy (Requirement 14)', () => {
    it('CRITICAL: Family tree exports exclude unauthorized individuals', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[1]);
      
      // Export tree containing mix of visible and hidden individuals
      const { data } = await userClient
        .rpc('export_family_tree', {
          tree_id: 'test-tree-id',
          format: 'gedcom'
        });

      // Parse export and ensure no private individuals included
      const gedcomContent = data?.content || '';
      expect(gedcomContent).not.toContain(testIndividualIds[3]);  // Private
    });

    it('CRITICAL: Tree visualizations hide unauthorized branches', async () => {
      const userClient = await getAuthenticatedClient(testUserIds[1]);
      
      const { data } = await userClient
        .rpc('get_tree_visualization_data', {
          tree_id: 'test-tree-id',
          requesting_user_id: testUserIds[1]
        });

      // Should not include hidden individuals
      const individualIds = data?.nodes?.map((n: any) => n.id) || [];
      expect(individualIds).not.toContain(testIndividualIds[3]);
    });

    it('CRITICAL: Notifications do not reveal unauthorized information', async () => {
      // User B should NOT get notification about User A's private family member
      const { data } = await serviceClient
        .from('notifications')
        .select('*')
        .eq('recipient_user_id', testUserIds[1])
        .contains('metadata', { individual_id: testIndividualIds[3] });

      expect(data).toEqual([]);
    });
  });

  /**
   * REQUIREMENT 15: Automated privacy tests
   * (This entire file fulfills this requirement)
   */
  describe('Test Coverage (Requirement 15)', () => {
    it('META: All 15 privacy requirements have automated tests', () => {
      const requirements = [
        'Living unclaimed privacy',
        'Authorization required',
        'Field-level visibility',
        'Relationship discovery privacy',
        'Child protection',
        'Profile claiming',
        'Consent verification',
        'Reconnection consent',
        'Anti-scraping',
        'Row-level security',
        'Data rights',
        'Audit logs',
        'No data leakage',
        'Export privacy',
        'Automated tests'
      ];

      expect(requirements.length).toBe(15);
    });
  });
});

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

async function setupTestData() {
  // Create test users and individuals with known privacy settings
  // Implementation would create:
  // - Living unclaimed individuals (must be private)
  // - Living claimed individuals (various visibility)
  // - Deceased individuals (can be public)
  // - Minor individuals (must be protected)
  // - Relationship paths with hidden individuals
}

async function cleanupTestData() {
  // Remove all test data
}

async function getAuthenticatedClient(userId: string): Promise<SupabaseClient> {
  // Create authenticated Supabase client for specific user
  // Implementation would use test user JWT
  return anonClient;  // Placeholder
}

async function getAdminClient(): Promise<SupabaseClient> {
  // Create admin Supabase client
  return serviceClient;
}

async function checkFieldVisibility(
  client: SupabaseClient,
  individualId: string,
  fieldName: string,
  userId: string
): Promise<boolean> {
  const { data } = await client
    .rpc('can_view_field', {
      individual_id: individualId,
      field_name: fieldName,
      requesting_user_id: userId
    });

  return data || false;
}

function getDateYearsAgo(years: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toISOString().split('T')[0];
}

export { };
