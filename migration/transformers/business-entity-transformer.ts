/**
 * Business Entity transformer for migrating Farmer collection to Business_Entity
 *
 * Transforms Farmer documents into BusinessEntity documents with proper
 * field mappings and default values for new UMKM-specific fields.
 */

import mongoose from 'mongoose';
import { TransformResult, TransformError, IndustryCategory } from '../types';
import { Logger } from '../modules/logger';

/**
 * Map Farmer product/commodity values to industry categories
 */
function mapProductToIndustryCategory(product: string | undefined): IndustryCategory {
  if (!product) return 'Lainnya';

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
    'Makanan': 'Kuliner',
    'Minuman': 'Kuliner',
    'Olahan': 'Kuliner',
    'Snack': 'Kuliner',
    'Restoran': 'Kuliner',
    'Baju': 'Fashion',
    'Pakaian': 'Fashion',
    'Batik': 'Fashion',
    'Tekstil': 'Fashion',
    'Software': 'Teknologi',
    'Aplikasi': 'Teknologi',
    'Website': 'Teknologi',
    'IT': 'Teknologi',
    'Jasa': 'Jasa',
    'Konsultasi': 'Jasa',
    'Bengkel': 'Jasa',
    'Laundry': 'Jasa',
    'Kerajinan': 'Manufaktur',
    'Furnitur': 'Manufaktur',
    'Toko': 'Retail',
    'Warung': 'Retail',
    'Apotek': 'Retail',
  };

  // Exact match
  const exact = categoryMap[product];
  if (exact) return exact;

  // Partial match (case-insensitive)
  const lower = product.toLowerCase();
  for (const [key, value] of Object.entries(categoryMap)) {
    if (lower.includes(key.toLowerCase())) return value;
  }

  return 'Lainnya';
}

/**
 * Transforms Farmer collection to Business_Entity (businessentities) collection
 */
export class BusinessEntityTransformer {
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  /**
   * Transform all Farmer documents into BusinessEntity documents
   * Reads from farmers collection, writes to businessentities collection
   */
  async transformBusinessEntities(dryRun: boolean = false): Promise<TransformResult> {
    this.logger.info(
      'Starting business entity transformation (Farmer → Business_Entity)',
      undefined,
      'BusinessEntityTransformer'
    );

    const farmerCollection = mongoose.connection.db!.collection('farmers');
    const businessEntityCollection = mongoose.connection.db!.collection('businessentities');
    const userCollection = mongoose.connection.db!.collection('users');
    const errors: TransformError[] = [];
    let updated = 0;

    try {
      const farmers = await farmerCollection.find({}).toArray();

      this.logger.info(
        `Found ${farmers.length} farmer records to transform`,
        { count: farmers.length },
        'BusinessEntityTransformer'
      );

      for (const farmer of farmers) {
        try {
          // Try to find matching user by name (since Farmer doesn't have userId)
          let userId: mongoose.Types.ObjectId | undefined;
          if (farmer.userId) {
            userId = farmer.userId;
          } else if (farmer.name) {
            const user = await userCollection.findOne({ name: farmer.name });
            if (user) {
              userId = user._id;
            }
          }

          const businessEntity = this.transformFarmerToBusinessEntity(farmer, userId);

          if (dryRun) {
            this.logger.debug(
              `[DRY RUN] Would create business entity for farmer ${farmer._id}: ${farmer.name}`,
              { farmerId: farmer._id, businessName: businessEntity.businessName },
              'BusinessEntityTransformer'
            );
          } else {
            // Check if already exists
            const existing = await businessEntityCollection.findOne({ _id: farmer._id });
            if (existing) {
              await businessEntityCollection.replaceOne({ _id: farmer._id }, businessEntity);
            } else {
              await businessEntityCollection.insertOne(businessEntity);
            }

            this.logger.debug(
              `Created business entity for farmer ${farmer._id}`,
              { farmerId: farmer._id, businessName: businessEntity.businessName },
              'BusinessEntityTransformer'
            );
          }

          updated++;
        } catch (error) {
          errors.push({
            recordId: farmer._id,
            recordType: 'Farmer',
            error: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
          });
        }
      }

      // Also create BusinessEntity records for UMKM_Owner users who don't have one
      await this.createBusinessEntitiesFromUserProfiles(businessEntityCollection, userCollection, dryRun, errors);

      this.logger.info(
        `Business entity transformation completed: ${updated} created, ${errors.length} errors`,
        { updated, errors: errors.length },
        'BusinessEntityTransformer'
      );

      return { updated, errors };
    } catch (error) {
      this.logger.error(
        'Business entity transformation failed',
        { error: error instanceof Error ? error.message : String(error) },
        'BusinessEntityTransformer'
      );
      throw error;
    }
  }

