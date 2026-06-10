/**
 * Rollback module for restoring database from backups
 * 
 * Provides functionality to restore MongoDB collections from backup files
 * after a failed migration. Handles renamed collections and comprehensive
 * error handling.
 */

import * as fs from 'fs';
import * as path from 'path';
import mongoose from 'mongoose';
import { BackupInfo, MigrationConfig } from '../types';
import { Logger } from './logger';
import { DatabaseModule } from './database';

/**
 * Rollback functionality for reverting failed migrations
 */
export class RollbackModule {
  private config: MigrationConfig;
  private logger: Logger;
  private database: DatabaseModule;

  /**
   * Collection rename mapping for rollback.
   * Key = new collection name, Value = old collection name.
   * Used to handle collection renames that occurred during migration.
   */
  private readonly RENAMED_COLLECTIONS: Record<string, string> = {
    'businessprojects': 'farmprojects',
    'businessentities': 'farmers',
  };

  constructor(config: MigrationConfig, logger: Logger, database: DatabaseModule) {
    this.config = config;
    this.logger = logger;
    this.database = database;
  }

  /**
   * Restore database from a specific backup directory
   */
  async restore(backupPath: string): Promise<void> {
    this.logger.info('========================================', undefined, 'RollbackModule');
    this.logger.info('Starting database rollback', { backupPath }, 'RollbackModule');
    this.logger.info('========================================', undefined, 'RollbackModule');

    // Verify backup directory exists
    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup path does not exist: ${backupPath}`);
    }

    // Load and verify backup metadata
    const metadataPath = path.join(backupPath, 'backup_info.json');
    if (!fs.existsSync(metadataPath)) {
      throw new Error(`Backup metadata not found at: ${metadataPath}`);
    }

    let backupInfo: BackupInfo;
    try {
      backupInfo = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
      this.logger.info(
        'Backup metadata loaded',
        {
          timestamp: backupInfo.timestamp,
          collections: backupInfo.collections.length,
          sizeBytes: backupInfo.sizeBytes
        },
        'RollbackModule'
      );
    } catch (error) {
      throw new Error(
        `Failed to parse backup metadata: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    // Verify backup integrity before proceeding
    await this.verifyBackupIntegrity(backupPath, backupInfo);

    // Step 1: Drop any new collections created during migration
    await this.dropMigrationCollections();

    // Step 2: Restore each backed-up collection
    let restoredCount = 0;
    let errorCount = 0;

    for (const collectionName of backupInfo.collections) {
      try {
        await this.restoreCollection(backupPath, collectionName);
        restoredCount++;
      } catch (error) {
        errorCount++;
        this.logger.error(
          `Failed to restore collection ${collectionName}`,
          { error: error instanceof Error ? error.message : String(error) },
          'RollbackModule'
        );
        // Continue restoring other collections even if one fails
      }
    }

    if (errorCount > 0) {
      throw new Error(
        `Rollback completed with ${errorCount} errors. ${restoredCount} collections restored successfully.`
      );
    }

    this.logger.info(
      'Rollback completed successfully',
      { restoredCollections: restoredCount },
      'RollbackModule'
    );
  }

  /**
   * Restore the most recent available backup
   */
  async restoreLatest(): Promise<string> {
    const backups = this.listBackups();

    if (backups.length === 0) {
      throw new Error('No backups available for rollback');
    }

    const latestBackup = backups[0];
    this.logger.info(
      'Restoring most recent backup',
      { backupPath: latestBackup.backupPath, timestamp: latestBackup.timestamp },
      'RollbackModule'
    );

    await this.restore(latestBackup.backupPath);
    return latestBackup.backupPath;
  }

  /**
   * List all available backups sorted by most recent first
   */
  listBackups(): BackupInfo[] {
    if (!fs.existsSync(this.config.backupPath)) {
      return [];
    }

    const backups: BackupInfo[] = [];

    try {
      const entries = fs.readdirSync(this.config.backupPath, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.isDirectory() && entry.name.startsWith('backup_')) {
          const metadataPath = path.join(this.config.backupPath, entry.name, 'backup_info.json');

          if (fs.existsSync(metadataPath)) {
            try {
              const backupInfo: BackupInfo = JSON.parse(
                fs.readFileSync(metadataPath, 'utf-8')
              );
              backups.push(backupInfo);
            } catch {
              this.logger.warn(
                `Could not read backup metadata: ${metadataPath}`,
                undefined,
                'RollbackModule'
              );
            }
          }
        }
      }
    } catch (error) {
      this.logger.error(
        'Failed to list backups',
        { error: error instanceof Error ? error.message : String(error) },
        'RollbackModule'
      );
    }

