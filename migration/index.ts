/**
 * Main migration orchestrator
 *
 * Entry point for the BizFun migration process.
 * Coordinates backup, validation, transformation, and rollback operations.
 * 
 * Phases:
 * 1. Backup all collections
 * 2. Pre-migration validation (abort on failure)
 * 3. Execute all transformations (users, business entities, projects, campaigns)
 * 4. Verify referential integrity
 * 5. Post-migration validation
 * 6. Generate comprehensive migration report
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { MigrationConfig, MigrationResult, MigrationReport, BackupInfo } from './types';
import { Logger } from './modules/logger';
import { DatabaseModule } from './modules/database';
import { BackupModule } from './modules/backup';
import { RollbackModule } from './modules/rollback';
import { PreMigrationValidator } from './validators/pre-migration-validator';
import { PostMigrationValidator } from './validators/post-migration-validator';
import { UserTransformer } from './transformers/user-transformer';
import { CampaignTransformer } from './transformers/campaign-transformer';
import { ProjectTransformer } from './transformers/project-transformer';
import { BusinessEntityTransformer } from './transformers/business-entity-transformer';

// Load environment variables
dotenv.config();

/**
 * Configuration for the migration process
 */
export interface MigrationOrchestratorConfig extends MigrationConfig {
  /** Path to store log files */
  logDir?: string;
}

/**
 * Main orchestrator for the BizFun migration process
 */
export class MigrationOrchestrator {
  private config: MigrationConfig;
  private logger: Logger;
  private database: DatabaseModule;
  private backup: BackupModule;
  private rollback: RollbackModule;
  private preValidator: PreMigrationValidator;
  private postValidator: PostMigrationValidator;
  private userTransformer: UserTransformer;
  private campaignTransformer: CampaignTransformer;
  private projectTransformer: ProjectTransformer;
  private businessEntityTransformer: BusinessEntityTransformer;

  constructor(config: MigrationConfig) {
    this.config = config;

    // Initialize logger with log directory
    const logDir = path.join(config.backupPath, 'logs');
    this.logger = new Logger(config, logDir);

    // Initialize database
    this.database = new DatabaseModule(config);

    // Initialize backup and rollback modules
    this.backup = new BackupModule(config, this.logger, this.database);
    this.rollback = new RollbackModule(config, this.logger, this.database);

    // Initialize validators
    this.preValidator = new PreMigrationValidator(this.logger, this.database);
    this.postValidator = new PostMigrationValidator(this.logger, this.database);

    // Initialize transformers
    this.userTransformer = new UserTransformer(this.logger);
    this.campaignTransformer = new CampaignTransformer(this.logger);
    this.projectTransformer = new ProjectTransformer(this.logger);
    this.businessEntityTransformer = new BusinessEntityTransformer(this.logger);
  }

