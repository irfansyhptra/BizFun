#!/usr/bin/env node
/**
 * CLI tool for BizFun migration operations
 *
 * Provides command-line interface for migration, rollback, and backup management.
 * 
 * Usage:
 *   tsx migration/cli.ts migrate [--dry-run] [--batch-size=100] [--backup-path=./backups]
 *   tsx migration/cli.ts rollback [backup-path]
 *   tsx migration/cli.ts list-backups
 *   tsx migration/cli.ts preview-rollback [backup-path]
 *   tsx migration/cli.ts help
 */

import * as path from 'path';
import { MigrationOrchestrator, createDefaultConfig } from './index';
import { MigrationConfig } from './types';

const COMMANDS = {
  migrate: 'Run the migration (use --dry-run to preview)',
  'migrate:dry': 'Alias for migrate --dry-run',
  rollback: 'Rollback to a specific or latest backup',
  'rollback:latest': 'Rollback to the most recent backup',
  'preview-rollback': 'Preview what rollback would do (no changes)',
  'list-backups': 'List all available backups',
  help: 'Show this help message',
};

/**
 * Parse command-line arguments into options
 */
function parseArgs(): {
  command: string;
  dryRun: boolean;
  batchSize: number;
  backupPath: string | undefined;
  positionalArgs: string[];
} {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  const dryRun = args.includes('--dry-run') || command === 'migrate:dry';
  
  const batchSizeArg = args.find(a => a.startsWith('--batch-size='));
  const batchSize = batchSizeArg
    ? parseInt(batchSizeArg.split('=')[1], 10)
    : parseInt(process.env.MIGRATION_BATCH_SIZE || '100', 10);

  const backupPathArg = args.find(a => a.startsWith('--backup-path='));
  const backupPath = backupPathArg
    ? backupPathArg.split('=')[1]
    : undefined;

  // Positional args (non-flag arguments after command)
  const positionalArgs = args.slice(1).filter(a => !a.startsWith('--'));

  return { command, dryRun, batchSize, backupPath, positionalArgs };
}

/**
 * Create progress indicator
 */
function showProgress(phase: string, step: number, total: number): void {
  const pct = Math.round((step / total) * 100);
  const bar = '█'.repeat(Math.floor(pct / 5)) + '░'.repeat(20 - Math.floor(pct / 5));
  process.stdout.write(`\r  [${bar}] ${pct}% - ${phase}`);
  if (step === total) console.log('');
}

/**
 * Run migration command
 */
