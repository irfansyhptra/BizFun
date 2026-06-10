# BizFun Migration System

This directory contains the migration infrastructure for transforming the FreshChain platform to BizFun.

## Overview

The migration system provides:

- **Automated data transformation** from farmer-focused schemas to UMKM business schemas
- **Backup and rollback capabilities** for safe migration execution
- **Validation framework** for pre and post-migration data integrity checks
- **Modular architecture** with separate concerns for database, backup, validation, and transformation
- **Comprehensive logging** for audit trails and debugging

## Directory Structure

```
migration/
├── modules/           # Core infrastructure modules
│   ├── database.ts    # Database connection and management
│   ├── logger.ts      # Logging infrastructure
│   └── backup.ts      # Backup and restore functionality
├── transformers/      # Data transformation logic
│   └── user-transformer.ts  # User role and profile transformations
├── validators/        # Data validation logic
│   └── schema-validator.ts  # Schema and integrity validation
├── types.ts           # Shared TypeScript interfaces and types
├── index.ts           # Main orchestrator
├── tsconfig.json      # TypeScript configuration
├── .env.example       # Environment configuration example
└── README.md          # This file
```

## Requirements

The following dependencies are required (already installed in the project):

- `mongoose` - MongoDB ODM
- `dotenv` - Environment variable management
- `glob` - File pattern matching (dev dependency)

## Configuration

1. Copy the example environment file:
   ```bash
   cp migration/.env.example migration/.env
   ```

2. Update the `.env` file with your configuration:
   ```env
   MONGODB_URI=mongodb://localhost:27017/bizfun
   MIGRATION_BACKUP_PATH=./migration/backups
   MIGRATION_DRY_RUN=false
   MIGRATION_BATCH_SIZE=100
   MIGRATION_LOG_LEVEL=info
   ```

## Usage

### Running the Migration

**Dry Run (Test Mode - Recommended First):**
```bash
MIGRATION_DRY_RUN=true tsx migration/index.ts
```

**Production Run:**
```bash
tsx migration/index.ts
```

### Programmatic Usage

```typescript
import { MigrationOrchestrator, createDefaultConfig } from './migration';

const config = createDefaultConfig();
const orchestrator = new MigrationOrchestrator(config);

// Execute migration
const result = await orchestrator.execute();

if (result.success) {
  console.log('Migration successful!');
  console.log(`Records processed: ${result.recordsProcessed}`);
} else {
  console.error('Migration failed:', result.errors);
}
```

### Rollback

To rollback to a previous backup:

```typescript
const orchestrator = new MigrationOrchestrator(config);
await orchestrator.rollback('/path/to/backup');
```

Or list available backups:

```typescript
const backups = orchestrator.listBackups();
console.log('Available backups:', backups);
```

## Migration Process

The migration follows these phases:

1. **Connection**: Establish database connection
2. **Pre-validation**: Verify source data integrity
3. **Backup**: Create timestamped backup of all collections
4. **Transformation**: Execute data transformations
   - User role updates (Petani → UMKM_Owner, Konsumen → Consumer)
   - User profile migration (petaniProfile → umkmProfile)
   - Additional transformations (to be implemented in future tasks)
5. **Post-validation**: Verify migration success
6. **Cleanup**: Close connections and save logs

If any phase fails, automatic rollback is triggered (unless in dry-run mode).

## Validation

### Pre-Migration Checks
- Database connectivity
- Required collections exist
- Source data format validation

### Post-Migration Checks
- No old role values remain
- All UMKM_Owner users have umkmProfile
- No petaniProfile fields remain
- Referential integrity maintained
- Record counts preserved

## Logging

Logs are written to both console and file:

- **Console**: Colored output for real-time monitoring
- **File**: Detailed logs in `migration/backups/logs/migration_TIMESTAMP.log`

Log levels:
- `debug`: Detailed operation traces
- `info`: General progress information
- `warn`: Non-critical issues
- `error`: Failures and critical issues

## Backup Strategy

Backups are created before each migration:

- Location: `migration/backups/backup_TIMESTAMP/`
- Format: JSON files per collection
- Includes: Checksum verification for integrity
- Retention: Automatic cleanup of old backups (configurable)

Each backup contains:
- All relevant collections
- Metadata file with checksums
- Timestamp information

## Adding New Transformations

To add a new data transformation:

1. Create a transformer class in `migration/transformers/`:
   ```typescript
   import { TransformResult, Logger } from '../types';
   
   export class MyTransformer {
     constructor(private logger: Logger) {}
     
     async transform(dryRun: boolean): Promise<TransformResult> {
       // Transformation logic
     }
   }
   ```

2. Register it in `migration/index.ts`:
   ```typescript
   this.myTransformer = new MyTransformer(this.logger);
   
   // In execute() method:
   const result = await this.myTransformer.transform(this.config.dryRun);
   ```

3. Add validation checks in `validators/schema-validator.ts`

## Safety Features

- **Dry Run Mode**: Test migrations without making changes
- **Automatic Backup**: Every migration creates a backup
- **Automatic Rollback**: Failed migrations trigger rollback
- **Validation Framework**: Pre and post-migration checks
- **Referential Integrity**: Validates all ObjectId references
- **Checksum Verification**: Ensures backup integrity
- **Comprehensive Logging**: Full audit trail

## Troubleshooting

### Migration Fails at Validation

Check the validation errors in the logs:
```bash
cat migration/backups/logs/migration_*.log | grep ERROR
```

### Rollback Needed

List available backups and restore:
```typescript
const orchestrator = new MigrationOrchestrator(config);
const backups = orchestrator.listBackups();
// Use the most recent backup
await orchestrator.rollback(backups[0].backupPath);
```

### Database Connection Issues

Verify your MONGODB_URI in `.env`:
```bash
echo $MONGODB_URI
```

## Development

### Building

The migration system uses TypeScript. Compile with:
```bash
npx tsc -p migration/tsconfig.json
```

### Testing

Run in dry-run mode to test without changes:
```bash
MIGRATION_DRY_RUN=true tsx migration/index.ts
```

## Related Requirements

This infrastructure supports the following requirements from the BizFun migration spec:

- **Requirement 14.1**: Backup creation before migration
- **Requirement 14.2**: Timestamped backup files
- **Requirement 14.3**: Rollback capability

## Next Steps

After setting up this infrastructure, implement additional transformers for:

- Business entity migration (Farmer → Business_Entity)
- Project migration (FarmProject → BusinessProject)
- Campaign schema transformation
- API endpoint migration
- Frontend route migration

Refer to the tasks.md file in the spec directory for the complete migration roadmap.
