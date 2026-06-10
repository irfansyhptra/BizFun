/**
 * Post-migration validators and integrity validation functions
 *
 * Validates that migration completed correctly:
 * - No old role values remain
 * - All UMKM_Owners have umkmProfile
 * - Campaign fields transformed correctly
 * - Investment references still valid
 * - Record count preservation
 * - Referential integrity
 * - Enum value validity
 */

import mongoose from 'mongoose';
import { ValidationResult, ValidationError } from '../types';
import { Logger } from '../modules/logger';
import { DatabaseModule } from '../modules/database';

/**
 * Validation report for a specific check
 */
export interface IntegrityCheckReport {
  checkName: string;
  passed: boolean;
  totalChecked: number;
  failedCount: number;
  failedRecordIds: string[];
  message: string;
}

/**
 * Full validation report
 */
export interface FullValidationReport {
  overallPassed: boolean;
  timestamp: Date;
  checks: IntegrityCheckReport[];
  summary: {
    totalChecks: number;
    passedChecks: number;
    failedChecks: number;
  };
}

/**
 * Runs all post-migration validation checks
 */
export class PostMigrationValidator {
  private logger: Logger;
  private database: DatabaseModule;
  /** Record counts captured before migration for comparison */
  private preMigrationCounts: Map<string, number> = new Map();

  constructor(logger: Logger, database: DatabaseModule) {
    this.logger = logger;
    this.database = database;
  }

  /**
   * Capture record counts before migration (call this before migration starts)
   */
  async capturePreMigrationCounts(): Promise<void> {
    this.logger.info('Capturing pre-migration record counts', undefined, 'PostMigrationValidator');

    const collections = ['users', 'campaigns', 'farmprojects', 'farmers', 'investments'];

    for (const collection of collections) {
      const exists = await this.database.collectionExists(collection);
      if (exists) {
        const count = await this.database.getCollectionCount(collection);
        this.preMigrationCounts.set(collection, count);
        this.logger.debug(`Pre-migration count: ${collection} = ${count}`, undefined, 'PostMigrationValidator');
      }
    }
  }