  /**
   * Execute the complete migration process
   */
  async execute(): Promise<MigrationResult> {
    const startTime = Date.now();
    const report: Partial<MigrationReport> = {
      usersUpdated: 0,
      businessEntitiesCreated: 0,
      projectsTransformed: 0,
      campaignsUpdated: 0,
      investmentsVerified: 0,
      validationResults: [],
      startTime: new Date(),
    };

    this.logger.info('========================================');
    this.logger.info('Starting BizFun Migration Process');
    this.logger.info('========================================');
    this.logger.info(`Mode: ${this.config.dryRun ? 'DRY RUN (no changes)' : 'LIVE MIGRATION'}`);
    this.logger.info(`Batch size: ${this.config.batchSize}`);

    let backupInfo: BackupInfo | null = null;

    try {
      // === Phase 1: Connect to database ===
      this.logger.info('');
      this.logger.info('Phase 1: Connecting to database');
      await this.database.connect();

      // === Phase 2: Pre-migration validation ===
      this.logger.info('');
      this.logger.info('Phase 2: Running pre-migration validation');
      
      // Capture pre-migration counts for later comparison
      await this.postValidator.capturePreMigrationCounts();

      const preValidation = await this.preValidator.runAll();
      report.validationResults!.push(preValidation);

      if (!preValidation.passed) {
        throw new Error(
          `Pre-migration validation failed with ${preValidation.errors.length} error(s). ` +
          `First error: ${preValidation.errors[0]?.actual || preValidation.message}`
        );
      }

      this.logger.info('✅ Pre-migration validation passed');

      // === Phase 3: Create backup ===
      this.logger.info('');
      this.logger.info('Phase 3: Creating database backup');
      backupInfo = await this.backup.createBackup();
      this.logger.info(`✅ Backup created at: ${backupInfo.backupPath}`);

      if (this.config.dryRun) {
        this.logger.info('');
        this.logger.info('[DRY RUN] Skipping actual data transformations');
        this.logger.info('[DRY RUN] The following transformations would be performed:');
      }

      // === Phase 4: Execute migrations ===
      this.logger.info('');
      this.logger.info('Phase 4: Executing data transformations');

      // 4.1: Transform user roles (Petani → UMKM_Owner, Konsumen → Consumer)
      this.logger.info('');
      this.logger.info('4.1: Transforming user roles');
      const roleResult = await this.userTransformer.transformUserRoles(this.config.dryRun);
      report.usersUpdated! += roleResult.updated;
      if (roleResult.errors.length > 0) {
        this.logger.warn(`User role transformation: ${roleResult.errors.length} errors`);
      }

      // 4.2: Transform user profiles (petaniProfile → umkmProfile)
      this.logger.info('');
      this.logger.info('4.2: Transforming user profiles');
      const profileResult = await this.userTransformer.transformUserProfiles(this.config.dryRun);
      report.usersUpdated! += profileResult.updated;
      if (profileResult.errors.length > 0) {
        this.logger.warn(`User profile transformation: ${profileResult.errors.length} errors`);
      }

      // 4.3: Transform Farmers to BusinessEntities
      this.logger.info('');
      this.logger.info('4.3: Transforming Farmer → Business_Entity');
      const entityResult = await this.businessEntityTransformer.transformBusinessEntities(this.config.dryRun);
      report.businessEntitiesCreated! += entityResult.updated;
      if (entityResult.errors.length > 0) {
        this.logger.warn(`Business entity transformation: ${entityResult.errors.length} errors`);
      }

      // 4.4: Transform FarmProjects to BusinessProjects
      this.logger.info('');
      this.logger.info('4.4: Transforming FarmProject → BusinessProject');
      const projectResult = await this.projectTransformer.transformProjects(this.config.dryRun);
      report.projectsTransformed! += projectResult.updated;
      if (projectResult.errors.length > 0) {
        this.logger.warn(`Project transformation: ${projectResult.errors.length} errors`);
      }

      // 4.5: Transform Campaigns
      this.logger.info('');
      this.logger.info('4.5: Transforming campaigns');
      const campaignResult = await this.campaignTransformer.transformCampaigns(this.config.dryRun);
      report.campaignsUpdated! += campaignResult.updated;
      if (campaignResult.errors.length > 0) {
        this.logger.warn(`Campaign transformation: ${campaignResult.errors.length} errors`);
      }

      // === Phase 5: Verify referential integrity ===
      this.logger.info('');
      this.logger.info('Phase 5: Verifying referential integrity');

      if (!this.config.dryRun) {
        const integrityErrors: import('./types').ValidationError[] = [];
        await this.postValidator.validateInvestmentReferences(integrityErrors);

        if (integrityErrors.length > 0) {
          this.logger.warn(
            `Referential integrity check found ${integrityErrors.length} issue(s)`,
            { errors: integrityErrors.map(e => e.actual) }
          );
        } else {
          this.logger.info('✅ Referential integrity verified');
        }

        // Track investments verified count
        const investExists = await this.database.collectionExists('investments');
        if (investExists) {
          report.investmentsVerified = await this.database.getCollectionCount('investments');
        }
      }

      // === Phase 6: Post-migration validation ===
      this.logger.info('');
      this.logger.info('Phase 6: Running post-migration validation');

      if (!this.config.dryRun) {
        const postValidation = await this.postValidator.runAll();
        report.validationResults!.push(postValidation);

        if (!postValidation.passed) {
          throw new Error(
            `Post-migration validation failed with ${postValidation.errors.length} error(s). ` +
            `First error: ${postValidation.errors[0]?.actual || postValidation.message}`
          );
        }

        this.logger.info('✅ Post-migration validation passed');
      } else {
        this.logger.info('[DRY RUN] Skipping post-migration validation');
      }

      // === Phase 7: Generate report ===
      report.endTime = new Date();
      const duration = Date.now() - startTime;

      this.logger.info('');
      this.logger.info('========================================');
      this.logger.info(`✅ Migration ${this.config.dryRun ? '[DRY RUN] ' : ''}completed successfully!`);
      this.logger.info('========================================');
      this.logger.info(`Duration: ${(duration / 1000).toFixed(2)} seconds`);
      this.logger.info(`Users updated: ${report.usersUpdated}`);
      this.logger.info(`Business entities created: ${report.businessEntitiesCreated}`);
      this.logger.info(`Projects transformed: ${report.projectsTransformed}`);
      this.logger.info(`Campaigns updated: ${report.campaignsUpdated}`);
      this.logger.info(`Investments verified: ${report.investmentsVerified}`);

      return {
        success: true,
        duration,
        recordsProcessed: (report.usersUpdated || 0) +
          (report.businessEntitiesCreated || 0) +
          (report.projectsTransformed || 0) +
          (report.campaignsUpdated || 0),
        errors: [],
        backupPath: backupInfo?.backupPath,
        report: report as MigrationReport,
      };

    } catch (error) {
      this.logger.error('');
      this.logger.error('========================================');
      this.logger.error('❌ Migration failed!');
      this.logger.error('========================================');
      this.logger.error(
        'Error details',
        { error: error instanceof Error ? error.message : String(error) }
      );

      // Automatic rollback on failure (skip if dry run)
      if (!this.config.dryRun && backupInfo) {
        this.logger.info('');
        this.logger.info('Initiating automatic rollback...');
        try {
          await this.rollback.restore(backupInfo.backupPath);
          this.logger.info('✅ Rollback completed successfully');
        } catch (rollbackError) {
          this.logger.error(
            '❌ Rollback also failed!',
            { error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError) }
          );
          this.logger.error('CRITICAL: Database may be in inconsistent state. Manual intervention required.');
        }
      } else if (!this.config.dryRun && !backupInfo) {
        this.logger.warn('No backup available for rollback - database may be in inconsistent state');
      }

      report.endTime = new Date();
      const duration = Date.now() - startTime;

      return {
        success: false,
        duration,
        recordsProcessed: 0,
        errors: [{
          code: 'MIGRATION_FAILED',
          message: error instanceof Error ? error.message : String(error),
          timestamp: new Date(),
        }],
        report: report as MigrationReport,
      };

    } finally {
      // Cleanup: Close database connection
      await this.database.disconnect();

      // Log file location
      const logFilePath = this.logger.getLogFilePath();
      if (logFilePath) {
        this.logger.info(`Logs saved to: ${logFilePath}`);
      }
    }
  }

  /**
   * Run in dry-run mode: validates without committing changes
   */
  async dryRun(): Promise<MigrationResult> {
    const dryRunConfig = { ...this.config, dryRun: true };
    const dryRunOrchestrator = new MigrationOrchestrator(dryRunConfig);

    this.logger.info('Starting DRY RUN migration preview');
    this.logger.info('No changes will be made to the database');
    
    return dryRunOrchestrator.execute();
  }

  /**
   * Rollback to a specific backup
   */
  async rollbackTo(backupPath: string): Promise<void> {
    this.logger.info('Starting manual rollback', { backupPath });

    try {
      await this.database.connect();
      await this.rollback.restore(backupPath);
      this.logger.info('✅ Rollback completed successfully');
    } catch (error) {
      this.logger.error(
        'Rollback failed',
        { error: error instanceof Error ? error.message : String(error) }
      );
      throw error;
    } finally {
      await this.database.disconnect();
    }
  }

  /**
   * Rollback to the most recent backup
   */
  async rollbackToLatest(): Promise<void> {
    const backups = this.rollback.listBackups();

    if (backups.length === 0) {
      throw new Error('No backups available for rollback');
    }

    const latestBackup = backups[0];
    this.logger.info(`Rolling back to most recent backup: ${latestBackup.backupPath}`);
    await this.rollbackTo(latestBackup.backupPath);
  }

  /**
   * List all available backups
   */
  listBackups() {
    return this.rollback.listBackups();
  }

  /**
   * Preview what rollback would do
   */
  async previewRollback(backupPath?: string): Promise<ReturnType<RollbackModule['previewRollback']>> {
    const backups = this.rollback.listBackups();
    const targetPath = backupPath || backups[0]?.backupPath;

    if (!targetPath) {
      throw new Error('No backup path specified and no backups found');
    }

    return this.rollback.previewRollback(targetPath);
  }
}

