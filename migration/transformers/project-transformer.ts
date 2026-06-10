/**
 * Project transformer for migrating FarmProject to BusinessProject
 *
 * Handles ID format conversion (PRJ-XXX → BIZ-XXX), field renames,
 * and collection rename from farmprojects to businessprojects.
 */

import mongoose from 'mongoose';
import { TransformResult, TransformError } from '../types';
import { Logger } from '../modules/logger';

/**
 * Regular expression to match old project ID format
 */
const OLD_PROJECT_ID_PATTERN = /^PRJ-(\d+)$/;

/**
 * Transforms project data from FarmProject to BusinessProject schema
 */
export class ProjectTransformer {
  private logger: Logger;
  /** ID mapping table: old projectId → new projectId */
  private idMapping: Map<string, string> = new Map();

  constructor(logger: Logger) {
    this.logger = logger;
  }

  /**
   * Transform all farm projects to business projects
   * Reads from farmprojects collection, writes to businessprojects collection
   */
  async transformProjects(dryRun: boolean = false): Promise<TransformResult> {
    this.logger.info('Starting project transformation', undefined, 'ProjectTransformer');

    const farmProjectCollection = mongoose.connection.db!.collection('farmprojects');
    const businessProjectCollection = mongoose.connection.db!.collection('businessprojects');
    const errors: TransformError[] = [];
    let updated = 0;

    try {
      const farmProjects = await farmProjectCollection.find({}).toArray();

      this.logger.info(
        `Found ${farmProjects.length} farm projects to transform`,
        { count: farmProjects.length },
        'ProjectTransformer'
      );

      for (const project of farmProjects) {
        try {
          const transformed = this.transformProject(project);

          if (dryRun) {
            this.logger.debug(
              `[DRY RUN] Would transform project ${project._id}: ${project.projectId} → ${transformed.projectId}`,
              { oldId: project.projectId, newId: transformed.projectId },
              'ProjectTransformer'
            );
          } else {
            // Check if already exists in businessprojects
            const existing = await businessProjectCollection.findOne({ _id: project._id });
            if (existing) {
              await businessProjectCollection.replaceOne({ _id: project._id }, transformed);
            } else {
              await businessProjectCollection.insertOne(transformed);
            }

            this.logger.debug(
              `Transformed project ${project._id}: ${project.projectId} → ${transformed.projectId}`,
              { projectId: project._id, oldProjectId: project.projectId, newProjectId: transformed.projectId },
              'ProjectTransformer'
            );
          }

          // Record ID mapping
          if (project.projectId) {
            this.idMapping.set(project.projectId, transformed.projectId);
          }

          updated++;
        } catch (error) {
          errors.push({
            recordId: project._id,
            recordType: 'FarmProject',
            error: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
          });
        }
      }

      this.logger.info(
        `Project transformation completed: ${updated} transformed, ${errors.length} errors`,
        { updated, errors: errors.length, idMappingSize: this.idMapping.size },
        'ProjectTransformer'
      );

      return { updated, errors, idMapping: this.idMapping };
    } catch (error) {
      this.logger.error(
        'Project transformation failed',
        { error: error instanceof Error ? error.message : String(error) },
        'ProjectTransformer'
      );
      throw error;
    }
  }

  /**
   * Transform project IDs in related collections (investment references, etc.)
   */
  async updateProjectIdReferences(dryRun: boolean = false): Promise<TransformResult> {
    this.logger.info(
      'Updating project ID references in related collections',
      { mappingSize: this.idMapping.size },
      'ProjectTransformer'
    );

    const errors: TransformError[] = [];
    let updated = 0;

    if (this.idMapping.size === 0) {
      this.logger.warn(
        'No ID mapping available - run transformProjects() first',
        undefined,
        'ProjectTransformer'
      );
      return { updated: 0, errors: [] };
    }

    // Update project references in other collections if needed
    // Currently tracks via ownerId references which are ObjectIds, not projectId strings
    // This is a hook for future reference updates

    return { updated, errors };
  }

