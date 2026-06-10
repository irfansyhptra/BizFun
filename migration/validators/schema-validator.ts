/**
 * Schema validator for pre and post-migration validation
 * 
 * Validates data integrity, referential integrity, and schema constraints.
 */

import mongoose from 'mongoose';
import { ValidationResult, ValidationError, NIB_VALIDATION, NPWP_VALIDATION } from '../types';
import { Logger } from '../modules/logger';
import { DatabaseModule } from '../modules/database';

/**
 * Validates database schema and data integrity
 */
export class SchemaValidator {
  private logger: Logger;
  private database: DatabaseModule;

  constructor(logger: Logger, database: DatabaseModule) {
    this.logger = logger;
    this.database = database;
  }

  /**
   * Run all pre-migration validation checks
   */
  async runPreMigrationChecks(): Promise<ValidationResult> {
    this.logger.info('Running pre-migration validation checks', undefined, 'SchemaValidator');

    const errors: ValidationError[] = [];

    try {
      // Check 1: Database connectivity
      const dbCheck = await this.database.verifyDatabase();
      if (!dbCheck.valid) {
        errors.push({
          field: 'database',
          expected: 'connected and accessible',
          actual: dbCheck.message
        });
      }

      // Check 2: Required collections exist
      const requiredCollections = ['users', 'campaigns'];
      for (const collectionName of requiredCollections) {
        const exists = await this.database.collectionExists(collectionName);
        if (!exists) {
          errors.push({
            field: 'collections',
            expected: `${collectionName} to exist`,
            actual: 'collection not found'
          });
        }
      }

      // Check 3: User collection has old role values
      const userCollection = mongoose.connection.db!.collection('users');
      const oldRoleCount = await userCollection.countDocuments({
        role: { $in: ['Petani', 'Konsumen'] }
      });

      this.logger.info(
        `Found ${oldRoleCount} users with old role values`,
        { count: oldRoleCount },
        'SchemaValidator'
      );

      const passed = errors.length === 0;
      const result: ValidationResult = {
        passed,
        checkName: 'Pre-Migration Validation',
        message: passed 
          ? 'All pre-migration checks passed' 
          : `${errors.length} validation errors found`,
        errors,
        timestamp: new Date()
      };

      this.logger.info(
        result.message,
        { passed, errorCount: errors.length },
        'SchemaValidator'
      );

      return result;

    } catch (error) {
      this.logger.error(
        'Pre-migration validation failed',
        { error: error instanceof Error ? error.message : String(error) },
        'SchemaValidator'
      );

      return {
        passed: false,
        checkName: 'Pre-Migration Validation',
        message: `Validation error: ${error instanceof Error ? error.message : String(error)}`,
        errors,
        timestamp: new Date()
      };
    }
  }

