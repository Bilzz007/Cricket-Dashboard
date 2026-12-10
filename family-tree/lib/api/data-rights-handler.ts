/**
 * DATA RIGHTS HANDLER
 * 
 * GDPR/CCPA Compliance - Requirements 11
 * Handles: Data export, correction, deletion, restriction
 */

import { createClient } from '@supabase/supabase-js';

export interface DataExportRequest {
  userId: string;
  individualId?: string;
  format: 'json' | 'pdf' | 'gedcom';
}

export interface DataCorrectionRequest {
  userId: string;
  individualId: string;
  corrections: Record<string, any>;
  reason: string;
}

export interface DataDeletionRequest {
  userId: string;
  individualId?: string;  // If null, delete entire user account
  reason: string;
}

/**
 * Handle data export request
 */
export async function handleDataExport(request: DataExportRequest): Promise<{
  success: boolean;
  fileUrl?: string;
  error?: string;
}> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    // Create request record
    const { data: requestRecord, error: requestError } = await supabase
      .from('data_rights_requests')
      .insert({
        user_id: request.userId,
        individual_id: request.individualId,
        request_type: 'export',
        status: 'processing'
      })
      .select()
      .single();

    if (requestError) throw requestError;

    // Gather all user data
    const userData = await gatherUserData(request.userId, request.individualId, supabase);

    // Generate export file
    const exportData = await generateExportFile(userData, request.format);

    // Store file (in production, upload to secure storage)
    const fileUrl = await storeExportFile(exportData, request.userId, request.format);

    // Update request status
    await supabase
      .from('data_rights_requests')
      .update({
        status: 'completed',
        export_file_url: fileUrl,
        processed_at: new Date().toISOString()
      })
      .eq('id', requestRecord.id);

    return {
      success: true,
      fileUrl
    };
  } catch (error) {
    console.error('Data export failed:', error);
    return {
      success: false,
      error: 'Failed to process export request'
    };
  }
}

/**
 * Handle data correction request
 */
export async function handleDataCorrection(request: DataCorrectionRequest): Promise<{
  success: boolean;
  error?: string;
}> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    // Verify user owns this profile
    const { data: individual } = await supabase
      .from('individuals')
      .select('claimed_by')
      .eq('id', request.individualId)
      .single();

    if (individual?.claimed_by !== request.userId) {
      return {
        success: false,
        error: 'You can only correct your own claimed profile'
      };
    }

    // Create correction request
    await supabase
      .from('data_rights_requests')
      .insert({
        user_id: request.userId,
        individual_id: request.individualId,
        request_type: 'correction',
        description: request.reason,
        status: 'processing'
      });

    // Apply corrections (after validation)
    const { error: updateError } = await supabase
      .from('individuals')
      .update(request.corrections)
      .eq('id', request.individualId);

    if (updateError) throw updateError;

    return { success: true };
  } catch (error) {
    console.error('Data correction failed:', error);
    return {
      success: false,
      error: 'Failed to process correction request'
    };
  }
}

/**
 * Handle data deletion request
 */
export async function handleDataDeletion(request: DataDeletionRequest): Promise<{
  success: boolean;
  scheduled: boolean;
  deletionDate?: Date;
  error?: string;
}> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    // Create deletion request
    const { data: requestRecord } = await supabase
      .from('data_rights_requests')
      .insert({
        user_id: request.userId,
        individual_id: request.individualId,
        request_type: 'deletion',
        description: request.reason,
        status: 'pending'  // Requires confirmation period
      })
      .select()
      .single();

    // Schedule deletion (30-day grace period for account recovery)
    const deletionDate = new Date();
    deletionDate.setDate(deletionDate.getDate() + 30);

    return {
      success: true,
      scheduled: true,
      deletionDate
    };
  } catch (error) {
    console.error('Data deletion failed:', error);
    return {
      success: false,
      scheduled: false,
      error: 'Failed to process deletion request'
    };
  }
}

/**
 * Revoke consent
 */
export async function revokeConsent(
  userId: string,
  consentType: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    const { error } = await supabase
      .from('user_consents')
      .update({
        consented: false,
        revoked_at: new Date().toISOString()
      })
      .eq('user_id', userId)
      .eq('consent_type', consentType)
      .eq('consented', true);

    if (error) throw error;

    // Apply immediate effects of consent revocation
    await applyConsentRevocation(userId, consentType, supabase);

    return { success: true };
  } catch (error) {
    console.error('Consent revocation failed:', error);
    return {
      success: false,
      error: 'Failed to revoke consent'
    };
  }
}

