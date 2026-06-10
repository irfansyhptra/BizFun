# Design Document: FreshChain to BizFun Migration

## Overview

This design document specifies the technical architecture for migrating the FreshChain platform (farmer-focused crowdfunding and marketplace) to BizFun (UMKM/SME-focused crowdfunding and marketplace). The migration involves comprehensive database schema transformations, API layer redesign, frontend route restructuring, and UI/UX updates while preserving core business logic and data integrity.

### Key Objectives

1. **Schema Transformation**: Migrate from agriculture-centric data models to generic UMKM business models
2. **Data Preservation**: Maintain referential integrity and business logic across all migrations
3. **Zero Downtime**: Implement migration with rollback capability to minimize service disruption
4. **Backward Compatibility**: Provide temporary API aliases during transition period
5. **Brand Consistency**: Update all UI elements, terminology, and branding to BizFun identity

### Migration Scope

**In Scope:**
- Database schema transformation for User, Campaign, FarmProject, Farmer, Product, Notification models
- API endpoint renaming and backward compatibility layer
- Frontend route restructuring from `/petani/*` to `/umkm/*`
- Component and file renaming throughout codebase
- UI text and branding updates
- Email and notification template updates
- Environment configuration updates

**Out of Scope:**
- Changes to payment gateway integration (Midtrans remains unchanged)
- Modifications to core investment business logic
- Changes to marketplace checkout flow
- Blockchain smart contract modifications (if applicable)

### Technology Stack

- **Runtime**: Node.js with Next.js 14+ App Router
- **Database**: MongoDB with Mongoose ODM
- **Language**: TypeScript
- **Payment**: Midtrans (preserved)
- **Storage**: Cloud storage for KYC documents (existing provider)


## Architecture

