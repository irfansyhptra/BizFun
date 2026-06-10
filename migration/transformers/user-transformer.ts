/**
 * User transformer for migrating user roles and profiles
 * 
 * Transforms user data from FreshChain schema to BizFun schema.
 */

import mongoose from 'mongoose';
import { 
  TransformResult, 
  TransformError, 
  ROLE_MAPPING, 
  OldUserRole,
  PetaniProfile,
  UmkmProfile,
  IndustryCategory
} from '../types';
import { Logger } from '../modules/logger';

/**
 * Transforms user-related data for migration
 */
export class UserTransformer {
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  /**
   * Transform all user roles from old to new values
   */
  async transformUserRoles(dryRun: boolean = false): Promise<TransformResult> {
    this.logger.info('Starting user role transformation', undefined, 'UserTransformer');

    const userCollection = mongoose.connection.db!.collection('users');
    const errors: TransformError[] = [];
    let updated = 0;

    try {
      // Find all users with old role values
      const usersToUpdate = await userCollection.find({
        role: { $in: ['Petani', 'Konsumen'] }
      }).toArray();

      this.logger.info(
        `Found ${usersToUpdate.length} users to transform`,
        { count: usersToUpdate.length },
        'UserTransformer'
      );

      for (const user of usersToUpdate) {
        try {
          const oldRole = user.role as OldUserRole;
          const newRole = ROLE_MAPPING[oldRole];

          if (!newRole) {
            errors.push({
              recordId: user._id,
              recordType: 'User',
              error: `Unknown role value: ${oldRole}`
            });
            continue;
          }

          if (dryRun) {
            this.logger.debug(
              `[DRY RUN] Would transform user ${user._id}: ${oldRole} -> ${newRole}`,
              undefined,
              'UserTransformer'
            );
          } else {
            await userCollection.updateOne(
              { _id: user._id },
              { $set: { role: newRole } }
            );

            this.logger.debug(
              `Transformed user ${user._id}: ${oldRole} -> ${newRole}`,
              { userId: user._id, oldRole, newRole },
              'UserTransformer'
            );
          }

          updated++;
        } catch (error) {
          errors.push({
            recordId: user._id,
            recordType: 'User',
            error: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined
          });
        }
      }

      this.logger.info(
        `User role transformation completed: ${updated} updated, ${errors.length} errors`,
        { updated, errors: errors.length },
        'UserTransformer'
      );

      return { updated, errors };

    } catch (error) {
      this.logger.error(
        'User role transformation failed',
        { error: error instanceof Error ? error.message : String(error) },
        'UserTransformer'
      );
      throw error;
    }
  }

  /**
   * Transform petaniProfile to umkmProfile
   */
  async transformUserProfiles(dryRun: boolean = false): Promise<TransformResult> {
    this.logger.info('Starting user profile transformation', undefined, 'UserTransformer');

    const userCollection = mongoose.connection.db!.collection('users');
    const errors: TransformError[] = [];
    let updated = 0;

    try {
      // Find all users with petaniProfile
      const usersToUpdate = await userCollection.find({
        petaniProfile: { $exists: true }
      }).toArray();

      this.logger.info(
        `Found ${usersToUpdate.length} users with petaniProfile to transform`,
        { count: usersToUpdate.length },
        'UserTransformer'
      );

      for (const user of usersToUpdate) {
        try {
          const petaniProfile = user.petaniProfile as PetaniProfile;
          const umkmProfile = this.transformProfile(petaniProfile, user.name);

          if (dryRun) {
            this.logger.debug(
              `[DRY RUN] Would transform profile for user ${user._id}`,
              undefined,
              'UserTransformer'
            );
          } else {
            await userCollection.updateOne(
              { _id: user._id },
              {
                $set: { umkmProfile },
                $unset: { petaniProfile: '' }
              }
            );

            this.logger.debug(
              `Transformed profile for user ${user._id}`,
              { userId: user._id },
              'UserTransformer'
            );
          }

          updated++;
        } catch (error) {
          errors.push({
            recordId: user._id,
            recordType: 'User',
            error: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined
          });
        }
      }

      this.logger.info(
        `User profile transformation completed: ${updated} updated, ${errors.length} errors`,
        { updated, errors: errors.length },
        'UserTransformer'
      );

      return { updated, errors };

    } catch (error) {
      this.logger.error(
        'User profile transformation failed',
        { error: error instanceof Error ? error.message : String(error) },
        'UserTransformer'
      );
      throw error;
    }
  }

  /**
   * Transform a single petaniProfile to umkmProfile
   */
  private transformProfile(petaniProfile: PetaniProfile, userName: string): UmkmProfile {
    return {
      nik: petaniProfile.nik || '',
      businessName: petaniProfile.groupName || `Business ${userName}`,
      businessAddress: petaniProfile.location || '',
      businessCategory: this.mapCommodityToCategory(petaniProfile.commodity),
      employeeCount: 0, // Placeholder - needs manual update
      kycKTPUrl: petaniProfile.kycKTPUrl,
      kycBusinessLicenseUrl: petaniProfile.kycLandUrl
    };
  }

  /**
   * Map commodity values to industry categories
   */
  private mapCommodityToCategory(commodity: string): IndustryCategory {
    const categoryMap: Record<string, IndustryCategory> = {
      'Sayuran': 'Pertanian',
      'Buah': 'Pertanian',
      'Padi': 'Pertanian',
      'Jagung': 'Pertanian',
      'Kedelai': 'Pertanian',
      'Ikan': 'Pertanian',
      'Ayam': 'Pertanian',
      'Sapi': 'Pertanian',
      'Kambing': 'Pertanian',
    };

    const mapped = categoryMap[commodity];
    if (mapped) {
      return mapped;
    }

    // Default to Lainnya if not found
    return 'Lainnya';
  }

  /**
   * Validate transformed user data
   */
  async validateTransformedUsers(): Promise<{ valid: boolean; errors: string[] }> {
    this.logger.info('Validating transformed users', undefined, 'UserTransformer');

    const userCollection = mongoose.connection.db!.collection('users');
    const errors: string[] = [];

    // Check 1: No users should have old roles
    const oldRoleCount = await userCollection.countDocuments({
      role: { $in: ['Petani', 'Konsumen'] }
    });

    if (oldRoleCount > 0) {
      errors.push(`${oldRoleCount} users still have old role values`);
    }

    // Check 2: No users should have petaniProfile
    const oldProfileCount = await userCollection.countDocuments({
      petaniProfile: { $exists: true }
    });

    if (oldProfileCount > 0) {
      errors.push(`${oldProfileCount} users still have petaniProfile`);
    }

    // Check 3: All UMKM_Owner users should have umkmProfile
    const umkmOwnerCount = await userCollection.countDocuments({
      role: 'UMKM_Owner'
    });

    const umkmOwnerWithProfileCount = await userCollection.countDocuments({
      role: 'UMKM_Owner',
      umkmProfile: { $exists: true }
    });

    if (umkmOwnerCount !== umkmOwnerWithProfileCount) {
      errors.push(
        `${umkmOwnerCount - umkmOwnerWithProfileCount} UMKM_Owner users missing umkmProfile`
      );
    }

    const valid = errors.length === 0;

    this.logger.info(
      `User validation ${valid ? 'passed' : 'failed'}`,
      { valid, errorCount: errors.length },
      'UserTransformer'
    );

    return { valid, errors };
  }
}
