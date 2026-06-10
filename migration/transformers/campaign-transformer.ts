/**
 * Campaign transformer for migrating campaign data from FreshChain to BizFun
 *
 * Transforms field names, enum values, and adds new business-context fields
 * to campaign documents.
 */

import mongoose from 'mongoose';
import {
  TransformResult,
  TransformError,
  OldMilestone,
  NewMilestone,
  MILESTONE_MAPPING,
  IndustryCategory,
} from '../types';
import { Logger } from '../modules/logger';

/**
 * Mapping from old cost types to new cost types
 */
const COST_TYPE_MAP: Record<string, string> = {
  'Jasa': 'Service',
  'Operasional': 'Operational',
  'Logistik': 'Logistics',
  'Material': 'Material', // unchanged
};

/**
 * Map landArea (number in hectares) to descriptive project scale string
 */
function mapLandAreaToProjectScale(landArea: number | undefined): string {
  if (!landArea || landArea <= 0) return 'Kecil';
  if (landArea < 1) return 'Kecil';
  if (landArea < 5) return 'Menengah';
  return 'Besar';
}

/**
 * Map commodity/product name to industry category
 */
function mapCommodityToBusinessCategory(commodity: string | undefined): string {
  if (!commodity) return 'Lainnya';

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
    'Baju': 'Fashion',
    'Pakaian': 'Fashion',
    'Makanan': 'Kuliner',
    'Minuman': 'Kuliner',
    'Olahan': 'Kuliner',
    'Software': 'Teknologi',
    'Aplikasi': 'Teknologi',
    'Jasa': 'Jasa',
    'Konsultasi': 'Jasa',
  };

  // Exact match
  const exact = categoryMap[commodity];
  if (exact) return exact;

  // Partial match
  const lower = commodity.toLowerCase();
  for (const [key, value] of Object.entries(categoryMap)) {
    if (lower.includes(key.toLowerCase())) return value;
  }

  return 'Lainnya';
}

/**
 * Transforms campaign-related data for migration
 */
export class CampaignTransformer {
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  /**
   * Transform all campaigns from old schema to new BizFun schema
   */
  async transformCampaigns(dryRun: boolean = false): Promise<TransformResult> {
    this.logger.info('Starting campaign transformation', undefined, 'CampaignTransformer');

    const campaignCollection = mongoose.connection.db!.collection('campaigns');
    const errors: TransformError[] = [];
    let updated = 0;

    try {
      const campaigns = await campaignCollection.find({}).toArray();

      this.logger.info(
        `Found ${campaigns.length} campaigns to transform`,
        { count: campaigns.length },
        'CampaignTransformer'
      );

      for (const campaign of campaigns) {
        try {
          const update = this.buildCampaignUpdate(campaign);

          if (dryRun) {
            this.logger.debug(
              `[DRY RUN] Would transform campaign ${campaign._id}`,
              { update },
              'CampaignTransformer'
            );
          } else {
            await campaignCollection.updateOne(
              { _id: campaign._id },
              update
            );

            this.logger.debug(
              `Transformed campaign ${campaign._id}`,
              { campaignId: campaign._id },
              'CampaignTransformer'
            );
          }

          updated++;
        } catch (error) {
          errors.push({
            recordId: campaign._id,
            recordType: 'Campaign',
            error: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
          });
        }
      }

      this.logger.info(
        `Campaign transformation completed: ${updated} updated, ${errors.length} errors`,
        { updated, errors: errors.length },
        'CampaignTransformer'
      );

      return { updated, errors };
    } catch (error) {
      this.logger.error(
        'Campaign transformation failed',
        { error: error instanceof Error ? error.message : String(error) },
        'CampaignTransformer'
      );
      throw error;
    }
  }