    // Sort by timestamp, most recent first
    return backups.sort((a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  /**
   * Restore a single collection from backup files
   */
  private async restoreCollection(backupPath: string, collectionName: string): Promise<void> {
    this.logger.debug(`Restoring collection: ${collectionName}`, undefined, 'RollbackModule');

    const filePath = path.join(backupPath, `${collectionName}.json`);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Backup file not found for collection: ${collectionName}`);
    }

    let documents: any[];
    try {
      const jsonContent = fs.readFileSync(filePath, 'utf-8');
      documents = JSON.parse(jsonContent);
    } catch (error) {
      throw new Error(
        `Failed to read backup file for ${collectionName}: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    // Drop existing collection if it exists
    const exists = await this.database.collectionExists(collectionName);
    if (exists) {
      this.logger.debug(`Dropping existing collection: ${collectionName}`, undefined, 'RollbackModule');
      await mongoose.connection.db!.dropCollection(collectionName);
    }

    // Insert restored documents
    if (documents.length > 0) {
      const collection = mongoose.connection.db!.collection(collectionName);
      await collection.insertMany(documents);
    }

    this.logger.info(
      `Restored collection ${collectionName}: ${documents.length} documents`,
      { collection: collectionName, count: documents.length },
      'RollbackModule'
    );
  }

  /**
   * Drop collections that were created during migration (not in original backup)
   */
  private async dropMigrationCollections(): Promise<void> {
    this.logger.info('Dropping migration-created collections', undefined, 'RollbackModule');

    // New collections created during migration that didn't exist before
    const migrationCreatedCollections = [
      'businessprojects',
      'businessentities',
    ];

    for (const collectionName of migrationCreatedCollections) {
      try {
        const exists = await this.database.collectionExists(collectionName);
        if (exists) {
          await mongoose.connection.db!.dropCollection(collectionName);
          this.logger.info(
            `Dropped migration collection: ${collectionName}`,
            undefined,
            'RollbackModule'
          );
        }
      } catch (error) {
        // Log but don't fail - collection may not exist
        this.logger.warn(
          `Failed to drop migration collection ${collectionName}`,
          { error: error instanceof Error ? error.message : String(error) },
          'RollbackModule'
        );
      }
    }
  }

  /**
   * Verify backup integrity using checksums before restoring
   */
  private async verifyBackupIntegrity(backupPath: string, backupInfo: BackupInfo): Promise<void> {
    this.logger.info('Verifying backup integrity before rollback', undefined, 'RollbackModule');

    const crypto = await import('crypto');

    for (const collectionName of backupInfo.collections) {
      const filePath = path.join(backupPath, `${collectionName}.json`);

      if (!fs.existsSync(filePath)) {
        throw new Error(
          `Backup file missing for collection: ${collectionName}`
        );
      }

      const jsonContent = fs.readFileSync(filePath, 'utf-8');
      const checksum = crypto
        .createHash('sha256')
        .update(jsonContent, 'utf-8')
        .digest('hex');

      const expectedChecksum = backupInfo.checksums?.[collectionName];

      if (expectedChecksum && checksum !== expectedChecksum) {
        throw new Error(
          `Checksum mismatch for ${collectionName}. ` +
          `Expected: ${expectedChecksum}, Got: ${checksum}. ` +
          `Backup file may be corrupted.`
        );
      }
    }

    this.logger.info('Backup integrity verified successfully', undefined, 'RollbackModule');
  }

  /**
   * Preview what rollback would do without actually executing it
   */
  async previewRollback(backupPath: string): Promise<{
    collectionsToRestore: string[];
    collectionsToDelete: string[];
    documentCounts: Record<string, number>;
  }> {
    this.logger.info('Previewing rollback operations', { backupPath }, 'RollbackModule');

    const metadataPath = path.join(backupPath, 'backup_info.json');
    if (!fs.existsSync(metadataPath)) {
      throw new Error(`Backup metadata not found at: ${metadataPath}`);
    }

    const backupInfo: BackupInfo = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
    const documentCounts: Record<string, number> = {};

    for (const collectionName of backupInfo.collections) {
      const filePath = path.join(backupPath, `${collectionName}.json`);
      if (fs.existsSync(filePath)) {
        const documents = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        documentCounts[collectionName] = documents.length;
      }
    }

    return {
      collectionsToRestore: backupInfo.collections,
      collectionsToDelete: ['businessprojects', 'businessentities'],
      documentCounts
    };
  }
}
