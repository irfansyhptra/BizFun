/**
 * Shared types and interfaces for the BizFun migration pipeline
 * 
 * This file contains all type definitions used across migration modules,
 * transformers, and validators to ensure type safety throughout the migration process.
 */

import mongoose from 'mongoose';

// ============================================================================
// Configuration Types
// ============================================================================

/**
 * Configuration for the migration process
 */
export interface MigrationConfig {
  /** MongoDB connection string */
  sourceDB: string;
  /** Directory path for backup files */
  backupPath: string;
  /** Test mode - no actual database changes */
  dryRun: boolean;
  /** Number of records to process per batch */
  batchSize: number;
  /** Logging verbosity level */
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

// ============================================================================
// Result Types
// ============================================================================

/**
 * Result of a migration operation
 */
export interface MigrationResult {
  /** Whether the migration succeeded */
  success: boolean;
  /** Migration duration in milliseconds */
  duration: number;
  /** Total number of records processed */
  recordsProcessed: number;
  /** Array of errors encountered */
  errors: MigrationError[];
  /** Path to backup files (if created) */
  backupPath?: string;
  /** Detailed migration report */
  report: MigrationReport;
}

/**
 * Detailed report of migration operations
 */
export interface MigrationReport {
  /** Number of user records updated */
  usersUpdated: number;
  /** Number of business entities created */
  businessEntitiesCreated: number;
  /** Number of projects transformed */
  projectsTransformed: number;
  /** Number of campaigns updated */
  campaignsUpdated: number;
  /** Number of investment references verified */
  investmentsVerified: number;
  /** Validation results from pre and post checks */
  validationResults: ValidationResult[];
  /** Timestamp when migration started */
  startTime: Date;
  /** Timestamp when migration completed */
  endTime: Date;
}

/**
 * Result of a transformation operation
 */
export interface TransformResult {
  /** Number of records successfully transformed */
  updated: number;
  /** Array of errors encountered during transformation */
  errors: TransformError[];
  /** Optional mapping of old IDs to new IDs */
  idMapping?: Map<string, string>;
}

/**
 * Result of a validation check
 */
export interface ValidationResult {
  /** Whether validation passed */
  passed: boolean;
  /** Name of the validation check */
  checkName: string;
  /** Descriptive message about the validation result */
  message: string;
  /** Array of specific validation errors */
  errors: ValidationError[];
  /** Timestamp when validation was performed */
  timestamp: Date;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Generic migration error
 */
export interface MigrationError {
  /** Error code for programmatic handling */
  code: string;
  /** Human-readable error message */
  message: string;
  /** Additional context about the error */
  context?: Record<string, any>;
  /** Timestamp when error occurred */
  timestamp: Date;
}

/**
 * Error during data transformation
 */
export interface TransformError {
  /** ID of the record that failed */
  recordId: string | mongoose.Types.ObjectId;
  /** Type of record (e.g., 'User', 'Campaign') */
  recordType: string;
  /** Error message */
  error: string;
  /** Stack trace if available */
  stack?: string;
}

/**
 * Error during validation
 */
export interface ValidationError {
  /** Field or record that failed validation */
  field: string;
  /** Expected value or constraint */
  expected: string;
  /** Actual value found */
  actual: string;
  /** ID of the record that failed validation */
  recordId?: string | mongoose.Types.ObjectId;
}

// ============================================================================
// User Role Types
// ============================================================================

/**
 * Old user roles (FreshChain)
 */
export type OldUserRole = 'Petani' | 'Konsumen' | 'Investor' | 'Admin';

/**
 * New user roles (BizFun)
 */
export type NewUserRole = 'UMKM_Owner' | 'Consumer' | 'Investor' | 'Admin';

/**
 * Mapping from old roles to new roles
 */
export const ROLE_MAPPING: Record<OldUserRole, NewUserRole> = {
  'Petani': 'UMKM_Owner',
  'Konsumen': 'Consumer',
  'Investor': 'Investor',
  'Admin': 'Admin'
};

// ============================================================================
// Profile Types
// ============================================================================

/**
 * Old Petani Profile (FreshChain)
 */
export interface PetaniProfile {
  nik: string;
  groupName?: string;
  location: string;
  commodity: string;
  area: number;
  kycKTPUrl?: string;
  kycLandUrl?: string;
}

/**
 * New UMKM Profile (BizFun)
 */
export interface UmkmProfile {
  nik: string;
  businessName: string;
  businessAddress: string;
  businessCategory: string;
  employeeCount: number;
  kycKTPUrl?: string;
  kycBusinessLicenseUrl?: string;
}

// ============================================================================
// Campaign Types
// ============================================================================

/**
 * Old milestone values (FreshChain - Agriculture context)
 */
export type OldMilestone = 'Persiapan' | 'Penanaman' | 'Pemeliharaan' | 'Panen';

/**
 * New milestone values (BizFun - Business context)
 */
export type NewMilestone = 'Planning' | 'Launch' | 'Operation' | 'Completion';

/**
 * Mapping from old milestones to new milestones
 */
export const MILESTONE_MAPPING: Record<OldMilestone, NewMilestone> = {
  'Persiapan': 'Planning',
  'Penanaman': 'Launch',
  'Pemeliharaan': 'Operation',
  'Panen': 'Completion'
};

/**
 * Cost type for campaign activities
 */
export type CostType = 
  | 'Material' 
  | 'Service' 
  | 'Operational' 
  | 'Logistics' 
  | 'Marketing' 
  | 'Technology';

/**
 * Industry category for UMKM businesses
 */
export type IndustryCategory = 
  | 'Kuliner' 
  | 'Fashion' 
  | 'Teknologi' 
  | 'Jasa' 
  | 'Manufaktur' 
  | 'Retail' 
  | 'Pertanian' 
  | 'Lainnya';

/**
 * Business type classification
 */
export type BusinessType = 'Mikro' | 'Kecil' | 'Menengah';

/**
 * Project status values
 */
export type ProjectStatus = 
  | 'Draft' 
  | 'Funding' 
  | 'In_Progress' 
  | 'Completed' 
  | 'Cancelled';

// ============================================================================
// Backup Types
// ============================================================================

/**
 * Information about a backup file
 */
export interface BackupInfo {
  /** Full path to the backup directory */
  backupPath: string;
  /** Timestamp when backup was created */
  timestamp: Date;
  /** List of collections backed up */
  collections: string[];
  /** Size of backup in bytes */
  sizeBytes: number;
  /** Checksums for integrity verification */
  checksums: Record<string, string>;
}

// ============================================================================
// Logging Types
// ============================================================================

/**
 * Log entry for migration operations
 */
export interface MigrationLogEntry {
  /** Log level */
  level: 'debug' | 'info' | 'warn' | 'error';
  /** Log message */
  message: string;
  /** Timestamp */
  timestamp: Date;
  /** Additional context data */
  context?: Record<string, any>;
  /** Module or component that generated the log */
  source: string;
}

// ============================================================================
// Collection Names
// ============================================================================

/**
 * Names of collections involved in migration
 */
export const COLLECTION_NAMES = {
  // Old names
  OLD_USERS: 'users',
  OLD_FARMERS: 'farmers',
  OLD_FARM_PROJECTS: 'farmprojects',
  OLD_CAMPAIGNS: 'campaigns',
  
  // New names
  NEW_USERS: 'users', // Same name, schema updated
  NEW_BUSINESS_ENTITIES: 'businessentities',
  NEW_BUSINESS_PROJECTS: 'businessprojects',
  NEW_CAMPAIGNS: 'campaigns', // Same name, schema updated
  
  // Unchanged collections
  INVESTMENTS: 'investments',
  PRODUCTS: 'products',
  ORDERS: 'orders',
  TRANSACTIONS: 'transactions',
  NOTIFICATIONS: 'notifications'
} as const;

// ============================================================================
// Validation Rules
// ============================================================================

/**
 * Validation rules for NIB (Nomor Induk Berusaha)
 */
export const NIB_VALIDATION = {
  pattern: /^\d{13}$/,
  errorMessage: 'NIB must be exactly 13 digits'
};

/**
 * Validation rules for NPWP (Nomor Pokok Wajib Pajak)
 */
export const NPWP_VALIDATION = {
  pattern: /^\d{15}$/,
  errorMessage: 'NPWP must be exactly 15 digits'
};

/**
 * Maximum file size for KYC documents (5MB in bytes)
 */
export const MAX_KYC_FILE_SIZE = 5 * 1024 * 1024;

/**
 * Allowed file types for KYC documents
 */
export const ALLOWED_KYC_FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Generic document type with MongoDB ObjectId
 */
export interface DocumentWithId {
  _id: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Batch processing options
 */
export interface BatchOptions {
  /** Number of records per batch */
  batchSize: number;
  /** Delay between batches in milliseconds */
  delayMs?: number;
  /** Whether to continue on error */
  continueOnError: boolean;
}

/**
 * Progress callback for long-running operations
 */
export type ProgressCallback = (progress: {
  current: number;
  total: number;
  percentage: number;
  message?: string;
}) => void;