### High-Level System Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[Web Browser]
        MOBILE[Mobile Browser]
    end
    
    subgraph "Presentation Layer"
        NEXT[Next.js App Router]
        ROUTES[Route Handlers /umkm/*]
        COMPAT[Compatibility Layer /petani/*]
    end
    
    subgraph "API Layer"
        AUTH[Auth API /api/auth/*]
        BUSINESS[Business API /api/businesses]
        CAMPAIGN[Campaign API /api/crowdfunding]
        MARKET[Marketplace API /api/marketplace]
        INVEST[Investment API /api/investor]
        LEGACY[Legacy Aliases /api/farmers]
    end
    
    subgraph "Business Logic Layer"
        SERVICES[Service Layer]
        REPOS[Repository Layer]
        VALIDATORS[Validation Layer]
    end
    
    subgraph "Data Layer"
        MONGO[(MongoDB)]
        STORAGE[Cloud Storage]
    end
    
    subgraph "External Services"
        MIDTRANS[Midtrans Payment]
        EMAIL[Email Service]
    end
    
    WEB --> NEXT
    MOBILE --> NEXT
    NEXT --> ROUTES
    NEXT --> COMPAT
    COMPAT -.redirect.-> ROUTES
    ROUTES --> AUTH
    ROUTES --> BUSINESS
    ROUTES --> CAMPAIGN
    ROUTES --> MARKET
    ROUTES --> INVEST
    LEGACY -.alias.-> BUSINESS
    AUTH --> SERVICES
    BUSINESS --> SERVICES
    CAMPAIGN --> SERVICES
    MARKET --> SERVICES
    INVEST --> SERVICES
    SERVICES --> REPOS
    REPOS --> VALIDATORS
    VALIDATORS --> MONGO
    SERVICES --> STORAGE
    SERVICES --> MIDTRANS
    SERVICES --> EMAIL
```


### Migration Architecture

```mermaid
graph LR
    subgraph "Pre-Migration"
        BACKUP[Backup Service]
        VALIDATE[Pre-Migration Validator]
    end
    
    subgraph "Migration Pipeline"
        TRANSFORM[Schema Transformer]
        MIGRATE[Data Migrator]
        VERIFY[Post-Migration Validator]
    end
    
    subgraph "Post-Migration"
        DEPLOY[Deployment Service]
        MONITOR[Health Monitor]
        ROLLBACK[Rollback Service]
    end
    
    subgraph "Data Sources"
        OLD_DB[(FreshChain DB)]
        NEW_DB[(BizFun DB)]
    end
    
    OLD_DB --> BACKUP
    BACKUP --> VALIDATE
    VALIDATE -->|Pass| TRANSFORM
    VALIDATE -->|Fail| ROLLBACK
    TRANSFORM --> MIGRATE
    MIGRATE --> NEW_DB
    NEW_DB --> VERIFY
    VERIFY -->|Pass| DEPLOY
    VERIFY -->|Fail| ROLLBACK
    ROLLBACK --> OLD_DB
    DEPLOY --> MONITOR
```

### Migration Flow Stages

1. **Pre-Migration**: Backup, validation, and readiness checks
2. **Transformation**: Schema and data structure conversion
3. **Migration**: Actual data transfer with referential integrity preservation
4. **Verification**: Automated tests to validate migration success
5. **Deployment**: Switch application to new schema
6. **Monitoring**: Track system health and performance post-migration


## Components and Interfaces

### Database Schema Design

#### 1. Business_Entity Model (New)

Replaces the Farmer model with comprehensive UMKM business information.

```typescript
interface IBusinessEntity extends Document {
    userId: mongoose.Types.ObjectId;           // Reference to User with role UMKM_Owner
    businessName: string;                       // Required: Official business name
    businessType: "Mikro" | "Kecil" | "Menengah"; // Required: UMKM classification
    industryCategory: IndustryCategory;         // Required: Business sector
    businessAddress: string;                    // Required: Physical business location
    employeeCount: number;                      // Number of employees
    yearEstablished: number;                    // Year business was founded
    businessDescription: string;                // Detailed business description
    
    // KYC Documents
    nik: string;                                // Owner's national ID
    nib: string;                                // Nomor Induk Berusaha (13 digits)
    siup?: string;                              // Business license
    tdp?: string;                               // Company registration
    npwpBusiness: string;                       // Business tax ID (15 digits)
    kycKTPUrl: string;                          // Owner ID card document URL
    kycBusinessLicenseUrl: string;              // Business license document URL
    kycNPWPUrl?: string;                        // Tax document URL
    
    // Dashboard Statistics (migrated from Farmer.dashboardStats)
    dashboardStats: {
        totalFundingReceived: number;           // Total IDR received from campaigns
        fundingGrowthPercent: number;           // Month-over-month growth percentage
        activeProjects: number;                 // Count of active BusinessProjects
        salesRevenue: number;                   // Total marketplace sales revenue
        salesLabel: string;                     // Time period label (e.g., "YTD", "This Month")
    };
    
    createdAt: Date;
    updatedAt: Date;
}

type IndustryCategory = 
    | "Kuliner" | "Fashion" | "Teknologi" | "Jasa" 
    | "Manufaktur" | "Retail" | "Pertanian" | "Lainnya";
```

**Migration Mapping from Farmer:**
- `Farmer.name` → `Business_Entity.businessName`
- `Farmer.location` → `Business_Entity.businessAddress`
- `Farmer.product` → `Business_Entity.industryCategory` (with category mapping)
- `Farmer.organizationName` → Merge with `businessName` if populated
- `Farmer.dashboardStats` → `Business_Entity.dashboardStats` (preserved)


#### 2. BusinessProject Model (Replaces FarmProject)

Represents a high-level business project linked to crowdfunding campaigns.

```typescript
interface IBusinessProject extends Document {
    ownerId: mongoose.Types.ObjectId;          // Reference to User with role UMKM_Owner
    projectId: string;                         // Generated ID: "BIZ-001", "BIZ-002", etc.
    title: string;                             // Project name
    status: ProjectStatus;                     // Current project state
    fundingGoal: string;                       // Target amount (e.g., "5.000 USDT")
    currentFunding: string;                    // Current raised amount
    progress: number;                          // Percentage (0-100)
    completionDate: string;                    // Expected completion date
    trackingId: string;                        // Business tracking identifier
    businessPlanUrl?: string;                  // Link to detailed business plan document
    createdAt: Date;
    updatedAt: Date;
}

type ProjectStatus = "Draft" | "Funding" | "In_Progress" | "Completed" | "Cancelled";
```

**Migration Mapping from FarmProject:**
- `FarmProject.farmerId` → `BusinessProject.ownerId`
- `FarmProject.projectId` → Transform to new format: "PRJ-102" → "BIZ-102"
- `FarmProject.harvestDate` → `BusinessProject.completionDate`
- `FarmProject.traceabilityId` → `BusinessProject.trackingId`
- All other fields preserved with same names

**Transformation Logic:**
```typescript
// Pseudocode for projectId transformation
function transformProjectId(oldId: string): string {
    const numericPart = oldId.replace(/^PRJ-/, '');
    return `BIZ-${numericPart}`;
}
```


#### 3. Updated Campaign Model (Business_Campaign)

Transforms agricultural campaign context to generic business crowdfunding.

```typescript
interface IBusinessCampaign extends Document {
    title: string;
    description: string;
    businessCategory: string;                  // Replaces "commodity"
    projectScale: string;                      // Replaces "landArea" (descriptive text)
    locationGPS?: string;                      // Preserved
    expectedOutcome: string;                   // Replaces "targetHarvest"
    bannerUrl?: string;
    ownerId: mongoose.Types.ObjectId;          // Replaces "farmerId"
    targetAmount: number;                      // in IDR
    currentAmount: number;
    status: "Draft" | "Funding" | "In_Progress" | "Completed" | "Failed";
    smartContractAddress?: string;
    
    investmentTerms: {
        minInvestment: number;
        profitSharing: number;
        fundingDeadline: Date;
        returnIfFailed: boolean;
    };
    
    returnSimulation: {
        revenueProjection: number;             // Replaces "productivity"
        profitMargin: number;                  // New field
        riskFactors: string[];                 // New field
        prices?: {                             // Preserved for backward compatibility
            min: number;
            normal: number;
            max: number;
        };
    };
    
    activities: Array<{
        milestone: BusinessMilestone;          // Updated enum
        name: string;
        description: string;
        startDate: Date;
        endDate: Date;
        items: Array<{
            name: string;
            category: string;
            quantity: number;
            unit: string;
            unitPrice: number;
            total: number;
            costType: CostType;                // Expanded enum
        }>;
        proofRequirement?: string;
        isCompleted: boolean;
    }>;
    
    createdAt: Date;
}

type BusinessMilestone = "Planning" | "Launch" | "Operation" | "Completion";
type CostType = "Material" | "Service" | "Operational" | "Logistics" | "Marketing" | "Technology";
```

**Migration Mapping from Campaign:**
- `Campaign.commodity` → `Business_Campaign.businessCategory`
- `Campaign.landArea` → `Business_Campaign.projectScale` (convert number to descriptive string)
- `Campaign.targetHarvest` → `Business_Campaign.expectedOutcome`
- `Campaign.farmerId` → `Business_Campaign.ownerId`
- `Campaign.activities.milestone` → Map using milestone transformation table
- `Campaign.activities.items.costType` → Preserve existing + add new types

**Milestone Transformation Table:**
| Old Value (Agriculture) | New Value (Business) |
|-------------------------|---------------------|
| Persiapan               | Planning            |
| Penanaman               | Launch              |
| Pemeliharaan            | Operation           |
| Panen                   | Completion          |


#### 4. Updated User Model

Updates role enum and profile structure to support UMKM owners.

```typescript
interface IUser extends Document {
    name: string;
    email: string;
    password?: string;
    role: UserRole;                            // Updated enum
    dob?: Date;
    phone?: string;
    address?: string;
    kycStatus: "Pending" | "Verified" | "Rejected" | "Unverified";
    
    umkmProfile?: IUmkmProfile;                // Replaces petaniProfile
    konsumenProfile?: IKonsumenProfile;        // Preserved
    investorProfile?: IInvestorProfile;        // Preserved
    
    transactions?: mongoose.Types.ObjectId[];
    
    createdAt: Date;
    updatedAt: Date;
}

type UserRole = "UMKM_Owner" | "Consumer" | "Investor" | "Admin";

interface IUmkmProfile {
    nik: string;                               // Preserved from petaniProfile
    businessName: string;                      // Replaces groupName
    businessAddress: string;                   // Replaces location
    businessCategory: string;                  // Replaces commodity
    employeeCount: number;                     // Replaces area (semantic change)
    kycKTPUrl?: string;                        // Preserved
    kycBusinessLicenseUrl?: string;            // Replaces kycLandUrl
}
```

**Migration Mapping from User.petaniProfile:**
```typescript
// Pseudocode for profile transformation
function transformPetaniToUmkmProfile(petaniProfile: IPetaniProfile): IUmkmProfile {
    return {
        nik: petaniProfile.nik,
        businessName: petaniProfile.groupName || "Business Name Required",
        businessAddress: petaniProfile.location,
        businessCategory: mapCommodityToCategory(petaniProfile.commodity),
        employeeCount: 0,  // Placeholder - needs manual update
        kycKTPUrl: petaniProfile.kycKTPUrl,
        kycBusinessLicenseUrl: petaniProfile.kycLandUrl,
    };
}

function mapCommodityToCategory(commodity: string): string {
    const categoryMap = {
        "Sayuran": "Pertanian",
        "Buah": "Pertanian",
        "Padi": "Pertanian",
        // ... additional mappings
        "default": "Lainnya"
    };
    return categoryMap[commodity] || categoryMap["default"];
}
```


#### 5. Preserved Models

The following models require NO schema changes, only reference updates:

**Investment Model** (Preserved)
```typescript
interface IInvestment extends Document {
    campaignId: mongoose.Types.ObjectId;       // Still references Campaign (now Business_Campaign)
    investorId: mongoose.Types.ObjectId;
    amount: number;
    status: "Active" | "Refunded" | "ProfitPaid";
    investedAt: Date;
    notes?: string;
}
```

**Product Model** (Semantic updates only)
```typescript
interface IProduct extends Document {
    name: string;
    description: string;
    farmerId: mongoose.Types.ObjectId;         // Preserved field name, references UMKM_Owner
    farmerName: string;                        // Preserved field name, contains business name
    farmerLocation: string;                    // Preserved field name, contains business address
    // ... other fields preserved
}
```
*Note: Field names preserved for backward compatibility, but semantics change to represent UMKM data.*

**Order, Transaction, Notification Models** (No changes)
- Schema structures remain unchanged
- Only UI display text needs updates


## Data Models

### Data Model Transformation Diagram

```mermaid
erDiagram
    %% OLD SCHEMA (FreshChain)
    User_Old ||--o{ Farmer : "has petaniProfile"
    User_Old ||--o{ Campaign_Old : "creates as farmerId"
    User_Old ||--o{ FarmProject : "owns as farmerId"
    Campaign_Old ||--o{ Investment : "receives"
    User_Old ||--o{ Investment : "makes as investorId"
    
    %% NEW SCHEMA (BizFun)
    User_New ||--o{ BusinessEntity : "has umkmProfile"
    User_New ||--o{ BusinessCampaign : "creates as ownerId"
    User_New ||--o{ BusinessProject : "owns as ownerId"
    BusinessCampaign ||--o{ Investment : "receives"
    User_New ||--o{ Investment : "makes as investorId"
    
    %% TRANSFORMATION MAPPINGS
    Farmer }|--|| BusinessEntity : "MIGRATES_TO"
    Campaign_Old }|--|| BusinessCampaign : "TRANSFORMS"
    FarmProject }|--|| BusinessProject : "RENAMES"
    User_Old }|--|| User_New : "UPDATES_ROLE"
```

### Schema Comparison Matrix

| Entity | Old Model | New Model | Change Type | Fields Affected |
|--------|-----------|-----------|-------------|----------------|
| User | petaniProfile | umkmProfile | Rename + Transform | groupName→businessName, location→businessAddress, commodity→businessCategory, area→employeeCount, kycLandUrl→kycBusinessLicenseUrl |
| User | role: "Petani" | role: "UMKM_Owner" | Value Update | role enum |
| User | role: "Konsumen" | role: "Consumer" | Value Update | role enum |
| Farmer | Farmer collection | Business_Entity | Collection Rename + Schema Update | All fields + new KYC fields |
| FarmProject | FarmProject | BusinessProject | Collection Rename + Field Rename | farmerId→ownerId, harvestDate→completionDate, traceabilityId→trackingId, projectId format change |
| Campaign | Campaign | Campaign (Business context) | Schema Transform | commodity→businessCategory, landArea→projectScale, targetHarvest→expectedOutcome, farmerId→ownerId, milestone enum values |
| Investment | Investment | Investment | No Change | Preserved |
| Product | Product | Product | Semantic Only | Field names preserved, values contain UMKM data |
| Order | Order | Order | No Change | Preserved |
| Transaction | Transaction | Transaction | No Change | Preserved |


### Migration Data Flow

```mermaid
flowchart TD
    START([Start Migration]) --> BACKUP[Backup All Collections]
    BACKUP --> VALIDATE_PRE[Pre-Migration Validation]
    
    VALIDATE_PRE --> CHECK{Validation Pass?}
    CHECK -->|No| ABORT([Abort Migration])
    CHECK -->|Yes| MIGRATE_USER[Migrate User Collection]
    
    MIGRATE_USER --> TRANSFORM_ROLES[Transform User Roles<br/>Petani→UMKM_Owner<br/>Konsumen→Consumer]
    TRANSFORM_ROLES --> TRANSFORM_PROFILES[Transform Profiles<br/>petaniProfile→umkmProfile]
    
    TRANSFORM_PROFILES --> MIGRATE_FARMER[Migrate Farmer to Business_Entity]
    MIGRATE_FARMER --> CREATE_BUSINESS[Create Business_Entity records]
    
    CREATE_BUSINESS --> MIGRATE_PROJECTS[Migrate FarmProject to BusinessProject]
    MIGRATE_PROJECTS --> UPDATE_PROJECT_IDS[Transform Project IDs<br/>PRJ-XXX→BIZ-XXX]
    UPDATE_PROJECT_IDS --> UPDATE_REFERENCES[Update ownerId references]
    
    UPDATE_REFERENCES --> MIGRATE_CAMPAIGNS[Migrate Campaign Schema]
    MIGRATE_CAMPAIGNS --> TRANSFORM_FIELDS[Transform Campaign Fields<br/>commodity→businessCategory<br/>landArea→projectScale<br/>etc.]
    TRANSFORM_FIELDS --> TRANSFORM_MILESTONES[Transform Milestone Values]
    
    TRANSFORM_MILESTONES --> UPDATE_INVESTMENTS[Verify Investment References]
    UPDATE_INVESTMENTS --> VALIDATE_POST[Post-Migration Validation]
    
    VALIDATE_POST --> VERIFY{All Checks Pass?}
    VERIFY -->|No| ROLLBACK[Execute Rollback]
    VERIFY -->|Yes| GENERATE_REPORT[Generate Migration Report]
    
    ROLLBACK --> RESTORE[Restore from Backup]
    RESTORE --> END_FAIL([Migration Failed])
    
    GENERATE_REPORT --> END_SUCCESS([Migration Complete])
```


## Migration Script Architecture

### Overview

The migration system is designed as a modular pipeline with clear separation of concerns:

1. **Backup Module**: Creates timestamped backups of all collections
2. **Validation Module**: Pre and post-migration integrity checks
3. **Transformation Module**: Schema and data transformation logic
4. **Migration Module**: Executes actual database operations
5. **Rollback Module**: Restores from backup on failure
6. **Logging Module**: Comprehensive audit trail

### Migration Script Structure

```typescript
// migration/index.ts - Main orchestrator

interface MigrationConfig {
    sourceDB: string;              // Database connection string
    backupPath: string;            // Backup directory path
    dryRun: boolean;               // Test mode without committing changes
    batchSize: number;             // Records to process per batch
    logLevel: 'debug' | 'info' | 'error';
}

interface MigrationResult {
    success: boolean;
    duration: number;              // milliseconds
    recordsProcessed: number;
    errors: MigrationError[];
    backupPath?: string;
    report: MigrationReport;
}

interface MigrationReport {
    usersUpdated: number;
    businessEntitiesCreated: number;
    projectsTransformed: number;
    campaignsUpdated: number;
    investmentsVerified: number;
    validationResults: ValidationResult[];
}

class MigrationOrchestrator {
    async execute(config: MigrationConfig): Promise<MigrationResult> {
        const startTime = Date.now();
        let backupPath: string;
        
        try {
            // Phase 1: Backup
            backupPath = await this.backupModule.createBackup();
            this.logger.info('Backup completed', { backupPath });
            
            // Phase 2: Pre-Migration Validation
            const preValidation = await this.validationModule.preCheck();
            if (!preValidation.passed) {
                throw new MigrationError('Pre-validation failed', preValidation.errors);
            }
            
            // Phase 3: Execute Migrations
            const userResult = await this.migrateUsers();
            const businessResult = await this.migrateBusinessEntities();
            const projectResult = await this.migrateProjects();
            const campaignResult = await this.migrateCampaigns();
            
            // Phase 4: Verify References
            await this.verifyReferentialIntegrity();
            
            // Phase 5: Post-Migration Validation
            const postValidation = await this.validationModule.postCheck();
            if (!postValidation.passed) {
                throw new MigrationError('Post-validation failed', postValidation.errors);
            }
            
            // Phase 6: Generate Report
            const report = this.generateReport({
                userResult,
                businessResult,
                projectResult,
                campaignResult
            });
            
            return {
                success: true,
                duration: Date.now() - startTime,
                recordsProcessed: report.totalRecords,
                errors: [],
                backupPath,
                report
            };
            
        } catch (error) {
            this.logger.error('Migration failed', error);
            
            // Automatic Rollback
            if (backupPath && !config.dryRun) {
                await this.rollbackModule.restore(backupPath);
            }
            
            return {
                success: false,
                duration: Date.now() - startTime,
                recordsProcessed: 0,
                errors: [error],
                backupPath,
                report: this.generateFailureReport(error)
            };
        }
    }
}
```


### Data Transformation Algorithms

#### User Role Transformation

```typescript
// migration/transformers/user-transformer.ts

async function transformUserRoles(): Promise<TransformResult> {
    const cursor = User.find({ 
        role: { $in: ['Petani', 'Konsumen'] } 
    }).cursor();
    
    let updated = 0;
    const errors = [];
    
    for (let user = await cursor.next(); user != null; user = await cursor.next()) {
        try {
            // Transform role
            if (user.role === 'Petani') {
                user.role = 'UMKM_Owner';
            } else if (user.role === 'Konsumen') {
                user.role = 'Consumer';
            }
            
            // Transform profile
            if (user.petaniProfile) {
                user.umkmProfile = {
                    nik: user.petaniProfile.nik,
                    businessName: user.petaniProfile.groupName || `Business ${user.name}`,
                    businessAddress: user.petaniProfile.location,
                    businessCategory: mapCommodityToCategory(user.petaniProfile.commodity),
                    employeeCount: 0,  // Placeholder
                    kycKTPUrl: user.petaniProfile.kycKTPUrl,
                    kycBusinessLicenseUrl: user.petaniProfile.kycLandUrl,
                };
                
                // Remove old profile
                user.petaniProfile = undefined;
            }
            
            await user.save();
            updated++;
            
        } catch (error) {
            errors.push({
                userId: user._id,
                email: user.email,
                error: error.message
            });
        }
    }
    
    return { updated, errors };
}
```


#### Campaign Milestone Transformation

```typescript
// migration/transformers/campaign-transformer.ts

const MILESTONE_MAP = {
    'Persiapan': 'Planning',
    'Penanaman': 'Launch',
    'Pemeliharaan': 'Operation',
    'Panen': 'Completion'
};

const COST_TYPE_MAP = {
    'Material': 'Material',
    'Jasa': 'Service',
    'Operasional': 'Operational',
    'Logistik': 'Logistics'
};

async function transformCampaigns(): Promise<TransformResult> {
    const cursor = Campaign.find({}).cursor();
    let updated = 0;
    const errors = [];
    
    for (let campaign = await cursor.next(); campaign != null; campaign = await cursor.next()) {
        try {
            // Transform basic fields
            campaign.businessCategory = campaign.commodity || 'Lainnya';
            campaign.projectScale = campaign.landArea 
                ? `${campaign.landArea} unit scale` 
                : 'Medium scale';
            campaign.expectedOutcome = campaign.targetHarvest || 'Business growth and profitability';
            
            // Rename reference field
            campaign.ownerId = campaign.farmerId;
            campaign.farmerId = undefined;
            
            // Transform activities
            if (campaign.activities) {
                campaign.activities = campaign.activities.map(activity => ({
                    ...activity,
                    milestone: MILESTONE_MAP[activity.milestone] || activity.milestone,
                    items: activity.items.map(item => ({
                        ...item,
                        costType: COST_TYPE_MAP[item.costType] || item.costType
                    }))
                }));
            }
            
            // Transform return simulation
            if (campaign.returnSimulation) {
                campaign.returnSimulation = {
                    revenueProjection: campaign.returnSimulation.productivity || 0,
                    profitMargin: 15,  // Default placeholder
                    riskFactors: ['Market conditions', 'Operational challenges'],
                    prices: campaign.returnSimulation.prices  // Preserve for compatibility
                };
            }
            
            await campaign.save();
            updated++;
            
        } catch (error) {
            errors.push({
                campaignId: campaign._id,
                title: campaign.title,
                error: error.message
            });
        }
    }
    
    return { updated, errors };
}
```


#### Project ID Transformation

```typescript
// migration/transformers/project-transformer.ts

async function transformProjectIds(): Promise<TransformResult> {
    const cursor = FarmProject.find({}).cursor();
    const idMapping = new Map<string, string>();  // old ID -> new ID
    let transformed = 0;
    const errors = [];
    
    for (let project = await cursor.next(); project != null; project = await cursor.next()) {
        try {
            const oldId = project.projectId;
            
            // Transform project ID format: PRJ-102 -> BIZ-102
            const numericPart = oldId.replace(/^PRJ-/, '');
            const newId = `BIZ-${numericPart}`;
            
            // Store mapping for reference updates
            idMapping.set(oldId, newId);
            
            // Update project
            project.projectId = newId;
            project.ownerId = project.farmerId;
            project.completionDate = project.harvestDate;
            project.trackingId = project.traceabilityId;
            
            // Remove old fields
            project.farmerId = undefined;
            project.harvestDate = undefined;
            project.traceabilityId = undefined;
            
            await project.save();
            transformed++;
            
        } catch (error) {
            errors.push({
                projectId: project.projectId,
                title: project.title,
                error: error.message
            });
        }
    }
    
    // Rename collection
    await mongoose.connection.db.renameCollection('farmprojects', 'businessprojects');
    
    return { transformed, errors, idMapping };
}
```


### Backup and Rollback Strategy

```typescript
// migration/modules/backup-module.ts

class BackupModule {
    private backupDir: string;
    
    async createBackup(): Promise<string> {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupPath = path.join(this.backupDir, `backup_${timestamp}`);
        
        await fs.mkdir(backupPath, { recursive: true });
        
        const collections = [
            'users',
            'farmers',
            'farmprojects',
            'campaigns',
            'investments',
            'products',
            'orders',
            'transactions'
        ];
        
        for (const collectionName of collections) {
            const collection = mongoose.connection.db.collection(collectionName);
            const documents = await collection.find({}).toArray();
            
            const filePath = path.join(backupPath, `${collectionName}.json`);
            await fs.writeFile(
                filePath,
                JSON.stringify(documents, null, 2),
                'utf-8'
            );
            
            this.logger.info(`Backed up ${collectionName}: ${documents.length} records`);
        }
        
        // Create metadata file
        const metadata = {
            timestamp,
            collections: collections.length,
            totalRecords: await this.countTotalRecords(collections)
        };
        
        await fs.writeFile(
            path.join(backupPath, 'metadata.json'),
            JSON.stringify(metadata, null, 2)
        );
        
        return backupPath;
    }
    
    async verifyBackupIntegrity(backupPath: string): Promise<boolean> {
        try {
            const metadataPath = path.join(backupPath, 'metadata.json');
            const metadata = JSON.parse(await fs.readFile(metadataPath, 'utf-8'));
            
            // Verify all collection files exist
            const files = await fs.readdir(backupPath);
            const jsonFiles = files.filter(f => f.endsWith('.json') && f !== 'metadata.json');
            
            if (jsonFiles.length !== metadata.collections) {
                throw new Error('Backup file count mismatch');
            }
            
            // Verify file sizes are reasonable
            for (const file of jsonFiles) {
                const stats = await fs.stat(path.join(backupPath, file));
                if (stats.size === 0) {
                    throw new Error(`Empty backup file: ${file}`);
                }
            }
            
            return true;
        } catch (error) {
            this.logger.error('Backup integrity check failed', error);
            return false;
        }
    }
}
```


```typescript
// migration/modules/rollback-module.ts

class RollbackModule {
    async restore(backupPath: string): Promise<void> {
        this.logger.info('Starting rollback process', { backupPath });
        
        const files = await fs.readdir(backupPath);
        const jsonFiles = files.filter(f => f.endsWith('.json') && f !== 'metadata.json');
        
        for (const file of jsonFiles) {
            const collectionName = file.replace('.json', '');
            const filePath = path.join(backupPath, file);
            
            try {
                // Read backup data
                const data = JSON.parse(await fs.readFile(filePath, 'utf-8'));
                
                // Drop existing collection
                await mongoose.connection.db.dropCollection(collectionName).catch(() => {
                    // Collection may not exist, which is fine
                });
                
                // Restore data
                if (data.length > 0) {
                    const collection = mongoose.connection.db.collection(collectionName);
                    await collection.insertMany(data);
                }
                
                this.logger.info(`Restored ${collectionName}: ${data.length} records`);
                
            } catch (error) {
                this.logger.error(`Failed to restore ${collectionName}`, error);
                throw new RollbackError(`Rollback failed for ${collectionName}`, error);
            }
        }
        
        // Handle renamed collections
        await this.restoreRenamedCollections(backupPath);
        
        this.logger.info('Rollback completed successfully');
    }
    
    private async restoreRenamedCollections(backupPath: string): Promise<void> {
        // Restore FarmProject (if BusinessProject exists)
        const businessProjectExists = await this.collectionExists('businessprojects');
        if (businessProjectExists) {
            await mongoose.connection.db.renameCollection('businessprojects', 'farmprojects');
        }
        
        // Restore Business_Entity back to Farmer (if needed)
        const businessEntityExists = await this.collectionExists('business_entities');
        if (businessEntityExists) {
            await mongoose.connection.db.renameCollection('business_entities', 'farmers');
        }
    }
}
```


### Validation Module

```typescript
// migration/modules/validation-module.ts

interface ValidationRule {
    name: string;
    check: () => Promise<boolean>;
    errorMessage: string;
}

class ValidationModule {
    private rules: ValidationRule[] = [];
    
    async preCheck(): Promise<ValidationResult> {
        const results = [];
        
        // Check 1: Verify all Users with Petani role have petaniProfile
        results.push(await this.validatePetaniProfiles());
        
        // Check 2: Verify all Campaigns reference valid farmerId
        results.push(await this.validateCampaignReferences());
        
        // Check 3: Verify all FarmProjects have valid projectId format
        results.push(await this.validateProjectIds());
        
        // Check 4: Verify database connection and write permissions
        results.push(await this.validateDatabaseAccess());
        
        const passed = results.every(r => r.passed);
        const errors = results.filter(r => !r.passed).map(r => r.error);
        
        return { passed, errors, checks: results };
    }
    
    async postCheck(): Promise<ValidationResult> {
        const results = [];
        
        // Check 1: Verify no Petani or Konsumen roles remain
        const oldRoleCount = await User.countDocuments({
            role: { $in: ['Petani', 'Konsumen'] }
        });
        results.push({
            name: 'Old roles removed',
            passed: oldRoleCount === 0,
            error: oldRoleCount > 0 ? `Found ${oldRoleCount} users with old roles` : null
        });
        
        // Check 2: Verify all UMKM_Owners have umkmProfile
        const ownersWithoutProfile = await User.countDocuments({
            role: 'UMKM_Owner',
            umkmProfile: { $exists: false }
        });
        results.push({
            name: 'UMKM profiles exist',
            passed: ownersWithoutProfile === 0,
            error: ownersWithoutProfile > 0 ? `Found ${ownersWithoutProfile} owners without profiles` : null
        });
        
        // Check 3: Verify Campaign field transformations
        const campaignsWithOldFields = await Campaign.countDocuments({
            $or: [
                { commodity: { $exists: true } },
                { farmerId: { $exists: true } }
            ]
        });
        results.push({
            name: 'Campaign fields transformed',
            passed: campaignsWithOldFields === 0,
            error: campaignsWithOldFields > 0 ? `Found ${campaignsWithOldFields} campaigns with old fields` : null
        });
        
        // Check 4: Verify Investment references still valid
        results.push(await this.validateInvestmentReferences());
        
        // Check 5: Verify record count preservation
        results.push(await this.validateRecordCounts());
        
        const passed = results.every(r => r.passed);
        const errors = results.filter(r => !r.passed).map(r => r.error);
        
        return { passed, errors, checks: results };
    }
    
    private async validateInvestmentReferences(): Promise<CheckResult> {
        const invalidInvestments = await Investment.aggregate([
            {
                $lookup: {
                    from: 'campaigns',
                    localField: 'campaignId',
                    foreignField: '_id',
                    as: 'campaign'
                }
            },
            {
                $match: { 'campaign': { $size: 0 } }
            },
            {
                $count: 'invalid'
            }
        ]);
        
        const invalidCount = invalidInvestments[0]?.invalid || 0;
        
        return {
            name: 'Investment references valid',
            passed: invalidCount === 0,
            error: invalidCount > 0 ? `Found ${invalidCount} invalid investment references` : null
        };
    }
}
```


## API Layer Redesign

### API Endpoint Mapping

| Old Endpoint | New Endpoint | Status | Compatibility Strategy |
|--------------|--------------|--------|----------------------|
| `/api/auth/register/petani` | `/api/auth/register/umkm` | Updated | 307 Redirect |
| `/api/farmers` | `/api/businesses` | Updated | 307 Redirect |
| `/api/farmers/[id]` | `/api/businesses/[id]` | Updated | 307 Redirect |
| `/api/petani/dashboard` | `/api/umkm/dashboard` | Updated | 307 Redirect |
| `/api/petani/campaigns` | `/api/umkm/campaigns` | Updated | 307 Redirect |
| `/api/petani/projects` | `/api/umkm/projects` | Updated | 307 Redirect |
| `/api/petani/marketplace` | `/api/umkm/marketplace` | Updated | 307 Redirect |
| `/api/petani/my-projects` | `/api/umkm/my-projects` | Updated | 307 Redirect |
| `/api/petani/updates` | `/api/umkm/updates` | Updated | 307 Redirect |
| `/api/crowdfunding` | `/api/crowdfunding` | Preserved | No change |
| `/api/marketplace` | `/api/marketplace` | Preserved | No change |
| `/api/investor` | `/api/investor` | Preserved | No change |

### Backward Compatibility Implementation

```typescript
// app/api/auth/register/petani/route.ts (Compatibility Layer)

import { NextResponse } from 'next/server';

export async function POST(request: Request) {
    // Log deprecation warning
    console.warn('[DEPRECATED] /api/auth/register/petani called. Redirecting to /api/auth/register/umkm');
    
    // Redirect to new endpoint with 307 (preserves POST method)
    return NextResponse.redirect(
        new URL('/api/auth/register/umkm', request.url),
        { 
            status: 307,
            headers: {
                'X-Deprecated-Route': 'true',
                'X-New-Route': '/api/auth/register/umkm',
                'X-Deprecation-Date': '2024-12-31'
            }
        }
    );
}

export async function GET(request: Request) {
    return NextResponse.redirect(
        new URL('/api/auth/register/umkm', request.url),
        { status: 307 }
    );
}
```


### New API Endpoint Implementation

```typescript
// app/api/auth/register/umkm/route.ts (New Implementation)

import { NextResponse } from 'next/server';
import { User } from '@/lib/models/User';
import { Business_Entity } from '@/lib/models/Business_Entity';
import { connectDB } from '@/lib/mongodb/connection';
import bcrypt from 'bcryptjs';

export async function POST(request: Request) {
    try {
        await connectDB();
        
        const body = await request.json();
        const {
            name,
            email,
            password,
            phone,
            nik,
            businessName,
            businessType,
            industryCategory,
            businessAddress,
            employeeCount,
            yearEstablished,
            businessDescription
        } = body;
        
        // Validate required fields
        if (!businessName || !industryCategory || !businessAddress) {
            return NextResponse.json(
                { error: 'Business name, category, and address are required' },
                { status: 400 }
            );
        }
        
        // Check if user exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return NextResponse.json(
                { error: 'Email already registered' },
                { status: 400 }
            );
        }
        
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Create user with UMKM_Owner role
        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            phone,
            role: 'UMKM_Owner',
            kycStatus: 'Unverified',
            umkmProfile: {
                nik,
                businessName,
                businessAddress,
                businessCategory: industryCategory,
                employeeCount: employeeCount || 0,
                kycKTPUrl: '',
                kycBusinessLicenseUrl: ''
            }
        });
        
        // Create Business_Entity
        const businessEntity = await Business_Entity.create({
            userId: user._id,
            businessName,
            businessType: businessType || 'Mikro',
            industryCategory,
            businessAddress,
            employeeCount: employeeCount || 0,
            yearEstablished: yearEstablished || new Date().getFullYear(),
            businessDescription: businessDescription || '',
            nik,
            nib: '',  // To be filled during KYC
            npwpBusiness: '',  // To be filled during KYC
            kycKTPUrl: '',
            kycBusinessLicenseUrl: '',
            dashboardStats: {
                totalFundingReceived: 0,
                fundingGrowthPercent: 0,
                activeProjects: 0,
                salesRevenue: 0,
                salesLabel: 'This Month'
            }
        });
        
        return NextResponse.json({
            success: true,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            },
            businessEntity: {
                id: businessEntity._id,
                businessName: businessEntity.businessName
            }
        }, { status: 201 });
        
    } catch (error) {
        console.error('UMKM registration error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
```


### API Request/Response Schema Updates

```typescript
// types/api/umkm.ts - New API types

// Registration Request
interface UmkmRegistrationRequest {
    name: string;
    email: string;
    password: string;
    phone?: string;
    nik: string;
    businessName: string;
    businessType: 'Mikro' | 'Kecil' | 'Menengah';
    industryCategory: string;
    businessAddress: string;
    employeeCount?: number;
    yearEstablished?: number;
    businessDescription?: string;
}

// Registration Response
interface UmkmRegistrationResponse {
    success: boolean;
    user: {
        id: string;
        name: string;
        email: string;
        role: 'UMKM_Owner';
    };
    businessEntity: {
        id: string;
        businessName: string;
    };
}

// Dashboard Response
interface UmkmDashboardResponse {
    user: {
        name: string;
        email: string;
        kycStatus: string;
    };
    businessEntity: {
        businessName: string;
        industryCategory: string;
        businessType: string;
    };
    stats: {
        totalFundingReceived: number;
        fundingGrowthPercent: number;
        activeProjects: number;
        salesRevenue: number;
    };
    recentProjects: Array<{
        projectId: string;
        title: string;
        status: string;
        progress: number;
        currentFunding: string;
        fundingGoal: string;
    }>;
    recentActivities: Array<{
        type: string;
        message: string;
        time: string;
        icon: string;
    }>;
}

// Campaign Creation Request
interface BusinessCampaignCreateRequest {
    title: string;
    description: string;
    businessCategory: string;
    projectScale: string;
    expectedOutcome: string;
    targetAmount: number;
    bannerUrl?: string;
    investmentTerms: {
        minInvestment: number;
        profitSharing: number;
        fundingDeadline: string;
        returnIfFailed: boolean;
    };
    activities: Array<{
        milestone: 'Planning' | 'Launch' | 'Operation' | 'Completion';
        name: string;
        description: string;
        startDate: string;
        endDate: string;
        items: Array<{
            name: string;
            category: string;
            quantity: number;
            unit: string;
            unitPrice: number;
            costType: string;
        }>;
    }>;
}
```


## Frontend Architecture Updates

### Route Structure Changes

```mermaid
graph TD
    subgraph "Old Structure (FreshChain)"
        OLD_ROOT["/app/(dashboard)"]
        OLD_PETANI["/app/(dashboard)/petani"]
        OLD_DASH["/petani/dashboard"]
        OLD_PROJ["/petani/projects"]
        OLD_CAMP["/petani/crowdfunding"]
        OLD_MARK["/petani/marketplace"]
        OLD_WAL["/petani/wallet"]
    end
    
    subgraph "New Structure (BizFun)"
        NEW_ROOT["/app/(dashboard)"]
        NEW_UMKM["/app/(dashboard)/umkm"]
        NEW_DASH["/umkm/dashboard"]
        NEW_PROJ["/umkm/projects"]
        NEW_CAMP["/umkm/crowdfunding"]
        NEW_MARK["/umkm/marketplace"]
        NEW_WAL["/umkm/wallet"]
    end
    
    OLD_ROOT --> OLD_PETANI
    OLD_PETANI --> OLD_DASH
    OLD_PETANI --> OLD_PROJ
    OLD_PETANI --> OLD_CAMP
    OLD_PETANI --> OLD_MARK
    OLD_PETANI --> OLD_WAL
    
    NEW_ROOT --> NEW_UMKM
    NEW_UMKM --> NEW_DASH
    NEW_UMKM --> NEW_PROJ
    NEW_UMKM --> NEW_CAMP
    NEW_UMKM --> NEW_MARK
    NEW_UMKM --> NEW_WAL
    
    OLD_PETANI -.redirect.-> NEW_UMKM
```

### File Reorganization Plan

**Directory Renames:**
```
app/(dashboard)/petani/                  → app/(dashboard)/umkm/
app/(dashboard)/petani/dashboard/        → app/(dashboard)/umkm/dashboard/
app/(dashboard)/petani/projects/         → app/(dashboard)/umkm/projects/
app/(dashboard)/petani/crowdfunding/     → app/(dashboard)/umkm/crowdfunding/
app/(dashboard)/petani/marketplace/      → app/(dashboard)/umkm/marketplace/
app/(dashboard)/petani/my-projects/      → app/(dashboard)/umkm/my-projects/
app/(dashboard)/petani/wallet/           → app/(dashboard)/umkm/wallet/
app/(dashboard)/petani/investments/      → app/(dashboard)/umkm/investments/
app/(dashboard)/petani/kyc/              → app/(dashboard)/umkm/kyc/
```

**API Route Renames:**
```
app/api/petani/                          → app/api/umkm/
app/api/petani/dashboard/                → app/api/umkm/dashboard/
app/api/petani/campaigns/                → app/api/umkm/campaigns/
app/api/petani/projects/                 → app/api/umkm/projects/
app/api/petani/marketplace/              → app/api/umkm/marketplace/
app/api/petani/my-projects/              → app/api/umkm/my-projects/
app/api/petani/updates/                  → app/api/umkm/updates/
app/api/farmers/                         → app/api/businesses/
app/api/auth/register/petani/            → app/api/auth/register/umkm/
```


### Next.js Redirect Configuration

```typescript
// next.config.js

/** @type {import('next').NextConfig} */
const nextConfig = {
    async redirects() {
        return [
            // Dashboard routes
            {
                source: '/petani/:path*',
                destination: '/umkm/:path*',
                permanent: true,  // 308 redirect
            },
            // Old farmer routes
            {
                source: '/farmers',
                destination: '/businesses',
                permanent: true,
            },
            {
                source: '/farmers/:id',
                destination: '/businesses/:id',
                permanent: true,
            },
            // Specific redirects for common pages
            {
                source: '/petani',
                destination: '/umkm/dashboard',
                permanent: true,
            },
            {
                source: '/petani/dashboard',
                destination: '/umkm/dashboard',
                permanent: true,
            },
            {
                source: '/petani/projects/create',
                destination: '/umkm/projects/create',
                permanent: true,
            },
            {
                source: '/petani/crowdfunding/:id',
                destination: '/umkm/crowdfunding/:id',
                permanent: true,
            }
        ];
    },
    
    // ... other config
};

module.exports = nextConfig;
```

### Middleware Route Protection Updates

```typescript
// middleware.ts

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function middleware(request: NextRequest) {
    const token = await getToken({ req: request });
    const { pathname } = request.nextUrl;
    
    // Protect UMKM routes (formerly petani routes)
    if (pathname.startsWith('/umkm')) {
        if (!token) {
            return NextResponse.redirect(new URL('/', request.url));
        }
        
        if (token.role !== 'UMKM_Owner') {
            return NextResponse.redirect(new URL('/unauthorized', request.url));
        }
    }
    
    // Protect investor routes
    if (pathname.startsWith('/investor')) {
        if (!token || token.role !== 'Investor') {
            return NextResponse.redirect(new URL('/', request.url));
        }
    }
    
    // Protect admin routes
    if (pathname.startsWith('/admin')) {
        if (!token || token.role !== 'Admin') {
            return NextResponse.redirect(new URL('/', request.url));
        }
    }
    
    return NextResponse.next();
}

export const config = {
    matcher: [
        '/umkm/:path*',
        '/investor/:path*',
        '/admin/:path*'
    ]
};
```


### Component Renaming Strategy

**Automated Renaming Script:**

```typescript
// scripts/rename-components.ts

import fs from 'fs/promises';
import path from 'path';
import { glob } from 'glob';

interface RenameMapping {
    pattern: RegExp;
    replacement: string;
}

const FILE_RENAME_RULES: RenameMapping[] = [
    { pattern: /farmer/gi, replacement: 'business' },
    { pattern: /petani/gi, replacement: 'umkm' },
    { pattern: /farm(?!er)/gi, replacement: 'business' },
];

const CONTENT_RENAME_RULES: RenameMapping[] = [
    { pattern: /\bFarmer\b/g, replacement: 'BusinessOwner' },
    { pattern: /\bfarmer\b/g, replacement: 'businessOwner' },
    { pattern: /\bPetani\b/g, replacement: 'UmkmOwner' },
    { pattern: /\bpetani\b/g, replacement: 'umkm' },
    { pattern: /\bFarmProject\b/g, replacement: 'BusinessProject' },
    { pattern: /\bfarmProject\b/g, replacement: 'businessProject' },
    { pattern: /FreshChain/g, replacement: 'BizFun' },
];

class ComponentRenamer {
    private renamedFiles: Map<string, string> = new Map();
    
    async execute() {
        // Step 1: Rename files and directories
        await this.renameFiles();
        
        // Step 2: Update file contents
        await this.updateFileContents();
        
        // Step 3: Update import statements
        await this.updateImports();
        
        // Step 4: Generate mapping report
        await this.generateReport();
    }
    
    private async renameFiles() {
        const files = await glob('**/*.{ts,tsx,js,jsx}', {
            ignore: ['node_modules/**', '.next/**', 'dist/**']
        });
        
        for (const filePath of files) {
            const dir = path.dirname(filePath);
            const filename = path.basename(filePath);
            
            let newFilename = filename;
            for (const rule of FILE_RENAME_RULES) {
                newFilename = newFilename.replace(rule.pattern, rule.replacement);
            }
            
            if (newFilename !== filename) {
                const newPath = path.join(dir, newFilename);
                await fs.rename(filePath, newPath);
                this.renamedFiles.set(filePath, newPath);
                console.log(`Renamed: ${filePath} -> ${newPath}`);
            }
        }
    }
    
    private async updateFileContents() {
        const files = await glob('**/*.{ts,tsx,js,jsx,md,json}', {
            ignore: ['node_modules/**', '.next/**', 'dist/**', 'package-lock.json']
        });
        
        for (const filePath of files) {
            let content = await fs.readFile(filePath, 'utf-8');
            let updated = false;
            
            for (const rule of CONTENT_RENAME_RULES) {
                const newContent = content.replace(rule.pattern, rule.replacement);
                if (newContent !== content) {
                    content = newContent;
                    updated = true;
                }
            }
            
            if (updated) {
                await fs.writeFile(filePath, content, 'utf-8');
                console.log(`Updated content: ${filePath}`);
            }
        }
    }
    
    private async updateImports() {
        const files = await glob('**/*.{ts,tsx,js,jsx}', {
            ignore: ['node_modules/**', '.next/**', 'dist/**']
        });
        
        for (const filePath of files) {
            let content = await fs.readFile(filePath, 'utf-8');
            let updated = false;
            
            // Update import paths
            this.renamedFiles.forEach((newPath, oldPath) => {
                const oldImport = oldPath.replace(/\.(ts|tsx|js|jsx)$/, '');
                const newImport = newPath.replace(/\.(ts|tsx|js|jsx)$/, '');
                
                const importPattern = new RegExp(
                    `(from\\s+['"])${oldImport.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(['"])`,
                    'g'
                );
                
                const newContent = content.replace(importPattern, `$1${newImport}$2`);
                if (newContent !== content) {
                    content = newContent;
                    updated = true;
                }
            });
            
            if (updated) {
                await fs.writeFile(filePath, content, 'utf-8');
                console.log(`Updated imports: ${filePath}`);
            }
        }
    }
}
```


## UI/UX Updates

### Branding and Terminology Updates

**Text Replacement Rules:**

| Context | Old Text (Indonesian) | New Text (Indonesian) | Old Text (English) | New Text (English) |
|---------|---------------------|---------------------|-------------------|------------------|
| User Role | Petani | Pemilik UMKM | Farmer | Business Owner |
| Entity | Kelompok Tani | Bisnis UMKM | Farm Group | UMKM Business |
| Project | Proyek Pertanian | Proyek Bisnis | Farm Project | Business Project |
| Campaign | Kampanye Pertanian | Kampanye Bisnis | Farm Campaign | Business Campaign |
| Milestone | Panen | Penyelesaian | Harvest | Completion |
| Milestone | Penanaman | Peluncuran | Planting | Launch |
| Milestone | Pemeliharaan | Operasional | Maintenance | Operation |
| Milestone | Persiapan | Perencanaan | Preparation | Planning |
| Field | Komoditas | Kategori Bisnis | Commodity | Business Category |
| Field | Luas Lahan | Skala Proyek | Land Area | Project Scale |
| Field | Target Panen | Hasil yang Diharapkan | Harvest Target | Expected Outcome |
| Dashboard | Proyek Aktif | Proyek Bisnis Aktif | Active Projects | Active Business Projects |
| Platform | FreshChain | BizFun | FreshChain | BizFun |

### Dashboard Label Updates

```typescript
// components/umkm/DashboardStats.tsx

const dashboardLabels = {
    id: {
        totalFunding: 'Total Pendanaan Diterima',
        fundingGrowth: 'Pertumbuhan Pendanaan',
        activeProjects: 'Proyek Bisnis Aktif',
        salesRevenue: 'Pendapatan Penjualan',
        createProject: 'Buat Proyek Baru',
        viewAllProjects: 'Lihat Semua Proyek',
        recentActivities: 'Aktivitas Terbaru',
        projectStatus: 'Status Proyek',
        fundingProgress: 'Progress Pendanaan',
    },
    en: {
        totalFunding: 'Total Funding Received',
        fundingGrowth: 'Funding Growth',
        activeProjects: 'Active Business Projects',
        salesRevenue: 'Sales Revenue',
        createProject: 'Create New Project',
        viewAllProjects: 'View All Projects',
        recentActivities: 'Recent Activities',
        projectStatus: 'Project Status',
        fundingProgress: 'Funding Progress',
    }
};

export function DashboardStats({ stats, locale = 'id' }) {
    const labels = dashboardLabels[locale];
    
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <StatCard
                title={labels.totalFunding}
                value={formatCurrency(stats.totalFundingReceived)}
                growth={stats.fundingGrowthPercent}
                icon={<DollarSignIcon />}
            />
            <StatCard
                title={labels.activeProjects}
                value={stats.activeProjects}
                icon={<BriefcaseIcon />}
            />
            <StatCard
                title={labels.salesRevenue}
                value={formatCurrency(stats.salesRevenue)}
                icon={<TrendingUpIcon />}
            />
        </div>
    );
}
```


### Logo and Brand Assets Update

**Asset Replacement Plan:**

```typescript
// public/assets/branding/
FreshChain-logo.svg          → BizFun-logo.svg
FreshChain-logo-dark.svg     → BizFun-logo-dark.svg
FreshChain-icon.svg          → BizFun-icon.svg
favicon-freshchain.ico       → favicon-bizfun.ico