  /**
   * Run all post-migration validation checks
   */
  async runAll(): Promise<ValidationResult> {
    this.logger.info('Running post-migration validation checks', undefined, 'PostMigrationValidator');

    const errors: ValidationError[] = [];

    try {
      // Check 1: No old role values remain
      await this.validateNoOldRoles(errors);

      // Check 2: All UMKM_Owners have umkmProfile
      await this.validateUmkmOwnerProfiles(errors);

      // Check 3: Campaign fields transformed correctly
      await this.validateCampaignTransformation(errors);

      // Check 4: Investment references still valid
      await this.validateInvestmentReferences(errors);

      // Check 5: Record count preservation
      await this.validateRecordCounts(errors);

      // Check 6: Referential integrity for all ObjectId references
      await this.validateReferentialIntegrity(errors);

      // Check 7: All enum values are valid
      await this.validateEnumValues(errors);

      const passed = errors.length === 0;
      const result: ValidationResult = {
        passed,
        checkName: 'Post-Migration Validation',
        message: passed
          ? 'All post-migration checks passed'
          : `${errors.length} post-migration validation error(s) found`,
        errors,
        timestamp: new Date(),
      };

      this.logger.info(
        result.message,
        { passed, errorCount: errors.length },
        'PostMigrationValidator'
      );

      return result;
    } catch (error) {
      this.logger.error(
        'Post-migration validation threw unexpected error',
        { error: error instanceof Error ? error.message : String(error) },
        'PostMigrationValidator'
      );

      return {
        passed: false,
        checkName: 'Post-Migration Validation',
        message: `Validation error: ${error instanceof Error ? error.message : String(error)}`,
        errors,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Check 1: No users should have old Petani or Konsumen roles
   */
  private async validateNoOldRoles(errors: ValidationError[]): Promise<void> {
    const userCollection = mongoose.connection.db!.collection('users');

    const oldRoleCount = await userCollection.countDocuments({
      role: { $in: ['Petani', 'Konsumen'] }
    });

    if (oldRoleCount > 0) {
      // Get sample of failing records
      const samples = await userCollection.find(
        { role: { $in: ['Petani', 'Konsumen'] } },
        { projection: { _id: 1, role: 1, name: 1 } }
      ).limit(5).toArray();

      errors.push({
        field: 'User.role',
        expected: 'No users with Petani or Konsumen roles',
        actual: `${oldRoleCount} users still have old roles. Sample: ${samples.map(u => `${u._id}(${u.role})`).join(', ')}`,
      });
    }

    this.logger.info(
      `Role check: ${oldRoleCount} users still with old roles`,
      { oldRoleCount },
      'PostMigrationValidator'
    );
  }

  /**
   * Check 2: All UMKM_Owner users should have umkmProfile
   */
  private async validateUmkmOwnerProfiles(errors: ValidationError[]): Promise<void> {
    const userCollection = mongoose.connection.db!.collection('users');

    const umkmOwnerCount = await userCollection.countDocuments({ role: 'UMKM_Owner' });
    const umkmOwnerWithProfile = await userCollection.countDocuments({
      role: 'UMKM_Owner',
      umkmProfile: { $exists: true }
    });

    if (umkmOwnerCount !== umkmOwnerWithProfile) {
      const missing = umkmOwnerCount - umkmOwnerWithProfile;
      errors.push({
        field: 'User.umkmProfile',
        expected: `${umkmOwnerCount} UMKM_Owner users with umkmProfile`,
        actual: `${umkmOwnerWithProfile} have umkmProfile (${missing} missing)`,
      });
    }

    this.logger.info(
      `UMKM profile check: ${umkmOwnerCount} owners, ${umkmOwnerWithProfile} with profile`,
      { total: umkmOwnerCount, withProfile: umkmOwnerWithProfile },
      'PostMigrationValidator'
    );
  }

  /**
   * Check 3: Campaign fields should be transformed
   */
  private async validateCampaignTransformation(errors: ValidationError[]): Promise<void> {
    const campaignCollection = mongoose.connection.db!.collection('campaigns');

    // Check no old milestone values
    const oldMilestones = ['Persiapan', 'Penanaman', 'Pemeliharaan', 'Panen'];
    const oldMilestoneCount = await campaignCollection.countDocuments({
      'activities.milestone': { $in: oldMilestones }
    });

    if (oldMilestoneCount > 0) {
      errors.push({
        field: 'Campaign.activities.milestone',
        expected: 'All milestones to use new BizFun values',
        actual: `${oldMilestoneCount} campaigns still have old milestone values`,
      });
    }

    // Check all campaigns have ownerId
    const campaignsWithoutOwner = await campaignCollection.countDocuments({
      ownerId: { $exists: false }
    });

    if (campaignsWithoutOwner > 0) {
      errors.push({
        field: 'Campaign.ownerId',
        expected: 'All campaigns to have ownerId field',
        actual: `${campaignsWithoutOwner} campaigns missing ownerId`,
      });
    }
  }

  /**
   * Check 4: Investment references should still be valid after migration
   */
  async validateInvestmentReferences(errors: ValidationError[]): Promise<void> {
    this.logger.info('Validating investment references', undefined, 'PostMigrationValidator');

    const investmentExists = await this.database.collectionExists('investments');
    if (!investmentExists) {
      this.logger.info('Investments collection not found, skipping', undefined, 'PostMigrationValidator');
      return;
    }

    // Use aggregation to check references
    const investmentCollection = mongoose.connection.db!.collection('investments');
    const userCollection = mongoose.connection.db!.collection('users');

    const invalidInvestorRefs = await investmentCollection.aggregate([
      {
        $lookup: {
          from: 'users',
          localField: 'investorId',
          foreignField: '_id',
          as: 'investor'
        }
      },
      {
        $match: {
          investorId: { $exists: true },
          investor: { $size: 0 }
        }
      },
      { $count: 'count' }
    ]).toArray();

    const invalidCount = invalidInvestorRefs[0]?.count || 0;

    if (invalidCount > 0) {
      errors.push({
        field: 'Investment.investorId',
        expected: 'All investments to reference existing users',
        actual: `${invalidCount} investments have invalid investorId references`,
      });
    }

    // Check campaign references in investments
    const campaignCollection = mongoose.connection.db!.collection('campaigns');
    const investments = await investmentCollection.find(
      { campaignId: { $exists: true } },
      { projection: { _id: 1, campaignId: 1 } }
    ).toArray();

    let invalidCampaignRefs = 0;
    for (const investment of investments) {
      if (investment.campaignId) {
        const campaign = await campaignCollection.findOne({ _id: investment.campaignId });
        if (!campaign) invalidCampaignRefs++;
      }
    }

    if (invalidCampaignRefs > 0) {
      errors.push({
        field: 'Investment.campaignId',
        expected: 'All investments to reference existing campaigns',
        actual: `${invalidCampaignRefs} investments have invalid campaignId references`,
      });
    }

    this.logger.info(
      `Investment reference check: ${invalidCount} invalid investor refs, ${invalidCampaignRefs} invalid campaign refs`,
      { invalidInvestorRefs: invalidCount, invalidCampaignRefs },
      'PostMigrationValidator'
    );
  }

  /**
   * Check 5: Record counts should be preserved (no data loss)
   */
  async validateRecordCounts(errors: ValidationError[]): Promise<void> {
    this.logger.info('Validating record counts', undefined, 'PostMigrationValidator');

    if (this.preMigrationCounts.size === 0) {
      this.logger.warn(
        'No pre-migration counts available - skipping count validation',
        undefined,
        'PostMigrationValidator'
      );
      return;
    }

    // Users count should be unchanged
    const preUserCount = this.preMigrationCounts.get('users') || 0;
    const postUserCount = await this.database.getCollectionCount('users');

    if (preUserCount !== postUserCount) {
      errors.push({
        field: 'users collection count',
        expected: `${preUserCount} users`,
        actual: `${postUserCount} users (${postUserCount > preUserCount ? '+' : ''}${postUserCount - preUserCount})`,
      });
    }

    // Campaigns count should be unchanged
    const preCampaignCount = this.preMigrationCounts.get('campaigns') || 0;
    const postCampaignCount = await this.database.getCollectionCount('campaigns');

    if (preCampaignCount !== postCampaignCount) {
      errors.push({
        field: 'campaigns collection count',
        expected: `${preCampaignCount} campaigns`,
        actual: `${postCampaignCount} campaigns`,
      });
    }

    // businessprojects count should match farmprojects count
    const preFarmProjectCount = this.preMigrationCounts.get('farmprojects') || 0;
    const businessProjectExists = await this.database.collectionExists('businessprojects');
    if (businessProjectExists && preFarmProjectCount > 0) {
      const postBusinessProjectCount = await this.database.getCollectionCount('businessprojects');
      if (preFarmProjectCount !== postBusinessProjectCount) {
        errors.push({
          field: 'businessprojects collection count',
          expected: `${preFarmProjectCount} business projects (from farmprojects)`,
          actual: `${postBusinessProjectCount} business projects`,
        });
      }
    }

    this.logger.info(
      'Record count validation completed',
      Object.fromEntries(this.preMigrationCounts),
      'PostMigrationValidator'
    );
  }

  /**
   * Check 6: Validate referential integrity for ObjectId references
   */
  async validateReferentialIntegrity(errors: ValidationError[]): Promise<void> {
    this.logger.info('Validating referential integrity', undefined, 'PostMigrationValidator');

    // Campaign.ownerId → users._id
    const campaignCollection = mongoose.connection.db!.collection('campaigns');
    const userCollection = mongoose.connection.db!.collection('users');

    const campaigns = await campaignCollection.find(
      { ownerId: { $exists: true } },
      { projection: { _id: 1, ownerId: 1 } }
    ).toArray();

    let invalidOwnerRefs = 0;
    for (const campaign of campaigns) {
      const owner = await userCollection.findOne({ _id: campaign.ownerId });
      if (!owner) {
        invalidOwnerRefs++;
      } else if (owner.role !== 'UMKM_Owner') {
        invalidOwnerRefs++;
      }
    }

    if (invalidOwnerRefs > 0) {
      errors.push({
        field: 'Campaign.ownerId',
        expected: 'All campaigns to reference valid UMKM_Owner users',
        actual: `${invalidOwnerRefs} campaigns have invalid owner references`,
        recordId: undefined,
      });
    }

    // BusinessEntity.userId → users._id
    const businessEntityExists = await this.database.collectionExists('businessentities');
    if (businessEntityExists) {
      const businessEntityCollection = mongoose.connection.db!.collection('businessentities');
      const entities = await businessEntityCollection.find(
        { userId: { $exists: true } },
        { projection: { _id: 1, userId: 1 } }
      ).toArray();

      let invalidUserRefs = 0;
      for (const entity of entities) {
        const user = await userCollection.findOne({ _id: entity.userId });
        if (!user) invalidUserRefs++;
      }

      if (invalidUserRefs > 0) {
        errors.push({
          field: 'BusinessEntity.userId',
          expected: 'All business entities to reference existing users',
          actual: `${invalidUserRefs} business entities have invalid userId references`,
        });
      }
    }
  }

  /**
   * Check 7: All enum values are valid
   */
  async validateEnumValues(errors: ValidationError[]): Promise<void> {
    this.logger.info('Validating enum values', undefined, 'PostMigrationValidator');

    const userCollection = mongoose.connection.db!.collection('users');
    const validRoles = ['UMKM_Owner', 'Consumer', 'Investor', 'Admin'];

    const invalidRoleCount = await userCollection.countDocuments({
      role: { $nin: validRoles }
    });

    if (invalidRoleCount > 0) {
      const samples = await userCollection.find(
        { role: { $nin: validRoles } },
        { projection: { _id: 1, role: 1 } }
      ).limit(5).toArray();

      errors.push({
        field: 'User.role enum',
        expected: `All user roles to be one of: ${validRoles.join(', ')}`,
        actual: `${invalidRoleCount} users have invalid role values. Sample: ${samples.map(u => `${u.role}`).join(', ')}`,
      });
    }

    // Validate BusinessEntity industryCategory
    const businessEntityExists = await this.database.collectionExists('businessentities');
    if (businessEntityExists) {
      const businessEntityCollection = mongoose.connection.db!.collection('businessentities');
      const validCategories = ['Kuliner', 'Fashion', 'Teknologi', 'Jasa', 'Manufaktur', 'Retail', 'Pertanian', 'Lainnya'];

      const invalidCategoryCount = await businessEntityCollection.countDocuments({
        industryCategory: { $nin: validCategories }
      });

      if (invalidCategoryCount > 0) {
        errors.push({
          field: 'BusinessEntity.industryCategory enum',
          expected: `Valid industry categories`,
          actual: `${invalidCategoryCount} business entities have invalid industryCategory`,
        });
      }
    }

    this.logger.info(
      `Enum validation: ${invalidRoleCount} invalid user roles`,
      { invalidRoleCount },
      'PostMigrationValidator'
    );
  }

  /**
   * Generate a comprehensive validation report
   */
  async generateFullReport(): Promise<FullValidationReport> {
    const checks: IntegrityCheckReport[] = [];
    const userCollection = mongoose.connection.db!.collection('users');

    // Investment references check
    const investmentErrors: ValidationError[] = [];
    await this.validateInvestmentReferences(investmentErrors);

    checks.push({
      checkName: 'Investment References',
      passed: investmentErrors.length === 0,
      totalChecked: await this.database.collectionExists('investments')
        ? await this.database.getCollectionCount('investments')
        : 0,
      failedCount: investmentErrors.length,
      failedRecordIds: [],
      message: investmentErrors.length === 0
        ? 'All investment references valid'
        : investmentErrors.map(e => e.actual).join('; '),
    });

    // Record count check
    const countErrors: ValidationError[] = [];
    await this.validateRecordCounts(countErrors);

    checks.push({
      checkName: 'Record Count Preservation',
      passed: countErrors.length === 0,
      totalChecked: this.preMigrationCounts.size,
      failedCount: countErrors.length,
      failedRecordIds: [],
      message: countErrors.length === 0
        ? 'All record counts preserved'
        : countErrors.map(e => `${e.field}: ${e.actual}`).join('; '),
    });

    // Enum values check
    const enumErrors: ValidationError[] = [];
    await this.validateEnumValues(enumErrors);

    checks.push({
      checkName: 'Enum Value Validity',
      passed: enumErrors.length === 0,
      totalChecked: await this.database.getCollectionCount('users'),
      failedCount: enumErrors.length,
      failedRecordIds: [],
      message: enumErrors.length === 0
        ? 'All enum values are valid'
        : enumErrors.map(e => e.actual).join('; '),
    });

    const passedChecks = checks.filter(c => c.passed).length;

    return {
      overallPassed: passedChecks === checks.length,
      timestamp: new Date(),
      checks,
      summary: {
        totalChecks: checks.length,
        passedChecks,
        failedChecks: checks.length - passedChecks,
      },
    };
  }
}
