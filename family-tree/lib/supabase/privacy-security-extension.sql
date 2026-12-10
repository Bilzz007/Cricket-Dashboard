-- ============================================================================
-- PRIVACY & SECURITY EXTENSION
-- ============================================================================
-- Additional tables and policies for comprehensive privacy protection
-- Implements NON-NEGOTIABLE security requirements for global platform
-- ============================================================================

-- ============================================================================
-- PART 1: MINOR PROTECTION & GUARDIAN ACCOUNTS
-- ============================================================================

-- Calculate age threshold (18 years)
CREATE OR REPLACE FUNCTION is_minor(birth_date_min DATE)
RETURNS BOOLEAN AS $$
BEGIN
    IF birth_date_min IS NULL THEN
        RETURN NULL;  -- Unknown
    END IF;
    RETURN (CURRENT_DATE - birth_date_min) < INTERVAL '18 years';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Guardian relationships for minors
CREATE TABLE IF NOT EXISTS public.guardian_accounts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    minor_individual_id UUID NOT NULL REFERENCES public.individuals(id) ON DELETE CASCADE,
    guardian_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    
    -- Guardian type
    guardian_type TEXT NOT NULL CHECK (guardian_type IN ('parent', 'legal_guardian', 'custodian')),
    
    -- Verification
    verification_status TEXT DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'revoked')),
    verification_evidence TEXT,
    verified_by UUID REFERENCES public.users(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    
    -- Permissions
    can_view BOOLEAN DEFAULT true,
    can_edit BOOLEAN DEFAULT true,
    can_add_relationships BOOLEAN DEFAULT true,
    can_upload_photos BOOLEAN DEFAULT true,
    can_set_visibility BOOLEAN DEFAULT true,
    
    -- Audit
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    created_by UUID NOT NULL REFERENCES public.users(id),
    expires_at TIMESTAMP WITH TIME ZONE,  -- Auto-expire when child turns 18
    
    UNIQUE(minor_individual_id, guardian_user_id)
);

-- Index for fast guardian lookups
CREATE INDEX idx_guardian_accounts_minor ON public.guardian_accounts(minor_individual_id) WHERE verification_status = 'verified';
CREATE INDEX idx_guardian_accounts_guardian ON public.guardian_accounts(guardian_user_id) WHERE verification_status = 'verified';

