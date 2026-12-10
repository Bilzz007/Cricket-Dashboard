/**
 * API AUTHORIZATION MIDDLEWARE
 * 
 * REQUIREMENT 10: Server-side authorization checks on every request
 * 
 * This middleware enforces privacy and security at the API level,
 * complementing database-level Row-Level Security (RLS).
 * 
 * CRITICAL: All API routes MUST pass through this middleware
 */

import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from './rate-limiter';
import { detectSuspiciousActivity } from './security-monitor';

export interface AuthContext {
  userId: string | null;
  userRole: 'admin' | 'moderator' | 'verified_user' | 'user' | 'restricted' | null;
  ipAddress: string;
  userAgent: string;
  claimedIndividualIds: string[];
  guardianOfMinorIds: string[];
}

export interface AuthorizationResult {
  authorized: boolean;
  reason?: string;
  action?: 'rate_limit' | 'block' | 'require_auth' | 'insufficient_permissions';
}

/**
 * Main authorization middleware
 */
export async function authorizeRequest(
  request: NextRequest,
  requiredPermission?: string
): Promise<{ authorized: boolean; context?: AuthContext; response?: NextResponse }> {
  // Extract request metadata
  const ipAddress = request.ip || request.headers.get('x-forwarded-for') || 'unknown';
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const path = request.nextUrl.pathname;
  
  // Create Supabase client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name) => request.cookies.get(name)?.value,
        set: () => {}, // Not needed for read-only operations
        remove: () => {}
      }
    }
  );

  // Get authenticated user
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  // Build auth context
  const context: AuthContext = {
    userId: user?.id || null,
    userRole: null,
    ipAddress,
    userAgent,
    claimedIndividualIds: [],
    guardianOfMinorIds: []
  };

  // Check rate limits FIRST (before expensive DB queries)
  const rateLimitResult = await rateLimit(ipAddress, user?.id || null, path);
  if (!rateLimitResult.allowed) {
    // Log suspicious activity
    await detectSuspiciousActivity({
      userId: user?.id || null,
      ipAddress,
      activityType: 'rapid_requests',
      details: { path, attemptedRequests: rateLimitResult.attempted }
    });

    return {
      authorized: false,
      response: NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    };
  }

  // If authentication required
  if (requiredPermission && !user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    };
  }

  // Load user context if authenticated
  if (user) {
    // Get user role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single();
    
    context.userRole = roleData?.role || 'user';

    // Get claimed individual IDs
    const { data: claimedData } = await supabase
      .from('individuals')
      .select('id')
      .eq('claimed_by', user.id);
    
    context.claimedIndividualIds = claimedData?.map(ind => ind.id) || [];

    // Get guardian relationships
    const { data: guardianData } = await supabase
      .from('guardian_accounts')
      .select('minor_individual_id')
      .eq('guardian_user_id', user.id)
      .eq('verification_status', 'verified');
    
    context.guardianOfMinorIds = guardianData?.map(g => g.minor_individual_id) || [];

    // Check if user is restricted
    if (context.userRole === 'restricted') {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: 'Account restricted. Please contact support.' },
          { status: 403 }
        )
      };
    }
  }

  // Check specific permissions
  if (requiredPermission) {
    const hasPermission = await checkPermission(context, requiredPermission);
    if (!hasPermission) {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: 'Insufficient permissions' },
          { status: 403 }
        )
      };
    }
  }

  return {
    authorized: true,
    context
  };
}

/**
 * Check if user has specific permission
 */
async function checkPermission(context: AuthContext, permission: string): Promise<boolean> {
  switch (permission) {
    case 'admin':
      return context.userRole === 'admin';
    
    case 'moderator':
      return context.userRole === 'admin' || context.userRole === 'moderator';
    
    case 'verified':
      return ['admin', 'moderator', 'verified_user'].includes(context.userRole || '');
    
    default:
      return true;
  }
}

/**
 * Authorize access to specific individual profile
 */