  /**
   * Build the MongoDB update operation for a single campaign
   */
  private buildCampaignUpdate(campaign: Record<string, any>): Record<string, any> {
    const setFields: Record<string, any> = {};

    // Map commodity → businessCategory
    if (campaign.commodity && !campaign.businessCategory) {
      setFields.businessCategory = mapCommodityToBusinessCategory(campaign.commodity);
    }

    // Map landArea → projectScale
    if (campaign.landArea !== undefined && !campaign.projectScale) {
      setFields.projectScale = mapLandAreaToProjectScale(campaign.landArea);
    }

    // Map targetHarvest → expectedOutcome
    if (campaign.targetHarvest && !campaign.expectedOutcome) {
      setFields.expectedOutcome = campaign.targetHarvest;
    }

    // Map farmerId → ownerId
    if (campaign.farmerId && !campaign.ownerId) {
      setFields.ownerId = campaign.farmerId;
    }

    // Transform activities: milestones and cost types
    if (campaign.activities && Array.isArray(campaign.activities)) {
      setFields.activities = campaign.activities.map((activity: any) => ({
        ...activity,
        milestone: this.transformMilestone(activity.milestone),
        items: Array.isArray(activity.items)
          ? activity.items.map((item: any) => ({
              ...item,
              costType: this.transformCostType(item.costType),
            }))
          : activity.items,
      }));
    }

    // Add default values for new returnSimulation fields
    if (campaign.returnSimulation) {
      if (campaign.returnSimulation.profitMargin === undefined) {
        setFields['returnSimulation.profitMargin'] = 0;
      }
      if (campaign.returnSimulation.riskFactors === undefined) {
        setFields['returnSimulation.riskFactors'] = [];
      }
    }

    return { $set: setFields };
  }

  /**
   * Transform milestone value from old to new enum
   */
  private transformMilestone(milestone: string): string {
    const mapped = MILESTONE_MAPPING[milestone as OldMilestone];
    if (mapped) return mapped;

    // If already new value, keep it
    const newValues: NewMilestone[] = ['Planning', 'Launch', 'Operation', 'Completion'];
    if (newValues.includes(milestone as NewMilestone)) return milestone;

    this.logger.warn(
      `Unknown milestone value: ${milestone}, keeping as-is`,
      undefined,
      'CampaignTransformer'
    );
    return milestone;
  }

  /**
   * Transform cost type value from old to new
   */
  private transformCostType(costType: string): string {
    const mapped = COST_TYPE_MAP[costType];
    if (mapped) return mapped;

    // If already new value, keep it
    const newValues = ['Material', 'Service', 'Operational', 'Logistics', 'Marketing', 'Technology'];
    if (newValues.includes(costType)) return costType;

    this.logger.warn(
      `Unknown cost type: ${costType}, keeping as-is`,
      undefined,
      'CampaignTransformer'
    );
    return costType;
  }

  /**
   * Validate transformed campaigns
   */
  async validateTransformedCampaigns(): Promise<{ valid: boolean; errors: string[] }> {
    this.logger.info('Validating transformed campaigns', undefined, 'CampaignTransformer');

    const campaignCollection = mongoose.connection.db!.collection('campaigns');
    const errors: string[] = [];

    // Check for old milestone values
    const oldMilestoneValues: OldMilestone[] = ['Persiapan', 'Penanaman', 'Pemeliharaan', 'Panen'];
    const campaignsWithOldMilestones = await campaignCollection.countDocuments({
      'activities.milestone': { $in: oldMilestoneValues }
    });

    if (campaignsWithOldMilestones > 0) {
      errors.push(`${campaignsWithOldMilestones} campaigns still have old milestone values`);
    }

    // Check for old cost type values
    const oldCostTypes = ['Jasa', 'Operasional', 'Logistik'];
    const campaignsWithOldCostTypes = await campaignCollection.countDocuments({
      'activities.items.costType': { $in: oldCostTypes }
    });

    if (campaignsWithOldCostTypes > 0) {
      errors.push(`${campaignsWithOldCostTypes} campaigns still have old cost type values`);
    }

    // Check all campaigns have ownerId
    const campaignsWithoutOwnerId = await campaignCollection.countDocuments({
      ownerId: { $exists: false }
    });

    if (campaignsWithoutOwnerId > 0) {
      errors.push(`${campaignsWithoutOwnerId} campaigns missing ownerId field`);
    }

    const valid = errors.length === 0;

    this.logger.info(
      `Campaign validation ${valid ? 'passed' : 'failed'}`,
      { valid, errorCount: errors.length },
      'CampaignTransformer'
    );

    return { valid, errors };
  }
}
