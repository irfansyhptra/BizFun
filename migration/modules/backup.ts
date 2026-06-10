/**
 * Backup module for creating and restoring database backups
 * 
 * Provides functionality to backup collections before migration and restore them if needed.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import mongoose from 'mongoose';
import { BackupInfo, MigrationConfig, COLLECTION_NAMES } from '../types';
import { Logger } from './logger';
import { DatabaseModule } from './database';

/**
 * Backup and restore functionality for migration safety
 */
export class BackupModule {
  private config: MigrationConfig;
  private logger: Logger;
  private database: DatabaseModule;

  constructor(config: MigrationConfig, logger: Logger, database: DatabaseModule) {
    this.config = config;
    this.logger = logger;
    this.database = database;
  }

  /**
   * Create a complete backup of all relevant collections
   */
  async createBackup(): Promise<BackupInfo> {
    this.logger.info('Starting database backup', undefined, 'BackupModule');

    const timestamp = new Date();
    // Format: backup_YYYYMMDD_HHmmss
    const year = timestamp.getFullYear();
    const month = String(timestamp.getMonth() + 1).padStart(2, '0');
    const day = String(timestamp.getDate()).padStart(2, '0');
    const hours = String(timestamp.getHours()).padStart(2, '0');
    const minutes = String(timestamp.getMinutes()).padStart(2, '0');
    const seconds = String(timestamp.getSeconds()).padStart(2, '0');
    const timestampStr = `${year}${month}${day}_${hours}${minutes}${seconds}`;
    const backupPath = path.join(this.config.backupPath, `backup_${timestampStr}`);

    // Create backup directory
    if (!fs.existsSync(backupPath)) {
      fs.mkdirSync(backupPath, { recursive: true });
    }

    const collections = await this.getCollectionsToBackup();
    const checksums: Record<string, string> = {};
    let totalSize = 0;

    for (const collectionName of collections) {
      try {
        this.logger.debug(`Backing up collection: ${collectionName}`, undefined, 'BackupModule');
        
        const collection = mongoose.connection.db!.collection(collectionName);
        const documents = await collection.find({}).toArray();
        
        const filePath = path.join(backupPath, `${collectionName}.json`);
        const jsonContent = JSON.stringify(documents, null, 2);
        
        fs.writeFileSync(filePath, jsonContent, 'utf-8');
        
        // Calculate checksum for integrity verification
        const checksum = this.calculateChecksum(jsonContent);
        checksums[collectionName] = checksum;
        
        const fileStats = fs.statSync(filePath);
        totalSize += fileStats.size;
        
        this.logger.info(
          `Backed up ${collectionName}: ${documents.length} documents, ${fileStats.size} bytes`,
          { count: documents.length, size: fileStats.size },
          'BackupModule'
        );
      } catch (error) {
        this.logger.error(
          `Failed to backup collection ${collectionName}`,
          { error: error instanceof Error ? error.message : String(error) },
          'BackupModule'
        );
        throw error;
      }
    }

    // Save backup metadata
    const backupInfo: BackupInfo = {
      backupPath,
      timestamp,
      collections,
      sizeBytes: totalSize,
      checksums
    };

    const metadataPath = path.join(backupPath, 'backup_info.json');
    fs.writeFileSync(metadataPath, JSON.stringify(backupInfo, null, 2), 'utf-8');

    this.logger.info(
      'Backup completed successfully',
      { 
        path: backupPath, 
        collections: collections.length, 
        totalSize 
      },
      'BackupModule'
    );

    return backupInfo;
  }