  /**
   * Transform a single Farmer document to BusinessEntity format
   */
  private transformFarmerToBusinessEntity(
    farmer: Record<string, any>,
    userId?: mongoose.Types.ObjectId
  ): Record<string, any> {
    return {
      _id: farmer._id, // Preserve original _id
      userId: userId || farmer.userId,
      businessName: farmer.name || `Business ${farmer._id}`, // name → businessName
      businessAddress: farmer.location || '', // location → businessAddress
      industryCategory: mapProductToIndustryCategory(farmer.product), // product → industryCategory
      businessType: 'Mikro', // Default value for new field
      employeeCount: 0, // Default value for new field
      nib: farmer.nib,
      npwp: farmer.npwp,
      kycStatus: farmer.kycStatus || 'Unverified',
      // Preserve dashboardStats if they exist
      dashboardStats: {
        totalFundingReceived: farmer.dashboardStats?.totalFundingReceived || 0,
        fundingGrowthPercent: farmer.dashboardStats?.fundingGrowthPercent || 0,
        activeProjects: farmer.dashboardStats?.activeProjects || 0,
        salesRevenue: farmer.dashboardStats?.salesRevenue || 0,
        salesLabel: farmer.dashboardStats?.salesLabel || 'YTD',
      },
      createdAt: farmer.createdAt || new Date(),
      updatedAt: new Date(),
    };
  }

  /**
   * Create BusinessEntity records for UMKM_Owner users who have umkmProfile
   * but no existing BusinessEntity record
   */
  private async createBusinessEntitiesFromUserProfiles(
    businessEntityCollection: mongoose.mongo.Collection,
    userCollection: mongoose.mongo.Collection,
    dryRun: boolean,
    errors: TransformError[]
  ): Promise<void> {
    this.logger.info(
      'Creating BusinessEntity records from UMKM_Owner profiles',
      undefined,
      'BusinessEntityTransformer'
    );

    const umkmOwners = await userCollection.find({
      role: 'UMKM_Owner',
      umkmProfile: { $exists: true }
    }).toArray();

    let created = 0;

    for (const user of umkmOwners) {
      try {
        // Check if BusinessEntity already exists for this user
        const existing = await businessEntityCollection.findOne({ userId: user._id });
        if (existing) continue;

        const profile = user.umkmProfile;
        const businessEntity = {
          userId: user._id,
          businessName: profile.businessName || user.name,
          businessAddress: profile.businessAddress || '',
          industryCategory: mapProductToIndustryCategory(profile.businessCategory) as IndustryCategory,
          businessType: 'Mikro' as const,
          employeeCount: profile.employeeCount || 0,
          kycStatus: user.kycStatus || 'Unverified',
          kycDocuments: {
            ktpOwnerUrl: profile.kycKTPUrl,
            nibUrl: profile.kycBusinessLicenseUrl,
          },
          dashboardStats: {
            totalFundingReceived: 0,
            fundingGrowthPercent: 0,
            activeProjects: 0,
            salesRevenue: 0,
            salesLabel: 'YTD',
          },
          createdAt: user.createdAt || new Date(),
          updatedAt: new Date(),
        };

        if (dryRun) {
          this.logger.debug(
            `[DRY RUN] Would create business entity for UMKM_Owner ${user._id}`,
            { userId: user._id },
            'BusinessEntityTransformer'
          );
        } else {
          await businessEntityCollection.insertOne(businessEntity);
          created++;
        }
      } catch (error) {
        errors.push({
          recordId: user._id,
          recordType: 'User',
          error: `Failed to create BusinessEntity: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    }

    this.logger.info(
      `Created ${created} business entities from user profiles`,
      { created },
      'BusinessEntityTransformer'
    );
  }

  /**
   * Validate transformed business entities
   */
  async validateTransformedBusinessEntities(): Promise<{ valid: boolean; errors: string[] }> {
    this.logger.info('Validating transformed business entities', undefined, 'BusinessEntityTransformer');

    const businessEntityCollection = mongoose.connection.db!.collection('businessentities');
    const errors: string[] = [];

    // Check all entities have required fields
    const missingBusinessName = await businessEntityCollection.countDocuments({
      businessName: { $exists: false }
    });

    if (missingBusinessName > 0) {
      errors.push(`${missingBusinessName} business entities missing businessName`);
    }

    const missingIndustryCategory = await businessEntityCollection.countDocuments({
      industryCategory: { $exists: false }
    });

    if (missingIndustryCategory > 0) {
      errors.push(`${missingIndustryCategory} business entities missing industryCategory`);
    }

    const validCategories = ['Kuliner', 'Fashion', 'Teknologi', 'Jasa', 'Manufaktur', 'Retail', 'Pertanian', 'Lainnya'];
    const invalidCategory = await businessEntityCollection.countDocuments({
      industryCategory: { $nin: validCategories }
    });

    if (invalidCategory > 0) {
      errors.push(`${invalidCategory} business entities have invalid industryCategory`);
    }

    const valid = errors.length === 0;

    this.logger.info(
      `Business entity validation ${valid ? 'passed' : 'failed'}`,
      { valid, errorCount: errors.length },
      'BusinessEntityTransformer'
    );

    return { valid, errors };
  }
}
