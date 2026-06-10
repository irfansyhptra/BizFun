/**
 * Pre-migration validators
 *
 * Validates data integrity and preconditions BEFORE running migration.
 * Aborts migration if critical issues are found.
 */

import mongoose from 'mongoose';
import { ValidationResult, ValidationError } from '../types';
import { Logger } from '../modules/logger';
import { DatabaseModule } from '../modules/database';

/**
 * Runs all pre-migration validation checks
 */
export class PreMigrationValidator {
  private logger: Logger;
  private database: DatabaseModule;

  constructor(logger: Logger, database: DatabaseModule) {
    this.logger = logger;
    this.database = database;
  }

  /**
   * Run all pre-migration validation checks
   * Returns a combined result with all errors found
   */
  async runAll(): Promise<ValidationResult> {
    this.logger.info('Running pre-migration validation checks', undefined, 'PreMigrationValidator');

    const errors: ValidationError[] = [];

    try {
      // Check 1: Database connectivity and write permissions
      await this.validateDatabaseConnection(errors);

      // Check 2: Required collections exist
      await this.validateRequiredCollections(errors);

      // Check 3: All Petani users have petaniProfile
      await this.validatePetaniProfiles(errors);

      // Check 4: All campaigns reference valid farmerId
      await this.validateCampaignFarmerReferences(errors);

      // Check 5: FarmProjects have valid projectId format
      await this.validateFarmProjectIds(errors);

      // Check 6: Required indexes exist
      await this.validateRequiredIndexes(errors);

      const passed = errors.length === 0;
      const result: ValidationResult = {
        passed,
        checkName: 'Pre-Migration Validation',
        message: passed
          ? 'All pre-migration checks passed'
          : `${errors.length} pre-migration validation error(s) found`,
        errors,
        timestamp: new Date(),
      };

      this.logger.info(
        result.message,
        { passed, errorCount: errors.length },
        'PreMigrationValidator'
      );

      return result;
    } catch (error) {
      this.logger.error(
        'Pre-migration validation threw unexpected error',
        { error: error instanceof Error ? error.message : String(error) },
        'PreMigrationValidator'
      );

      return {
        passed: false,
        checkName: 'Pre-Migration Validation',
        message: `Validation error: ${error instanceof Error ? error.message : String(error)}`,
        errors,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Check 1: Database connectivity and write access
   */
  private async validateDatabaseConnection(errors: ValidationError[]): Promise<void> {
    const dbCheck = await this.database.verifyDatabase();
    if (!dbCheck.valid) {
      errors.push({
        field: 'database',
        expected: 'connected and accessible with write permissions',
        actual: dbCheck.message,
      });
    }
  }

  /**
   * Check 2: Required source collections must exist
   */
  private async validateRequiredCollections(errors: ValidationError[]): Promise<void> {
    const requiredCollections = ['users', 'campaigns'];

    for (const collectionName of requiredCollections) {
      const exists = await this.database.collectionExists(collectionName);
      if (!exists) {
        errors.push({
          field: 'collections',
          expected: `Collection '${collectionName}' to exist`,
          actual: 'Collection not found',
        });
      }
    }
  }

  /**
   * Check 3: All users with Petani role should have petaniProfile
   */
  private async validatePetaniProfiles(errors: ValidationError[]): Promise<void> {
    const userCollection = mongoose.connection.db!.collection('users');

    const petaniWithoutProfile = await userCollection.countDocuments({
      role: 'Petani',
      petaniProfile: { $exists: false }
    });

    if (petaniWithoutProfile > 0) {
      errors.push({
        field: 'User.petaniProfile',
        expected: 'All Petani users to have petaniProfile',
        actual: `${petaniWithoutProfile} Petani users missing petaniProfile`,
      });
    }

    // Log informational count
    const totalPetani = await userCollection.countDocuments({ role: 'Petani' });
    this.logger.info(
      `Found ${totalPetani} Petani users (${petaniWithoutProfile} missing profile)`,
      { total: totalPetani, missingProfile: petaniWithoutProfile },
      'PreMigrationValidator'
    );
  }

  /**
   * Check 4: All campaigns should reference valid farmerId (user exists)
   */
  private async validateCampaignFarmerReferences(errors: ValidationError[]): Promise<void> {
    const campaignCollection = mongoose.connection.db!.collection('campaigns');
    const userCollection = mongoose.connection.db!.collection('users');

    const campaigns = await campaignCollection.find(
      { farmerId: { $exists: true } },
      { projection: { _id: 1, farmerId: 1 } }
    ).toArray();

    let invalidReferences = 0;

    for (const campaign of campaigns) {
      if (campaign.farmerId) {
        const user = await userCollection.findOne({ _id: campaign.farmerId });
        if (!user) {
          invalidReferences++;
        }
      }
    }

    if (invalidReferences > 0) {
      errors.push({
        field: 'Campaign.farmerId',
        expected: 'All campaigns to reference existing users',
        actual: `${invalidReferences} campaigns have invalid farmerId references`,
      });
    }

    this.logger.info(
      `Campaign reference check: ${campaigns.length} campaigns, ${invalidReferences} invalid references`,
      { total: campaigns.length, invalid: invalidReferences },
      'PreMigrationValidator'
    );
  }

  /**
   * Check 5: FarmProjects should have valid projectId format (PRJ-XXX)
   */
  private async validateFarmProjectIds(errors: ValidationError[]): Promise<void> {
    const farmProjectsExist = await this.database.collectionExists('farmprojects');
    if (!farmProjectsExist) {
      this.logger.info('farmprojects collection not found, skipping projectId validation', undefined, 'PreMigrationValidator');
      return;
    }

    const farmProjectCollection = mongoose.connection.db!.collection('farmprojects');
    const projects = await farmProjectCollection.find(
      {},
      { projection: { _id: 1, projectId: 1 } }
    ).toArray();

    const invalidIds = projects.filter(p => p.projectId && !/^PRJ-\d+$/.test(p.projectId));

    if (invalidIds.length > 0) {
      errors.push({
        field: 'FarmProject.projectId',
        expected: 'All farm projects to have PRJ-XXX format projectId',
        actual: `${invalidIds.length} projects have non-standard projectId format`,
      });
    }

    this.logger.info(
      `FarmProject ID check: ${projects.length} projects, ${invalidIds.length} with non-standard IDs`,
      { total: projects.length, nonStandard: invalidIds.length },
      'PreMigrationValidator'
    );
  }

  /**
   * Check 6: Required indexes should exist for performance
   */
  private async validateRequiredIndexes(errors: ValidationError[]): Promise<void> {
    const userCollection = mongoose.connection.db!.collection('users');

    try {
      const indexes = await userCollection.indexes();
      const hasEmailIndex = indexes.some(idx =>
        idx.key && idx.key.email !== undefined
      );

      if (!hasEmailIndex) {
        // Non-fatal warning - just log
        this.logger.warn(
          'Users collection missing email index - may impact migration performance',
          undefined,
          'PreMigrationValidator'
        );
      }
    } catch {
      this.logger.warn('Could not verify user collection indexes', undefined, 'PreMigrationValidator');
    }
  }
}
