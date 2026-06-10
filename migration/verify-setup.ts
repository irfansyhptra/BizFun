#!/usr/bin/env node
/**
 * Verification script for migration infrastructure setup
 * 
 * This script verifies that all components of the migration infrastructure
 * are properly set up and configured.
 */

import * as fs from 'fs';
import * as path from 'path';

interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
}

const checks: CheckResult[] = [];

/**
 * Check if a file exists
 */
function checkFileExists(filePath: string, description: string): void {
  const fullPath = path.join(__dirname, filePath);
  const exists = fs.existsSync(fullPath);
  checks.push({
    name: description,
    passed: exists,
    message: exists ? `✅ ${filePath}` : `❌ Missing: ${filePath}`
  });
}

/**
 * Check if a directory exists
 */
function checkDirExists(dirPath: string, description: string): void {
  const fullPath = path.join(__dirname, dirPath);
  const exists = fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory();
  checks.push({
    name: description,
    passed: exists,
    message: exists ? `✅ ${dirPath}/` : `❌ Missing directory: ${dirPath}/`
  });
}

/**
 * Run all verification checks
 */
function runChecks(): void {
  console.log('🔍 Verifying BizFun Migration Infrastructure Setup\n');
  console.log('=' .repeat(60));
  console.log('\n📁 Directory Structure:\n');

  // Check directory structure
  checkDirExists('modules', 'Modules directory');
  checkDirExists('transformers', 'Transformers directory');
  checkDirExists('validators', 'Validators directory');

  console.log('\n📄 Core Files:\n');

  // Check core files
  checkFileExists('types.ts', 'Shared types and interfaces');
  checkFileExists('index.ts', 'Main orchestrator');
  checkFileExists('cli.ts', 'CLI interface');
  checkFileExists('tsconfig.json', 'TypeScript configuration');
  checkFileExists('.env.example', 'Environment template');
  checkFileExists('README.md', 'Documentation');
  checkFileExists('.gitignore', 'Git ignore rules');

  console.log('\n🔧 Module Files:\n');

  // Check module files
  checkFileExists('modules/database.ts', 'Database module');
  checkFileExists('modules/logger.ts', 'Logger module');
  checkFileExists('modules/backup.ts', 'Backup module');

  console.log('\n🔄 Transformer Files:\n');

  // Check transformer files
  checkFileExists('transformers/user-transformer.ts', 'User transformer');

  console.log('\n✅ Validator Files:\n');

  // Check validator files
  checkFileExists('validators/schema-validator.ts', 'Schema validator');

  // Print results
  console.log('\n' + '='.repeat(60));
  console.log('\n📊 Verification Summary:\n');

  const passed = checks.filter(c => c.passed).length;
  const total = checks.length;
  const percentage = ((passed / total) * 100).toFixed(1);

  checks.forEach(check => {
    console.log(check.message);
  });

  console.log('\n' + '='.repeat(60));
  console.log(`\n${passed}/${total} checks passed (${percentage}%)\n`);

  if (passed === total) {
    console.log('✅ Migration infrastructure setup is complete!\n');
    console.log('Next steps:');
    console.log('  1. Copy .env.example to .env and configure');
    console.log('  2. Run: npm run migrate:dry (test migration)');
    console.log('  3. Run: npm run migrate (execute migration)');
    console.log('  4. Run: npm run migrate:rollback <path> (if needed)\n');
    process.exit(0);
  } else {
    console.log('❌ Some components are missing. Please complete the setup.\n');
    process.exit(1);
  }
}

// Run verification
runChecks();