/**
 * Create default migration configuration from environment variables
 */
export function createDefaultConfig(): MigrationConfig {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/bizfun';
  const backupPath = process.env.MIGRATION_BACKUP_PATH || path.join(process.cwd(), 'migration', 'backups');

  return {
    sourceDB: mongoUri,
    backupPath,
    dryRun: process.env.MIGRATION_DRY_RUN === 'true',
    batchSize: parseInt(process.env.MIGRATION_BATCH_SIZE || '100', 10),
    logLevel: (process.env.MIGRATION_LOG_LEVEL as MigrationConfig['logLevel']) || 'info',
  };
}

/**
 * Main execution function for CLI usage
 */
export async function main() {
  const config = createDefaultConfig();
  const orchestrator = new MigrationOrchestrator(config);

  const result = await orchestrator.execute();

  if (result.success) {
    console.log('\n✅ Migration completed successfully!');
    console.log(`Records processed: ${result.recordsProcessed}`);
    console.log(`Duration: ${(result.duration / 1000).toFixed(2)}s`);
    if (result.backupPath) {
      console.log(`Backup saved at: ${result.backupPath}`);
    }
    process.exit(0);
  } else {
    console.error('\n❌ Migration failed!');
    console.error(`Error: ${result.errors[0]?.message || 'Unknown error'}`);
    process.exit(1);
  }
}

// Run migration if executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}