  /**
   * Restore database from a backup
   */
  async restore(backupPath: string): Promise<void> {
    this.logger.info('Starting database restore', { backupPath }, 'BackupModule');

    // Verify backup exists
    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup path does not exist: ${backupPath}`);
    }

    // Load backup metadata
    const metadataPath = path.join(backupPath, 'backup_info.json');
    if (!fs.existsSync(metadataPath)) {
      throw new Error('Backup metadata not found');
    }

    const backupInfo: BackupInfo = JSON.parse(
      fs.readFileSync(metadataPath, 'utf-8')
    );

    this.logger.info(
      'Backup metadata loaded',
      { 
        timestamp: backupInfo.timestamp, 
        collections: backupInfo.collections.length 
      },
      'BackupModule'
    );

    // Verify backup integrity
    await this.verifyBackupIntegrity(backupPath, backupInfo);

    // Restore each collection
    for (const collectionName of backupInfo.collections) {
      try {
        this.logger.debug(`Restoring collection: ${collectionName}`, undefined, 'BackupModule');

        const filePath = path.join(backupPath, `${collectionName}.json`);
        const jsonContent = fs.readFileSync(filePath, 'utf-8');
        const documents = JSON.parse(jsonContent);

        // Drop existing collection
        const exists = await this.database.collectionExists(collectionName);
        if (exists) {
          await this.database.dropCollection(collectionName);
        }

        // Insert documents
        if (documents.length > 0) {
          const collection = mongoose.connection.db!.collection(collectionName);
          await collection.insertMany(documents);
        }

        this.logger.info(
          `Restored ${collectionName}: ${documents.length} documents`,
          { count: documents.length },
          'BackupModule'
        );
      } catch (error) {
        this.logger.error(
          `Failed to restore collection ${collectionName}`,
          { error: error instanceof Error ? error.message : String(error) },
          'BackupModule'
        );
        throw error;
      }
    }

    this.logger.info('Database restore completed successfully', undefined, 'BackupModule');
  }

  /**
   * Verify backup integrity using checksums
   */
  async verifyBackupIntegrity(backupPath: string, backupInfo: BackupInfo): Promise<void> {
    this.logger.info('Verifying backup integrity', undefined, 'BackupModule');

    for (const collectionName of backupInfo.collections) {
      const filePath = path.join(backupPath, `${collectionName}.json`);
      
      if (!fs.existsSync(filePath)) {
        throw new Error(`Backup file missing for collection: ${collectionName}`);
      }

      const jsonContent = fs.readFileSync(filePath, 'utf-8');
      const checksum = this.calculateChecksum(jsonContent);
      const expectedChecksum = backupInfo.checksums[collectionName];

      if (checksum !== expectedChecksum) {
        throw new Error(
          `Checksum mismatch for ${collectionName}. Expected: ${expectedChecksum}, Got: ${checksum}`
        );
      }
    }

    this.logger.info('Backup integrity verified', undefined, 'BackupModule');
  }

  /**
   * Get list of collections that should be backed up
   */
  private async getCollectionsToBackup(): Promise<string[]> {
    const allCollections = await this.database.getCollections();
    
    // Filter to only backup relevant collections
    const relevantCollections: string[] = [
      COLLECTION_NAMES.OLD_USERS,
      COLLECTION_NAMES.OLD_FARMERS,
      COLLECTION_NAMES.OLD_FARM_PROJECTS,
      COLLECTION_NAMES.OLD_CAMPAIGNS,
      COLLECTION_NAMES.INVESTMENTS,
      COLLECTION_NAMES.PRODUCTS,
      COLLECTION_NAMES.ORDERS,
      COLLECTION_NAMES.TRANSACTIONS,
      COLLECTION_NAMES.NOTIFICATIONS
    ];

    return allCollections.filter(name => 
      relevantCollections.includes(name) && !name.startsWith('system.')
    );
  }

  /**
   * Calculate SHA-256 checksum of content
   */
  private calculateChecksum(content: string): string {
    return crypto
      .createHash('sha256')
      .update(content, 'utf-8')
      .digest('hex');
  }

  /**
   * List all available backups
   */
  listBackups(): BackupInfo[] {
    if (!fs.existsSync(this.config.backupPath)) {
      return [];
    }

    const backups: BackupInfo[] = [];
    const entries = fs.readdirSync(this.config.backupPath, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith('backup_')) {
        const metadataPath = path.join(this.config.backupPath, entry.name, 'backup_info.json');
        
        if (fs.existsSync(metadataPath)) {
          const backupInfo: BackupInfo = JSON.parse(
            fs.readFileSync(metadataPath, 'utf-8')
          );
          backups.push(backupInfo);
        }
      }
    }

    // Sort by timestamp, most recent first
    return backups.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  /**
   * Delete old backups, keeping only the most recent N backups
   */
  cleanOldBackups(keepCount: number = 5): void {
    const backups = this.listBackups();
    
    if (backups.length <= keepCount) {
      this.logger.info(`Only ${backups.length} backups exist, no cleanup needed`, undefined, 'BackupModule');
      return;
    }

    const backupsToDelete = backups.slice(keepCount);
    
    for (const backup of backupsToDelete) {
      try {
        fs.rmSync(backup.backupPath, { recursive: true, force: true });
        this.logger.info(`Deleted old backup: ${backup.backupPath}`, undefined, 'BackupModule');
      } catch (error) {
        this.logger.warn(
          `Failed to delete backup: ${backup.backupPath}`,
          { error: error instanceof Error ? error.message : String(error) },
          'BackupModule'
        );
      }
    }

    this.logger.info(`Cleaned up ${backupsToDelete.length} old backups`, undefined, 'BackupModule');
  }
}