  /**
   * Transform a single farm project document to business project format
   */
  private transformProject(farmProject: Record<string, any>): Record<string, any> {
    return {
      _id: farmProject._id, // Preserve original MongoDB _id
      ownerId: farmProject.farmerId || farmProject.ownerId, // farmerId → ownerId
      projectId: this.transformProjectId(farmProject.projectId),
      title: farmProject.title,
      status: this.normalizeStatus(farmProject.status),
      fundingGoal: farmProject.fundingGoal,
      currentFunding: farmProject.currentFunding,
      progress: farmProject.progress || 0,
      completionDate: farmProject.harvestDate || farmProject.completionDate, // harvestDate → completionDate
      trackingId: farmProject.traceabilityId || farmProject.trackingId, // traceabilityId → trackingId
      description: farmProject.description,
      businessCategory: farmProject.businessCategory,
      createdAt: farmProject.createdAt || new Date(),
      updatedAt: new Date(),
    };
  }

  /**
   * Transform project ID from PRJ-XXX format to BIZ-XXX format
   */
  transformProjectId(projectId: string | undefined): string {
    if (!projectId) {
      // Generate a new BIZ ID if none exists
      return `BIZ-${Date.now()}`;
    }

    const match = projectId.match(OLD_PROJECT_ID_PATTERN);
    if (match) {
      const numericPart = match[1];
      return `BIZ-${numericPart}`;
    }

    // Already in BIZ format or unknown format
    if (projectId.startsWith('BIZ-')) {
      return projectId;
    }

    // Unknown format - prefix with BIZ-
    this.logger.warn(
      `Unexpected projectId format: ${projectId}, converting to BIZ format`,
      undefined,
      'ProjectTransformer'
    );
    return `BIZ-${projectId.replace(/[^0-9]/g, '') || Date.now()}`;
  }

  /**
   * Normalize status values to match new enum
   */
  private normalizeStatus(status: string | undefined): string {
    const statusMap: Record<string, string> = {
      'Cultivating': 'In_Progress',
      'Funding': 'Funding',
      'Completed': 'Completed',
      'Draft': 'Draft',
      'Cancelled': 'Cancelled',
      'In_Progress': 'In_Progress',
      // Legacy status values
      'Active': 'In_Progress',
      'Pending': 'Draft',
      'Finished': 'Completed',
      'Canceled': 'Cancelled',
    };

    if (!status) return 'Draft';
    return statusMap[status] || 'Draft';
  }

  /**
   * Get the ID mapping table (for use in reference updates)
   */
  getIdMapping(): Map<string, string> {
    return new Map(this.idMapping);
  }

  /**
   * Validate transformed projects
   */
  async validateTransformedProjects(): Promise<{ valid: boolean; errors: string[] }> {
    this.logger.info('Validating transformed projects', undefined, 'ProjectTransformer');

    const businessProjectCollection = mongoose.connection.db!.collection('businessprojects');
    const errors: string[] = [];

    // Check all projects have BIZ-XXX format IDs
    const allProjects = await businessProjectCollection.find({}).toArray();
    const invalidIds = allProjects.filter(p => !p.projectId || !/^BIZ-\d+$/.test(p.projectId));

    if (invalidIds.length > 0) {
      errors.push(`${invalidIds.length} business projects have invalid projectId format`);
    }

    // Check all projects have ownerId
    const missingOwner = await businessProjectCollection.countDocuments({
      ownerId: { $exists: false }
    });

    if (missingOwner > 0) {
      errors.push(`${missingOwner} business projects missing ownerId`);
    }

    // Check all projects have trackingId
    const missingTracking = await businessProjectCollection.countDocuments({
      trackingId: { $exists: false }
    });

    if (missingTracking > 0) {
      errors.push(`${missingTracking} business projects missing trackingId`);
    }

    const valid = errors.length === 0;

    this.logger.info(
      `Project validation ${valid ? 'passed' : 'failed'}`,
      { valid, errorCount: errors.length },
      'ProjectTransformer'
    );

    return { valid, errors };
  }
}