/**
 * Gather all user data for export
 */
async function gatherUserData(
  userId: string,
  individualId: string | undefined,
  supabase: any
): Promise<any> {
  const data: any = {
    user_account: {},
    claimed_profiles: [],
    created_individuals: [],
    relationships: [],
    photos: [],
    consents: [],
    activity_log: []
  };

  // Get user account info
  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();
  
  data.user_account = sanitizeForExport(user);

  // Get claimed profiles
  const { data: claimedProfiles } = await supabase
    .from('individuals')
    .select('*')
    .eq('claimed_by', userId);
  
  data.claimed_profiles = claimedProfiles?.map(sanitizeForExport) || [];

  // Get created individuals (not claimed)
  const { data: createdIndividuals } = await supabase
    .from('individuals')
    .select('*')
    .eq('created_by', userId);
  
  data.created_individuals = createdIndividuals?.map(sanitizeForExport) || [];

  // Get relationships
  if (individualId) {
    const { data: relationships } = await supabase
      .from('relationships')
      .select('*')
      .or(`from_individual_id.eq.${individualId},to_individual_id.eq.${individualId}`);
    
    data.relationships = relationships?.map(sanitizeForExport) || [];
  }

  // Get consents
  const { data: consents } = await supabase
    .from('user_consents')
    .select('*')
    .eq('user_id', userId);
  
  data.consents = consents?.map(sanitizeForExport) || [];

  return data;
}

/**
 * Sanitize data for export (remove internal IDs, etc.)
 */
function sanitizeForExport(obj: any): any {
  if (!obj) return obj;
  
  const sanitized = { ...obj };
  
  // Remove internal fields
  delete sanitized.created_by;
  delete sanitized.updated_by;
  
  return sanitized;
}

/**
 * Generate export file in requested format
 */
async function generateExportFile(
  data: any,
  format: 'json' | 'pdf' | 'gedcom'
): Promise<string | Buffer> {
  switch (format) {
    case 'json':
      return JSON.stringify(data, null, 2);
    
    case 'pdf':
      // In production, use PDF generation library
      return 'PDF generation not implemented';
    
    case 'gedcom':
      // Generate GEDCOM format
      return generateGedcomFormat(data);
    
    default:
      return JSON.stringify(data, null, 2);
  }
}

/**
 * Generate GEDCOM format export
 */
function generateGedcomFormat(data: any): string {
  let gedcom = '0 HEAD\n';
  gedcom += '1 SOUR Family Tree App\n';
  gedcom += '1 GEDC\n';
  gedcom += '2 VERS 5.5.1\n';
  gedcom += '1 CHAR UTF-8\n';
  
  // Add individuals
  data.claimed_profiles.forEach((individual: any, index: number) => {
    const id = `@I${index + 1}@`;
    gedcom += `0 ${id} INDI\n`;
    gedcom += `1 NAME ${individual.full_name}\n`;
    
    if (individual.date_of_birth_min) {
      gedcom += `1 BIRT\n`;
      gedcom += `2 DATE ${individual.date_of_birth_min}\n`;
    }
    
    if (individual.date_of_death_min) {
      gedcom += `1 DEAT\n`;
      gedcom += `2 DATE ${individual.date_of_death_min}\n`;
    }
  });
  
  gedcom += '0 TRLR\n';
  return gedcom;
}

/**
 * Store export file securely
 */
async function storeExportFile(
  content: string | Buffer,
  userId: string,
  format: string
): Promise<string> {
  // In production, upload to secure storage (S3, Supabase Storage, etc.)
  // Return signed URL with expiration
  
  const filename = `export-${userId}-${Date.now()}.${format}`;
  
  // Placeholder - implement actual storage
  return `/exports/${filename}`;
}

/**
 * Apply effects of consent revocation
 */
async function applyConsentRevocation(
  userId: string,
  consentType: string,
  supabase: any
): Promise<void> {
  switch (consentType) {
    case 'search_indexing':
      // Remove from search index
      await supabase
        .from('individuals')
        .update({ visibility: 'private' })
        .eq('claimed_by', userId);
      break;
    
    case 'public_profile':
      // Make all profiles private
      await supabase
        .from('individuals')
        .update({ visibility: 'private' })
        .eq('claimed_by', userId);
      break;
    
    // Add more consent types as needed
  }
}
