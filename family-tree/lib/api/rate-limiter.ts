/**
 * RATE LIMITING SYSTEM
 * 
 * Prevents bulk enumeration, scraping, and abuse
 */

interface RateLimitConfig {
  windowMs: number;      // Time window in milliseconds
  maxRequests: number;   // Max requests per window
  keyPrefix: string;     // Redis key prefix
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  attempted: number;
}

// Rate limit configurations for different endpoints
const RATE_LIMITS: Record<string, RateLimitConfig> = {
  'search': {
    windowMs: 60 * 1000,  // 1 minute
    maxRequests: 20,       // 20 searches per minute
    keyPrefix: 'rl:search'
  },
  'view': {
    windowMs: 60 * 1000,  // 1 minute
    maxRequests: 100,      // 100 profile views per minute
    keyPrefix: 'rl:view'
  },
  'export': {
    windowMs: 60 * 60 * 1000,  // 1 hour
    maxRequests: 5,             // 5 exports per hour
    keyPrefix: 'rl:export'
  },
  'api': {
    windowMs: 60 * 1000,  // 1 minute
    maxRequests: 60,       // 60 API calls per minute
    keyPrefix: 'rl:api'
  },
  'default': {
    windowMs: 60 * 1000,
    maxRequests: 100,
    keyPrefix: 'rl:default'
  }
};

/**
 * Check rate limit
 */
export async function rateLimit(
  ipAddress: string,
  userId: string | null,
  endpoint: string
): Promise<RateLimitResult> {
  // Determine endpoint type
  const endpointType = getEndpointType(endpoint);
  const config = RATE_LIMITS[endpointType] || RATE_LIMITS.default;

  // Create unique key (prefer user ID, fallback to IP)
  const identifier = userId || ipAddress;
  const key = `${config.keyPrefix}:${identifier}`;

  // In production, use Redis
  // For now, use in-memory store (will be replaced with Redis)
  const result = await checkRateLimitInMemory(key, config);

  // Log if threshold exceeded
  if (!result.allowed) {
    console.warn('Rate limit exceeded:', {
      identifier,
      endpoint: endpointType,
      attempted: result.attempted,
      limit: config.maxRequests
    });
  }

  return result;
}

/**
 * Determine endpoint type from path
 */
function getEndpointType(path: string): string {
  if (path.includes('/api/search')) return 'search';
  if (path.includes('/api/individuals/')) return 'view';
  if (path.includes('/api/export')) return 'export';
  if (path.startsWith('/api/')) return 'api';
  return 'default';
}

/**
 * In-memory rate limiter (replace with Redis in production)
 */
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

async function checkRateLimitInMemory(
  key: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  // Clean up expired entries periodically
  if (Math.random() < 0.01) {  // 1% chance
    cleanupExpiredEntries();
  }

  if (!entry || entry.resetAt < now) {
    // No entry or expired - create new window
    const resetAt = now + config.windowMs;
    rateLimitStore.set(key, { count: 1, resetAt });

    return {
      allowed: true,
      remaining: config.maxRequests - 1,
      resetAt: new Date(resetAt),
      attempted: 1
    };
  }

  // Increment counter
  entry.count++;
  const allowed = entry.count <= config.maxRequests;

  return {
    allowed,
    remaining: Math.max(0, config.maxRequests - entry.count),
    resetAt: new Date(entry.resetAt),
    attempted: entry.count
  };
}

function cleanupExpiredEntries(): void {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt < now) {
      rateLimitStore.delete(key);
    }
  }
}

/**
 * Check if IP/user is currently rate limited
 */
export async function isRateLimited(
  identifier: string,
  endpointType: string
): Promise<boolean> {
  const config = RATE_LIMITS[endpointType] || RATE_LIMITS.default;
  const key = `${config.keyPrefix}:${identifier}`;
  const entry = rateLimitStore.get(key);

  if (!entry) return false;
  
  const now = Date.now();
  if (entry.resetAt < now) return false;

  return entry.count >= config.maxRequests;
}