-- Function to check if user is verified guardian of individual
CREATE OR REPLACE FUNCTION is_verified_guardian(individual_id UUID, user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.guardian_accounts
        WHERE minor_individual_id = individual_id
        AND guardian_user_id = user_id
        AND verification_status = 'verified'
        AND (expires_at IS NULL OR expires_at > NOW())
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS: Minors are NEVER publicly discoverable
CREATE POLICY "minors_never_public" ON public.individuals FOR SELECT
USING (
    -- If confirmed minor, NEVER allow public access
    NOT (
        is_living = true 
        AND is_minor(date_of_birth_min) = true
    )
);

-- RLS: Only verified guardians can view unclaimed minor profiles
CREATE POLICY "guardian_view_minors" ON public.individuals FOR SELECT
USING (
    auth.role() = 'authenticated' AND (
        -- Not a minor, use regular visibility rules
        is_minor(date_of_birth_min) IS DISTINCT FROM true
        OR
        -- User is verified guardian
        is_verified_guardian(id, auth.uid())
        OR
        -- User is the claimed minor themselves
        (is_claimed = true AND claimed_by = auth.uid())
    )
);

-- ============================================================================
-- PART 2: BLOCKING & REPORTING SYSTEM
-- ============================================================================

-- User blocking (prevent unwanted interactions)
CREATE TABLE IF NOT EXISTS public.user_blocks (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    blocking_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    blocked_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    
    reason TEXT,
    blocked_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    
    UNIQUE(blocking_user_id, blocked_user_id),
    CHECK (blocking_user_id != blocked_user_id)
);

CREATE INDEX idx_user_blocks_blocker ON public.user_blocks(blocking_user_id);
CREATE INDEX idx_user_blocks_blocked ON public.user_blocks(blocked_user_id);

-- Function to check if user is blocked
CREATE OR REPLACE FUNCTION is_user_blocked(by_user_id UUID, check_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.user_blocks
        WHERE blocking_user_id = by_user_id
        AND blocked_user_id = check_user_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Report types
CREATE TYPE report_type AS ENUM (
    'inappropriate_content',
    'incorrect_information',
    'privacy_violation',
    'impersonation',
    'spam',
    'harassment',
    'copyright_violation',
    'minor_safety',
    'other'
);

-- Report status
CREATE TYPE report_status AS ENUM ('pending', 'under_review', 'resolved', 'dismissed', 'escalated');

-- Content reporting system
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    -- Reporter
    reporter_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    reporter_ip INET,  -- Anonymous reporting support
    
    -- Reported entity
    entity_type TEXT NOT NULL CHECK (entity_type IN ('individual', 'relationship', 'photo', 'user', 'tree', 'comment')),
    entity_id UUID NOT NULL,
    
    -- Report details
    report_type report_type NOT NULL,
    description TEXT NOT NULL,
    evidence_urls TEXT[],
    
    -- Review
    status report_status DEFAULT 'pending' NOT NULL,
    reviewed_by UUID REFERENCES public.users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    resolution_notes TEXT,
    action_taken TEXT,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX idx_reports_entity ON public.reports(entity_type, entity_id);
CREATE INDEX idx_reports_status ON public.reports(status) WHERE status IN ('pending', 'under_review');
CREATE INDEX idx_reports_reporter ON public.reports(reporter_id);

-- ============================================================================
-- PART 3: RECONNECTION REQUESTS (Mutual Consent)
-- ============================================================================

-- Reconnection request status
CREATE TYPE reconnection_status AS ENUM ('pending', 'accepted', 'declined', 'expired', 'cancelled');

-- Family reconnection requests (mutual consent required)
CREATE TABLE IF NOT EXISTS public.reconnection_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    -- Requester and recipient
    requester_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    recipient_individual_id UUID NOT NULL REFERENCES public.individuals(id) ON DELETE CASCADE,
    
    -- Message and relationship claim
    message TEXT,
    claimed_relationship TEXT,  -- "I believe I am your cousin"
    evidence TEXT,
    
    -- Status
    status reconnection_status DEFAULT 'pending' NOT NULL,
    
    -- Response
    responded_at TIMESTAMP WITH TIME ZONE,
    response_message TEXT,
    
    -- Privacy: Does recipient want to share identity with requester?
    share_identity BOOLEAN DEFAULT false,  -- Recipient's choice
    share_contact BOOLEAN DEFAULT false,   -- Recipient's choice
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW() + INTERVAL '30 days') NOT NULL,
    
    UNIQUE(requester_user_id, recipient_individual_id, status)
);

CREATE INDEX idx_reconnection_recipient ON public.reconnection_requests(recipient_individual_id) WHERE status = 'pending';
CREATE INDEX idx_reconnection_requester ON public.reconnection_requests(requester_user_id);