// Brand colors update (tailwind.config.js)
const brandColors = {
    // Old FreshChain colors (green agriculture theme)
    old: {
        primary: '#10B981',      // Emerald green
        secondary: '#059669',    // Dark green
        accent: '#34D399',       // Light green
    },
    // New BizFun colors (professional business theme)
    new: {
        primary: '#3B82F6',      // Blue
        secondary: '#1E40AF',    // Dark blue
        accent: '#60A5FA',       // Light blue
    }
};
```

### Page Title and Meta Tag Updates

```typescript
// app/layout.tsx

export const metadata: Metadata = {
    title: {
        default: 'BizFun - Platform Crowdfunding UMKM Indonesia',
        template: '%s | BizFun'
    },
    description: 'Platform crowdfunding dan marketplace untuk mendukung pertumbuhan UMKM Indonesia melalui pendanaan kolektif dan penjualan produk.',
    keywords: ['UMKM', 'crowdfunding', 'Indonesia', 'bisnis', 'pendanaan', 'marketplace'],
    authors: [{ name: 'BizFun Team' }],
    openGraph: {
        title: 'BizFun - Platform Crowdfunding UMKM',
        description: 'Dukung UMKM Indonesia berkembang',
        type: 'website',
        locale: 'id_ID',
        siteName: 'BizFun',
    },
    twitter: {
        card: 'summary_large_image',
        title: 'BizFun - Platform Crowdfunding UMKM',
        description: 'Dukung UMKM Indonesia berkembang',
    }
};

// app/(dashboard)/umkm/dashboard/page.tsx
export const metadata: Metadata = {
    title: 'Dashboard Pemilik UMKM',
    description: 'Kelola proyek bisnis dan pantau pendanaan Anda'
};

// app/(dashboard)/umkm/projects/create/page.tsx
export const metadata: Metadata = {
    title: 'Buat Proyek Bisnis Baru',
    description: 'Buat proyek crowdfunding untuk bisnis UMKM Anda'
};
```