async function runMigrate(opts: { dryRun: boolean; batchSize: number; backupPath?: string }) {
  const config = createDefaultConfig();
  config.dryRun = opts.dryRun;
  config.batchSize = opts.batchSize;
  if (opts.backupPath) {
    config.backupPath = path.resolve(opts.backupPath);
  }

  console.log('');
  console.log('╔══════════════════════════════════════╗');
  console.log('║       🚀 BizFun Migration Tool       ║');
  console.log('╚══════════════════════════════════════╝');
  console.log('');
  console.log(`Mode:       ${opts.dryRun ? '🔍 DRY RUN (no changes will be made)' : '⚡ LIVE MIGRATION'}`);
  console.log(`Batch size: ${opts.batchSize}`);
  console.log(`Backup at:  ${config.backupPath}`);
  console.log('');

  if (!opts.dryRun) {
    console.log('⚠️  WARNING: This will modify the database!');
    console.log('   Run with --dry-run first to preview changes.');
    console.log('');
  }

  const orchestrator = new MigrationOrchestrator(config);
  const startTime = Date.now();

  try {
    const result = await orchestrator.execute();

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('                SUMMARY');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    if (result.success) {
      console.log(`✅ Status:           ${opts.dryRun ? 'DRY RUN completed' : 'Migration successful'}`);
      console.log(`📊 Records processed: ${result.recordsProcessed}`);
      console.log(`   Users updated:     ${result.report.usersUpdated}`);
      console.log(`   Entities created:  ${result.report.businessEntitiesCreated}`);
      console.log(`   Projects:          ${result.report.projectsTransformed}`);
      console.log(`   Campaigns:         ${result.report.campaignsUpdated}`);
      console.log(`⏱️  Duration:          ${elapsed}s`);
      if (result.backupPath) {
        console.log(`💾 Backup:           ${result.backupPath}`);
      }
      console.log('');
      process.exit(0);
    } else {
      console.log(`❌ Status:    FAILED`);
      console.log(`⏱️  Duration:  ${elapsed}s`);
      console.log(`Errors:`);
      result.errors.forEach(err => {
        console.log(`  • ${err.message}`);
      });
      console.log('');
      process.exit(1);
    }
  } catch (error) {
    console.error('');
    console.error('❌ Fatal error during migration:');
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * List all available backups
 */
async function listBackups() {
  const config = createDefaultConfig();
  const orchestrator = new MigrationOrchestrator(config);
  const backups = orchestrator.listBackups();

  console.log('');
  console.log('📦 Available Backups');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  if (backups.length === 0) {
    console.log('No backups found in: ' + config.backupPath);
    return;
  }

  backups.forEach((backup, index) => {
    const date = new Date(backup.timestamp).toLocaleString('id-ID');
    const sizeMB = (backup.sizeBytes / 1024 / 1024).toFixed(2);
    console.log(`${index + 1}. ${date}`);
    console.log(`   📁 Path:       ${backup.backupPath}`);
    console.log(`   📋 Collections: ${backup.collections.join(', ')}`);
    console.log(`   💾 Size:        ${sizeMB} MB`);
    console.log('');
  });
}

/**
 * Rollback to a specific or latest backup
 */
async function runRollback(backupPath?: string) {
  const config = createDefaultConfig();
  const orchestrator = new MigrationOrchestrator(config);

  if (!backupPath) {
    // Use latest backup
    const backups = orchestrator.listBackups();
    if (backups.length === 0) {
      console.error('❌ No backups available for rollback');
      process.exit(1);
    }
    backupPath = backups[0].backupPath;
    console.log(`Using most recent backup: ${backupPath}`);
  }

  console.log('');
  console.log('⚠️  WARNING: This will RESTORE the database from backup!');
  console.log(`   Backup: ${backupPath}`);
  console.log('');
  console.log('🔄 Starting rollback...');

  try {
    await orchestrator.rollbackTo(backupPath);
    console.log('✅ Rollback completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Rollback failed:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * Preview what rollback would do
 */
async function previewRollback(backupPath?: string) {
  const config = createDefaultConfig();
  const orchestrator = new MigrationOrchestrator(config);

  console.log('');
  console.log('🔍 Rollback Preview (no changes will be made)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  try {
    const preview = await orchestrator.previewRollback(backupPath);

    console.log('Collections to restore:');
    preview.collectionsToRestore.forEach(col => {
      const count = preview.documentCounts[col] || 0;
      console.log(`  ✅ ${col}: ${count} documents`);
    });

    console.log('');
    console.log('Collections to delete (migration-created):');
    preview.collectionsToDelete.forEach(col => {
      console.log(`  🗑️  ${col}`);
    });
  } catch (error) {
    console.error('❌ Preview failed:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * Show help information
 */
function showHelp() {
  console.log('');
  console.log('╔══════════════════════════════════════╗');
  console.log('║       🚀 BizFun Migration CLI        ║');
  console.log('╚══════════════════════════════════════╝');
  console.log('');
  console.log('Usage: tsx migration/cli.ts <command> [options]');
  console.log('');
  console.log('Commands:');
  Object.entries(COMMANDS).forEach(([cmd, desc]) => {
    console.log(`  ${cmd.padEnd(22)} ${desc}`);
  });
  console.log('');
  console.log('Options:');
  console.log('  --dry-run              Preview changes without modifying database');
  console.log('  --batch-size=<n>       Number of records per batch (default: 100)');
  console.log('  --backup-path=<path>   Directory to store backups');
  console.log('');
  console.log('Examples:');
  console.log('  tsx migration/cli.ts migrate:dry               # Test migration first');
  console.log('  tsx migration/cli.ts migrate                    # Run live migration');
  console.log('  tsx migration/cli.ts migrate --batch-size=50   # Custom batch size');
  console.log('  tsx migration/cli.ts list-backups              # List all backups');
  console.log('  tsx migration/cli.ts rollback                   # Rollback to latest');
  console.log('  tsx migration/cli.ts rollback ./backups/backup_20260101_120000');
  console.log('  tsx migration/cli.ts preview-rollback           # Preview rollback');
  console.log('');
}

// Main CLI handler
async function main() {
  const { command, dryRun, batchSize, backupPath, positionalArgs } = parseArgs();

  switch (command) {
    case 'migrate':
      await runMigrate({ dryRun, batchSize, backupPath });
      break;

    case 'migrate:dry':
      await runMigrate({ dryRun: true, batchSize, backupPath });
      break;

    case 'rollback':
      await runRollback(positionalArgs[0] || backupPath);
      break;

    case 'rollback:latest':
      await runRollback();
      break;

    case 'preview-rollback':
      await previewRollback(positionalArgs[0] || backupPath);
      break;

    case 'list-backups':
      await listBackups();
      break;

    case 'help':
    case '--help':
    case '-h':
    case undefined:
      showHelp();
      break;

    default:
      console.error(`❌ Unknown command: ${command}`);
      console.error('Run "tsx migration/cli.ts help" for usage information.');
      process.exit(1);
  }
}

// Run CLI
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
