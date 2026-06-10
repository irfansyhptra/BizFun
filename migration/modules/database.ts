/**
 * Database connection and management module
 * 
 * Handles MongoDB connection lifecycle for migration operations.
 */

import mongoose from 'mongoose';
import { MigrationConfig } from '../types';

/**
 * Database connection manager for migration operations
 */
export class DatabaseModule {
  private connection: typeof mongoose | null = null;
  private config: MigrationConfig;

  constructor(config: MigrationConfig) {
    this.config = config;
  }

  /**
   * Establish connection to MongoDB
   */
  async connect(): Promise<void> {
    if (this.connection) {
      console.log('Database already connected');
      return;
    }

    try {
      console.log('Connecting to database...');
      this.connection = await mongoose.connect(this.config.sourceDB, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });

      console.log('Database connected successfully');
      
      // Listen to connection events
      mongoose.connection.on('error', (error) => {
        console.error('MongoDB connection error:', error);
      });

      mongoose.connection.on('disconnected', () => {
        console.warn('MongoDB disconnected');
      });

    } catch (error) {
      console.error('Failed to connect to database:', error);
      throw new Error(`Database connection failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Close database connection
   */
  async disconnect(): Promise<void> {
    if (!this.connection) {
      console.log('No active database connection to close');
      return;
    }

    try {
      await mongoose.connection.close();
      this.connection = null;
      console.log('Database connection closed');
    } catch (error) {
      console.error('Error closing database connection:', error);
      throw error;
    }
  }

  /**
   * Get the active mongoose connection
   */
  getConnection(): typeof mongoose {
    if (!this.connection) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.connection;
  }

  /**
   * Check if database is connected
   */
  isConnected(): boolean {
    return this.connection !== null && mongoose.connection.readyState === 1;
  }

  /**
   * Get list of all collection names in the database
   */
  async getCollections(): Promise<string[]> {
    if (!this.isConnected()) {
      throw new Error('Database not connected');
    }

    const collections = await mongoose.connection.db!.listCollections().toArray();
    return collections.map(col => col.name);
  }

  /**
   * Get document count for a collection
   */
  async getCollectionCount(collectionName: string): Promise<number> {
    if (!this.isConnected()) {
      throw new Error('Database not connected');
    }

    const collection = mongoose.connection.db!.collection(collectionName);
    return await collection.countDocuments();
  }

  /**
   * Verify database integrity and accessibility
   */
  async verifyDatabase(): Promise<{ valid: boolean; message: string }> {
    try {
      if (!this.isConnected()) {
        return { valid: false, message: 'Database not connected' };
      }

      // Test read access
      const collections = await this.getCollections();
      
      if (collections.length === 0) {
        return { valid: false, message: 'No collections found in database' };
      }

      // Test write access by attempting to access a test collection
      await mongoose.connection.db!.collection('_migration_test').findOne({});

      return { 
        valid: true, 
        message: `Database accessible with ${collections.length} collections` 
      };
    } catch (error) {
      return { 
        valid: false, 
        message: `Database verification failed: ${error instanceof Error ? error.message : String(error)}` 
      };
    }
  }

  /**
   * Create a database snapshot for backup purposes
   */
  async createSnapshot(): Promise<Map<string, any[]>> {
    if (!this.isConnected()) {
      throw new Error('Database not connected');
    }

    const snapshot = new Map<string, any[]>();
    const collections = await this.getCollections();

    for (const collectionName of collections) {
      // Skip system collections
      if (collectionName.startsWith('system.')) {
        continue;
      }

      const collection = mongoose.connection.db!.collection(collectionName);
      const documents = await collection.find({}).toArray();
      snapshot.set(collectionName, documents);
    }

    return snapshot;
  }

  /**
   * Rename a collection
   */
  async renameCollection(oldName: string, newName: string): Promise<void> {
    if (!this.isConnected()) {
      throw new Error('Database not connected');
    }

    try {
      await mongoose.connection.db!.renameCollection(oldName, newName);
      console.log(`Renamed collection: ${oldName} -> ${newName}`);
    } catch (error) {
      throw new Error(`Failed to rename collection ${oldName} to ${newName}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Check if a collection exists
   */
  async collectionExists(collectionName: string): Promise<boolean> {
    const collections = await this.getCollections();
    return collections.includes(collectionName);
  }

  /**
   * Drop a collection (use with caution)
   */
  async dropCollection(collectionName: string): Promise<void> {
    if (!this.isConnected()) {
      throw new Error('Database not connected');
    }

    if (this.config.dryRun) {
      console.log(`[DRY RUN] Would drop collection: ${collectionName}`);
      return;
    }

    try {
      const exists = await this.collectionExists(collectionName);
      if (exists) {
        await mongoose.connection.db!.dropCollection(collectionName);
        console.log(`Dropped collection: ${collectionName}`);
      } else {
        console.log(`Collection ${collectionName} does not exist, skipping drop`);
      }
    } catch (error) {
      throw new Error(`Failed to drop collection ${collectionName}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