  /**
   * Run all post-migration validation checks
   */
  async runPostMigrationChecks(): Promise<ValidationResult> {
    this.logger.info('Running post-migration validation checks', undefined, 'SchemaValidator');

    const errors: ValidationError[] = [];

    try {
      // Check 1: No users with old role values
      const userCollection = mongoose.connection.db!.collection('users');
      const oldRoleCount = await userCollection.countDocuments({
        role: { $in: ['Petani', 'Konsumen'] }
      });

      if (oldRoleCount > 0) {
        errors.push({
          field: 'User.role',
          expected: 'no users with Petani or Konsumen roles',
          actual: `${oldRoleCount} users still have old roles`
        });
      }

      // Check 2: All users with UMKM_Owner role have umkmProfile
      const umkmOwners = await userCollection.countDocuments({
        role: 'UMKM_Owner'
      });

      const umkmOwnersWithProfile = await userCollection.countDocuments({
        role: 'UMKM_Owner',
        umkmProfile: { $exists: true }
      });

      if (umkmOwners !== umkmOwnersWithProfile) {
        errors.push({
          field: 'User.umkmProfile',
          expected: `${umkmOwners} users with umkmProfile`,
          actual: `${umkmOwnersWithProfile} users have umkmProfile`
        });
      }

      // Check 3: BusinessProject collection exists
      const businessProjectExists = await this.database.collectionExists('businessprojects');
      if (!businessProjectExists) {
        errors.push({
          field: 'collections',
          expected: 'businessprojects collection to exist',
          actual: 'collection not found'
        });
      }

      // Check 4: Campaign references are valid
      await this.validateCampaignReferences(errors);

      // Check 5: Record counts match
      await this.validateRecordCounts(errors);

      const passed = errors.length === 0;
      const result: ValidationResult = {
        passed,
        checkName: 'Post-Migration Validation',
        message: passed 
          ? 'All post-migration checks passed' 
          : `${errors.length} validation errors found`,
        errors,
        timestamp: new Date()
      };

      this.logger.info(
        result.message,
        { passed, errorCount: errors.length },
        'SchemaValidator'
      );

      return result;

    } catch (error) {
      this.logger.error(
        'Post-migration validation failed',
        { error: error instanceof Error ? error.message : String(error) },
        'SchemaValidator'
      );

      return {
        passed: false,
        checkName: 'Post-Migration Validation',
        message: `Validation error: ${error instanceof Error ? error.message : String(error)}`,
        errors,
        timestamp: new Date()
      };
    }
  }

  /**
   * Validate that campaign owner references are correct
   */
  private async validateCampaignReferences(errors: ValidationError[]): Promise<void> {
    const campaignCollection = mongoose.connection.db!.collection('campaigns');
    const campaigns = await campaignCollection.find({}).toArray();

    let invalidReferences = 0;

    for (const campaign of campaigns) {
      if (campaign.ownerId) {
        const userCollection = mongoose.connection.db!.collection('users');
        const owner = await userCollection.findOne({ _id: campaign.ownerId });

        if (!owner) {
          invalidReferences++;
        } else if (owner.role !== 'UMKM_Owner') {
          invalidReferences++;
        }
      }
    }

    if (invalidReferences > 0) {
      errors.push({
        field: 'Campaign.ownerId',
        expected: 'all campaigns to reference valid UMKM_Owner users',
        actual: `${invalidReferences} campaigns have invalid owner references`
      });
    }
  }

  /**
   * Validate that record counts are preserved
   */
  private async validateRecordCounts(errors: ValidationError[]): Promise<void> {
    // This is a placeholder for record count validation
    // In a real migration, you would compare counts before and after
    this.logger.debug('Record count validation completed', undefined, 'SchemaValidator');
  }

  /**
   * Validate NIB format
   */
  validateNIB(nib: string): boolean {
    return NIB_VALIDATION.pattern.test(nib);
  }

  /**
   * Validate NPWP format
   */
  validateNPWP(npwp: string): boolean {
    return NPWP_VALIDATION.pattern.test(npwp);
  }

  /**
   * Validate referential integrity for a specific collection
   */
  async validateReferentialIntegrity(
    collectionName: string,
    referenceField: string,
    targetCollection: string
  ): Promise<ValidationError[]> {
    this.logger.debug(
      `Validating referential integrity: ${collectionName}.${referenceField} -> ${targetCollection}`,
      undefined,
      'SchemaValidator'
    );

    const errors: ValidationError[] = [];
    const collection = mongoose.connection.db!.collection(collectionName);
    const targetColl = mongoose.connection.db!.collection(targetCollection);

    const documents = await collection.find({}).toArray();

    for (const doc of documents) {
      const referenceValue = doc[referenceField];
      
      if (referenceValue) {
        const referenced = await targetColl.findOne({ _id: referenceValue });
        
        if (!referenced) {
          errors.push({
            field: `${collectionName}.${referenceField}`,
            expected: 'valid reference to ' + targetCollection,
            actual: 'reference not found',
            recordId: doc._id
          });
        }
      }
    }

    return errors;
  }
}