export async function authorizeIndividualAccess(
  individualId: string,
  context: AuthContext,
  action: 'view' | 'edit' | 'delete'
): Promise<AuthorizationResult> {
  // Create Supabase client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        get: () => undefined,
        set: () => {},
        remove: () => {}
      }
    }
  );

  // Get individual
  const { data: individual, error } = await supabase
    .from('individuals')
    .select('*')
    .eq('id', individualId)
    .single();

  if (error || !individual) {
    return {
      authorized: false,
      reason: 'Individual not found'
    };
  }

  // Check if user is blocked from viewing this individual
  if (individual.claimed_by && context.userId) {
    const { data: blocked } = await supabase
      .from('user_blocks')
      .select('id')
      .or(`blocking_user_id.eq.${individual.claimed_by},blocked_user_id.eq.${context.userId}`)
      .or(`blocking_user_id.eq.${context.userId},blocked_user_id.eq.${individual.claimed_by}`)
      .limit(1);

    if (blocked && blocked.length > 0) {
      return {
        authorized: false,
        reason: 'Access blocked',
        action: 'block'
      };
    }
  }

  switch (action) {
    case 'view':
      return await authorizeView(individual, context, supabase);
    
    case 'edit':
      return await authorizeEdit(individual, context, supabase);
    
    case 'delete':
      return await authorizeDelete(individual, context, supabase);
    
    default:
      return { authorized: false, reason: 'Invalid action' };
  }
}

/**
 * Authorize viewing individual
 */
async function authorizeView(
  individual: any,
  context: AuthContext,
  supabase: any
): Promise<AuthorizationResult> {
  // Admin and moderator can view everything
  if (context.userRole === 'admin' || context.userRole === 'moderator') {
    return { authorized: true };
  }

  // User can view their own claimed profiles
  if (individual.claimed_by === context.userId) {
    return { authorized: true };
  }

  // Guardian can view minor profiles
  if (context.guardianOfMinorIds.includes(individual.id)) {
    return { authorized: true };
  }

  // Check visibility settings
  if (individual.visibility === 'public') {
    // CRITICAL: Living unclaimed can NEVER be public
    if (individual.is_living && !individual.is_claimed) {
      return {
        authorized: false,
        reason: 'Living unclaimed profiles are private'
      };
    }

    // CRITICAL: Minors can NEVER be public
    const isMinor = await checkIsMinor(individual.date_of_birth_min);
    if (isMinor) {
      return {
        authorized: false,
        reason: 'Minor profiles are protected'
      };
    }

    return { authorized: true };
  }

  if (individual.visibility === 'family') {
    // Check if user is family member (within N degrees)
    if (context.userId) {
      const isFamily = await checkIsFamilyMember(
        context.claimedIndividualIds,
        individual.id,
        supabase
      );
      
      if (isFamily) {
        return { authorized: true };
      }
    }
  }

  // Default: not authorized
  return {
    authorized: false,
    reason: 'Insufficient permissions to view this profile'
  };
}

/**
 * Authorize editing individual
 */
async function authorizeEdit(
  individual: any,
  context: AuthContext,
  supabase: any
): Promise<AuthorizationResult> {
  // Must be authenticated
  if (!context.userId) {
    return {
      authorized: false,
      reason: 'Authentication required',
      action: 'require_auth'
    };
  }

  // Admin can edit everything
  if (context.userRole === 'admin') {
    return { authorized: true };
  }

  // User can edit their own claimed profile
  if (individual.claimed_by === context.userId) {
    return { authorized: true };
  }

  // Verified guardian can edit minor profile
  if (context.guardianOfMinorIds.includes(individual.id)) {
    // Check guardian permissions
    const { data: guardian } = await supabase
      .from('guardian_accounts')
      .select('can_edit')
      .eq('minor_individual_id', individual.id)
      .eq('guardian_user_id', context.userId)
      .single();

    if (guardian?.can_edit) {
      return { authorized: true };
    }
  }

  // Creator can edit unclaimed profiles they created
  if (individual.created_by === context.userId && !individual.is_claimed) {
    return { authorized: true };
  }

  return {
    authorized: false,
    reason: 'You do not have permission to edit this profile'
  };
}

/**
 * Authorize deletion
 */
async function authorizeDelete(
  individual: any,
  context: AuthContext,
  supabase: any
): Promise<AuthorizationResult> {
  // Only admin can delete
  if (context.userRole === 'admin') {
    return { authorized: true };
  }

  // User can delete their own claimed profile (with confirmation)
  if (individual.claimed_by === context.userId) {
    return { authorized: true };
  }

  return {
    authorized: false,
    reason: 'Only administrators can delete profiles',
    action: 'insufficient_permissions'
  };
}