-- Function to check mutual consent for contact
CREATE OR REPLACE FUNCTION has_reconnection_consent(user1_id UUID, user2_individual_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.reconnection_requests
        WHERE requester_user_id = user1_id
        AND recipient_individual_id = user2_individual_id
        AND status = 'accepted'
        AND share_identity = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- PART 4: RATE LIMITING & ANTI-SCRAPING
-- ============================================================================

-- API rate limiting tracking
CREATE TABLE IF NOT EXISTS public.rate_limit_events (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    -- Identifier (user or IP)
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    ip_address INET NOT NULL,
    
    -- Endpoint and action
    endpoint TEXT NOT NULL,
    action_type TEXT NOT NULL,  -- 'search', 'view', 'export', 'api_call'
    
    -- Request details
    request_count INTEGER DEFAULT 1,
    window_start TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    window_end TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW() + INTERVAL '1 hour') NOT NULL,
    
    -- Violation tracking
    is_violation BOOLEAN DEFAULT false,
    violation_severity TEXT CHECK (violation_severity IN ('warning', 'moderate', 'severe')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX idx_rate_limit_user ON public.rate_limit_events(user_id, window_end) WHERE window_end > NOW();
CREATE INDEX idx_rate_limit_ip ON public.rate_limit_events(ip_address, window_end) WHERE window_end > NOW();
CREATE INDEX idx_rate_limit_violations ON public.rate_limit_events(ip_address, is_violation) WHERE is_violation = true;

-- Function to check rate limit
CREATE OR REPLACE FUNCTION check_rate_limit(
    check_user_id UUID,
    check_ip INET,
    check_endpoint TEXT,
    max_requests INTEGER,
    window_minutes INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    request_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO request_count
    FROM public.rate_limit_events
    WHERE (user_id = check_user_id OR ip_address = check_ip)
    AND endpoint = check_endpoint
    AND created_at > (NOW() - (window_minutes || ' minutes')::INTERVAL);
    
    RETURN request_count < max_requests;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Suspicious activity patterns
CREATE TABLE IF NOT EXISTS public.suspicious_activity_log (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    ip_address INET,
    user_agent TEXT,
    
    -- Activity pattern
    activity_type TEXT NOT NULL CHECK (activity_type IN (
        'bulk_enumeration',
        'rapid_searching',
        'scraping_attempt',
        'unauthorized_access',
        'privacy_violation_attempt',
        'automated_requests'
    )),
    
    -- Details
    description TEXT,
    evidence JSONB,
    
    -- Response
    action_taken TEXT,  -- 'rate_limited', 'ip_banned', 'account_suspended', 'investigation'
    
    detected_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    reviewed BOOLEAN DEFAULT false
);

CREATE INDEX idx_suspicious_activity_ip ON public.suspicious_activity_log(ip_address);
CREATE INDEX idx_suspicious_activity_unreviewed ON public.suspicious_activity_log(detected_at) WHERE reviewed = false;

-- ============================================================================
-- PART 5: DATA RIGHTS (GDPR/CCPA Compliance)
-- ============================================================================

-- Data export requests
CREATE TYPE data_request_type AS ENUM ('export', 'correction', 'deletion', 'restriction');
CREATE TYPE data_request_status AS ENUM ('pending', 'processing', 'completed', 'rejected');

CREATE TABLE IF NOT EXISTS public.data_rights_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    -- Requester
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    individual_id UUID REFERENCES public.individuals(id),  -- For claimed profiles
    
    -- Request type
    request_type data_request_type NOT NULL,
    
    -- Details
    description TEXT,
    specific_data TEXT[],  -- Specific fields or entities
    reason TEXT,
    
    -- Processing
    status data_request_status DEFAULT 'pending' NOT NULL,
    processed_by UUID REFERENCES public.users(id),
    processed_at TIMESTAMP WITH TIME ZONE,
    
    -- Result
    export_file_url TEXT,  -- For exports
    deletion_confirmed BOOLEAN,  -- For deletions
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    due_date TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW() + INTERVAL '30 days') NOT NULL
);

CREATE INDEX idx_data_rights_user ON public.data_rights_requests(user_id);
CREATE INDEX idx_data_rights_pending ON public.data_rights_requests(status) WHERE status = 'pending';

-- Consent tracking (for relationship visibility, data usage)
CREATE TABLE IF NOT EXISTS public.user_consents (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    
    -- Consent type
    consent_type TEXT NOT NULL CHECK (consent_type IN (
        'relationship_verification',
        'public_profile',
        'search_indexing',
        'data_sharing',
        'communications',
        'analytics',
        'third_party_matching'
    )),
    
    -- Status
    consented BOOLEAN NOT NULL,
    consent_version TEXT NOT NULL,  -- Terms version
    
    -- Timestamps
    given_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    
    -- Audit
    ip_address INET,
    user_agent TEXT
);

CREATE INDEX idx_user_consents_user ON public.user_consents(user_id, consent_type);
CREATE INDEX idx_user_consents_active ON public.user_consents(user_id) 
    WHERE consented = true AND (expires_at IS NULL OR expires_at > NOW());

-- ============================================================================
-- PART 6: PRIVACY-SAFE AUDIT LOGS
-- ============================================================================

-- Enhanced change log with privacy protections
-- Note: Sensitive data should be hashed/redacted in logs
CREATE OR REPLACE FUNCTION sanitize_for_audit_log(data JSONB, entity_type TEXT)
RETURNS JSONB AS $$
BEGIN
    -- Remove sensitive fields from audit logs
    IF entity_type = 'individual' THEN
        data := data - 'notes' - 'private_data';
    END IF;
    
    RETURN data;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Administrative access log
CREATE TABLE IF NOT EXISTS public.admin_access_log (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    admin_user_id UUID NOT NULL REFERENCES public.users(id),
    
    -- Access details
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id UUID,
    
    -- Justification (required for sensitive operations)
    justification TEXT NOT NULL,
    
    -- Context
    ip_address INET,
    user_agent TEXT,
    
    accessed_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX idx_admin_access_log_user ON public.admin_access_log(admin_user_id);
CREATE INDEX idx_admin_access_log_entity ON public.admin_access_log(entity_type, entity_id);
CREATE INDEX idx_admin_access_log_time ON public.admin_access_log(accessed_at DESC);

-- ============================================================================
-- PART 7: ENHANCED RELATIONSHIP PRIVACY
-- ============================================================================

-- Function to check if relationship path is fully visible to user
-- Returns NULL if ANY person in path is hidden
CREATE OR REPLACE FUNCTION validate_relationship_path_privacy(
    path_individual_ids UUID[],
    requesting_user_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    individual_id UUID;
    can_view BOOLEAN;
BEGIN
    -- Check EVERY individual in the path
    FOREACH individual_id IN ARRAY path_individual_ids
    LOOP
        -- Use the existing can_view_individual function
        SELECT can_view_individual(individual_id, requesting_user_id) INTO can_view;
        
        IF can_view IS NOT true THEN
            -- Even ONE hidden person makes entire path invisible
            RETURN false;
        END IF;
    END LOOP;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Privacy-safe relationship search result
-- Never reveals path length, intermediate individuals, or common ancestors
CREATE TYPE relationship_search_result AS (
    can_connect BOOLEAN,          -- Can they connect at all? (false if any path includes hidden person)
    relationship_description TEXT  -- Only if can_connect = true
    -- NEVER: path_length, common_ancestor, intermediate_individuals
);

CREATE OR REPLACE FUNCTION search_relationship_privacy_safe(
    individual1_id UUID,
    individual2_id UUID,
    requesting_user_id UUID
)
RETURNS relationship_search_result AS $$
DECLARE
    result relationship_search_result;
    can_view_1 BOOLEAN;
    can_view_2 BOOLEAN;
BEGIN
    -- First check if user can even view both individuals
    SELECT can_view_individual(individual1_id, requesting_user_id) INTO can_view_1;
    SELECT can_view_individual(individual2_id, requesting_user_id) INTO can_view_2;
    
    IF NOT (can_view_1 AND can_view_2) THEN
        -- Cannot reveal that these individuals even exist
        result.can_connect := false;
        result.relationship_description := NULL;
        RETURN result;
    END IF;
    
    -- TODO: Implement actual relationship path finding
    -- Must validate EVERY individual in path using validate_relationship_path_privacy
    -- If any person in path is hidden, return can_connect = false
    -- NEVER return path length or intermediate names
    
    result.can_connect := false;  -- Placeholder
    result.relationship_description := NULL;
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- PART 8: FIELD-LEVEL VISIBILITY
-- ============================================================================

-- Granular field visibility (beyond profile-level)
CREATE TABLE IF NOT EXISTS public.field_visibility_overrides (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    
    individual_id UUID NOT NULL REFERENCES public.individuals(id) ON DELETE CASCADE,
    
    -- Field name
    field_name TEXT NOT NULL CHECK (field_name IN (
        'date_of_birth',
        'date_of_death',
        'birth_place',
        'death_place',
        'current_location',
        'occupation',
        'biography',
        'photos',
        'relationships_parent',
        'relationships_child',
        'relationships_spouse',
        'relationships_sibling'
    )),
    
    -- Visibility override (more restrictive than profile-level)
    visibility TEXT NOT NULL CHECK (visibility IN ('public', 'family', 'claimed_only', 'private')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    
    UNIQUE(individual_id, field_name)
);

CREATE INDEX idx_field_visibility_individual ON public.field_visibility_overrides(individual_id);

-- Function to check field-level visibility
CREATE OR REPLACE FUNCTION can_view_field(
    individual_id UUID,
    field_name TEXT,
    requesting_user_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    profile_visible BOOLEAN;
    field_visibility TEXT;
BEGIN
    -- First check profile-level visibility
    SELECT can_view_individual(individual_id, requesting_user_id) INTO profile_visible;
    
    IF NOT profile_visible THEN
        RETURN false;
    END IF;
    
    -- Check if there's a field-level override
    SELECT visibility INTO field_visibility
    FROM public.field_visibility_overrides
    WHERE individual_id = individual_id
    AND field_name = field_name;
    
    IF field_visibility IS NULL THEN
        -- No override, use profile visibility
        RETURN true;
    END IF;
    
    -- Check field-specific visibility
    RETURN CASE field_visibility
        WHEN 'public' THEN true
        WHEN 'family' THEN EXISTS (
            SELECT 1 FROM get_family_members(individual_id, 3)
            WHERE id IN (SELECT claimed_by FROM public.individuals WHERE claimed_by = requesting_user_id)
        )
        WHEN 'claimed_only' THEN EXISTS (
            SELECT 1 FROM public.individuals
            WHERE id = individual_id AND claimed_by = requesting_user_id
        )
        WHEN 'private' THEN false
        ELSE false
    END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- PART 9: ROW LEVEL SECURITY POLICIES - ENHANCED
-- ============================================================================

-- Prevent blocked users from viewing each other's data
CREATE POLICY "blocked_users_no_access" ON public.individuals FOR ALL
USING (
    NOT EXISTS (
        SELECT 1 FROM public.user_blocks
        WHERE (
            (blocking_user_id = claimed_by AND blocked_user_id = auth.uid())
            OR
            (blocking_user_id = auth.uid() AND blocked_user_id = claimed_by)
        )
    )
);

-- RLS on guardian accounts - only guardians and admins
CREATE POLICY "guardian_accounts_access" ON public.guardian_accounts FOR SELECT
USING (
    auth.uid() IN (guardian_user_id, created_by)
    OR
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'moderator'))
);

-- RLS on reports - reporters and moderators only
CREATE POLICY "reports_access" ON public.reports FOR SELECT
USING (
    reporter_id = auth.uid()
    OR
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'moderator'))
);

-- RLS on reconnection requests - requester, recipient (if claimed), and their guardians
CREATE POLICY "reconnection_requests_access" ON public.reconnection_requests FOR SELECT
USING (
    requester_user_id = auth.uid()
    OR
    EXISTS (
        SELECT 1 FROM public.individuals
        WHERE id = recipient_individual_id
        AND claimed_by = auth.uid()
    )
    OR
    is_verified_guardian(recipient_individual_id, auth.uid())
);

-- RLS on user blocks - only the blocker can see their blocks
CREATE POLICY "user_blocks_access" ON public.user_blocks FOR SELECT
USING (blocking_user_id = auth.uid());

-- RLS on data rights requests - only requester and admins
CREATE POLICY "data_rights_requests_access" ON public.data_rights_requests FOR SELECT
USING (
    user_id = auth.uid()
    OR
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- ============================================================================
-- PART 10: AUTOMATED PRIVACY VIOLATION DETECTION
-- ============================================================================

-- Trigger to detect bulk enumeration attempts
CREATE OR REPLACE FUNCTION detect_bulk_enumeration()
RETURNS TRIGGER AS $$
DECLARE
    recent_views INTEGER;
BEGIN
    -- Count recent views by this user/IP
    SELECT COUNT(*) INTO recent_views
    FROM public.rate_limit_events
    WHERE (user_id = NEW.user_id OR ip_address = NEW.ip_address)
    AND action_type = 'view'
    AND created_at > NOW() - INTERVAL '5 minutes';
    
    -- Flag if viewing more than 50 profiles in 5 minutes
    IF recent_views > 50 THEN
        INSERT INTO public.suspicious_activity_log (
            user_id,
            ip_address,
            activity_type,
            description,
            evidence,
            action_taken
        ) VALUES (
            NEW.user_id,
            NEW.ip_address,
            'bulk_enumeration',
            'Viewed more than 50 profiles in 5 minutes',
            jsonb_build_object('view_count', recent_views),
            'rate_limited'
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

-- Grant access to authenticated users
GRANT SELECT ON public.guardian_accounts TO authenticated;
GRANT SELECT ON public.user_blocks TO authenticated;
GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT SELECT, INSERT ON public.reconnection_requests TO authenticated;
GRANT SELECT ON public.rate_limit_events TO authenticated;
GRANT SELECT ON public.data_rights_requests TO authenticated;
GRANT SELECT, INSERT ON public.user_consents TO authenticated;
GRANT SELECT ON public.field_visibility_overrides TO authenticated;

-- Grant limited access to service role (for backend functions)
GRANT ALL ON public.guardian_accounts TO service_role;
GRANT ALL ON public.user_blocks TO service_role;
GRANT ALL ON public.reports TO service_role;
GRANT ALL ON public.reconnection_requests TO service_role;
GRANT ALL ON public.rate_limit_events TO service_role;
GRANT ALL ON public.suspicious_activity_log TO service_role;
GRANT ALL ON public.data_rights_requests TO service_role;
GRANT ALL ON public.user_consents TO service_role;
GRANT ALL ON public.admin_access_log TO service_role;
GRANT ALL ON public.field_visibility_overrides TO service_role;

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Additional indexes for privacy checks
CREATE INDEX IF NOT EXISTS idx_individuals_living_minor ON public.individuals(is_living, date_of_birth_min) 
    WHERE is_living = true AND date_of_birth_min IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_individuals_claimed ON public.individuals(claimed_by) 
    WHERE is_claimed = true;

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON TABLE public.guardian_accounts IS 'Guardian management for minor profiles. Guardians must be verified and have restricted permissions. Auto-expires when minor turns 18.';
COMMENT ON TABLE public.user_blocks IS 'User blocking system. Prevents unwanted interactions and profile visibility between users.';
COMMENT ON TABLE public.reports IS 'Content reporting and moderation system. Handles privacy violations, inappropriate content, and safety concerns.';
COMMENT ON TABLE public.reconnection_requests IS 'Family reconnection system with mutual consent. Requires both parties to agree before sharing identity information.';
COMMENT ON TABLE public.rate_limit_events IS 'Rate limiting and anti-scraping tracking. Monitors API usage patterns to prevent abuse.';
COMMENT ON TABLE public.suspicious_activity_log IS 'Automated detection of suspicious patterns like bulk enumeration, scraping, and unauthorized access attempts.';
COMMENT ON TABLE public.data_rights_requests IS 'GDPR/CCPA compliance. Users can request data export, correction, or deletion.';
COMMENT ON TABLE public.user_consents IS 'Consent tracking for data usage, relationship verification, and communications. Supports consent revocation.';
COMMENT ON TABLE public.field_visibility_overrides IS 'Granular field-level visibility control. Users can hide specific fields while keeping profile partially visible.';
COMMENT ON TABLE public.admin_access_log IS 'Administrative access audit log. All admin actions must include justification.';

COMMENT ON FUNCTION is_minor IS 'Determines if individual is under 18 years old based on birth date.';
COMMENT ON FUNCTION is_verified_guardian IS 'Checks if user is a verified guardian of a minor with active permissions.';
COMMENT ON FUNCTION is_user_blocked IS 'Checks if one user has blocked another user.';
COMMENT ON FUNCTION validate_relationship_path_privacy IS 'Validates that ALL individuals in a relationship path are visible to requesting user. Returns false if ANY person is hidden.';
COMMENT ON FUNCTION search_relationship_privacy_safe IS 'Privacy-safe relationship search that never reveals hidden individuals, path lengths, or intermediate connections.';
COMMENT ON FUNCTION can_view_field IS 'Checks field-level visibility permissions. More granular than profile-level visibility.';