/**
 * Authorize relationship creation
 */
export async function authorizeRelationshipCreation(
  fromIndividualId: string,
  toIndividualId: string,
  relationshipType: string,
  context: AuthContext
): Promise<AuthorizationResult> {
  // Must be authenticated
  if (!context.userId) {
    return {
      authorized: false,
      reason: 'Authentication required',
      action: 'require_auth'
    };
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        get: () => undefined,
        set: () => {},
        remove: () => {}
      }
    }
  );

  // Get both individuals
  const { data: individuals } = await supabase
    .from('individuals')
    .select('*')
    .in('id', [fromIndividualId, toIndividualId]);

  if (!individuals || individuals.length !== 2) {
    return {
      authorized: false,
      reason: 'One or both individuals not found'
    };
  }

  const fromIndividual = individuals.find(i => i.id === fromIndividualId);
  const toIndividual = individuals.find(i => i.id === toIndividualId);

  // Check if user can propose relationships for these individuals
  const canProposeFrom = 
    fromIndividual.claimed_by === context.userId ||
    fromIndividual.created_by === context.userId ||
    context.guardianOfMinorIds.includes(fromIndividual.id) ||
    context.userRole === 'admin';

  const canProposeTo =
    toIndividual.claimed_by === context.userId ||
    toIndividual.created_by === context.userId ||
    context.guardianOfMinorIds.includes(toIndividual.id) ||
    context.userRole === 'admin';

  if (!canProposeFrom && !canProposeTo) {
    return {
      authorized: false,
      reason: 'You do not have permission to propose this relationship'
    };
  }

  // If either individual is claimed, relationship must be proposed (not verified)
  if (fromIndividual.is_claimed || toIndividual.is_claimed) {
    // Relationship will be created as 'proposed' status
    // Requiring verification from claimed profile owner
  }

  return { authorized: true };
}

/**
 * Check if date indicates minor (under 18)
 */
async function checkIsMinor(birthDate: string | null): Promise<boolean> {
  if (!birthDate) return false;
  
  const birth = new Date(birthDate);
  const today = new Date();
  const age = today.getFullYear() - birth.getFullYear();
  
  return age < 18;
}

/**
 * Check if user is family member of individual
 */
async function checkIsFamilyMember(
  userIndividualIds: string[],
  targetIndividualId: string,
  supabase: any,
  maxDegrees: number = 3
): Promise<boolean> {
  if (userIndividualIds.length === 0) return false;
  
  // Use recursive query to find relationship within N degrees
  // Simplified implementation - full version would use graph traversal
  
  const { data, error } = await supabase
    .rpc('check_family_relationship', {
      individual_ids: userIndividualIds,
      target_id: targetIndividualId,
      max_degrees: maxDegrees
    });

  return data || false;
}

/**
 * Log authorization attempt
 */
export async function logAuthorizationAttempt(
  context: AuthContext,
  resource: string,
  action: string,
  authorized: boolean,
  reason?: string
): Promise<void> {
  // Log to security audit system
  console.log('Authorization attempt:', {
    userId: context.userId,
    ipAddress: context.ipAddress,
    resource,
    action,
    authorized,
    reason,
    timestamp: new Date().toISOString()
  });

  // If unauthorized attempt on sensitive resource, flag for review
  if (!authorized && ['admin', 'sensitive', 'private'].includes(resource)) {
    await detectSuspiciousActivity({
      userId: context.userId,
      ipAddress: context.ipAddress,
      activityType: 'unauthorized_access',
      details: { resource, action, reason }
    });
  }
}

/**
 * Middleware wrapper for Next.js API routes
 */
export function withAuthorization(
  handler: (req: NextRequest, context: AuthContext) => Promise<NextResponse>,
  options: {
    requiredPermission?: string;
    requiredAuth?: boolean;
  } = {}
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const { authorized, context, response } = await authorizeRequest(
      req,
      options.requiredPermission
    );

    if (!authorized || !context) {
      return response!;
    }

    if (options.requiredAuth && !context.userId) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    return handler(req, context);
  };
}
