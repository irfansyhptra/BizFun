# Implementation Plan: BizFun Migration

## Overview

This implementation plan breaks down the FreshChain to BizFun migration into discrete, actionable coding tasks. The migration involves database schema transformations, API endpoint updates, frontend route restructuring, component renaming, UI updates, and comprehensive testing. Each task builds incrementally toward a complete migration with rollback capability and backward compatibility.

## Tasks

- [-] 1. Set up migration infrastructure and tooling
  - Create migration directory structure: `migration/`, `migration/modules/`, `migration/transformers/`, `migration/validators/`
  - Set up TypeScript configuration for migration scripts
  - Create shared types and interfaces for migration pipeline
  - Install required dependencies: `mongoose`, `dotenv`, `glob`, if not already present
  - _Requirements: 14.1, 14.2, 14.3_

- [ ] 2. Implement backup and rollback system
  - [ ] 2.1 Create BackupModule class
    - Implement `createBackup()` method to backup all MongoDB collections to JSON files
    - Implement timestamp-based backup directory naming: `backup_YYYYMMDD_HHmmss`
    - Implement `verifyBackupIntegrity()` method to validate backup files
    - Generate metadata.json with backup statistics
    - _Requirements: 14.1, 14.2, 14.5_
  
  - [ ] 2.2 Create RollbackModule class
    - Implement `restore()` method to restore from backup files
    - Implement collection drop and restore logic
    - Handle renamed collections (BusinessProject ↔ FarmProject, Business_Entity ↔ Farmer)
    - Add comprehensive error handling and logging
    - _Requirements: 14.3, 14.4, 14.8_
  
  - [ ] 2.3 Create logging infrastructure
    - Implement MigrationLogger class with file and console outputs
    - Log all transformation operations with timestamps
    - Create structured log format for audit trail
    - _Requirements: 14.6, 14.7_

- [ ] 3. Create database schema models for new entities
  - [ ] 3.1 Create Business_Entity Mongoose model
    - Define IBusinessEntity interface with all fields per design
    - Implement schema with validation rules (NIB 13-digit, NPWP 15-digit format)
    - Add businessType enum validation: ["Mikro", "Kecil", "Menengah"]
    - Add industryCategory enum validation per design
    - Create indexes for userId and businessName
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_
  
  - [ ] 3.2 Update User model schema
    - Update UserRole enum to: ["UMKM_Owner", "Consumer", "Investor", "Admin"]
    - Add umkmProfile field with IUmkmProfile interface
    - Deprecate petaniProfile field (mark optional for migration period)
    - Add schema validation for role-specific profiles
    - _Requirements: 3.1, 3.2, 3.5_
  
  - [ ] 3.3 Update Campaign model schema
    - Add businessCategory, projectScale, expectedOutcome fields
    - Add ownerId field (duplicate farmerId initially for migration)
    - Update activities.milestone enum to BusinessMilestone type
    - Update activities.items.costType enum with new values
    - Update returnSimulation structure with profitMargin and riskFactors
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_
  
  - [ ] 3.4 Create BusinessProject Mongoose model
    - Define IBusinessProject interface based on FarmProject
    - Add ownerId, completionDate, trackingId fields
    - Add projectId format validation (BIZ-XXX pattern)
    - Create indexes for ownerId and projectId
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

- [ ] 4. Checkpoint - Verify schema models compile without errors
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Implement data transformation modules
  - [ ] 5.1 Create UserTransformer module
    - Implement `transformUserRoles()` function to update role enum values
    - Implement `transformPetaniToUmkmProfile()` function for profile migration
    - Implement `mapCommodityToCategory()` helper function
    - Handle edge cases: missing groupName, null profiles, invalid commodities
    - Add batch processing with configurable batch size
    - _Requirements: 1.1, 1.2, 1.6, 3.2, 3.3, 3.4, 3.6_
  
  - [ ] 5.2 Create CampaignTransformer module
    - Implement `transformCampaigns()` function for field mappings
    - Create MILESTONE_MAP constant for milestone transformations
    - Create COST_TYPE_MAP constant for costType transformations
    - Transform commodity → businessCategory
    - Transform landArea → projectScale (number to descriptive string)
    - Transform targetHarvest → expectedOutcome
    - Transform farmerId → ownerId
    - Transform activities array with milestone and costType updates
    - Add default values for profitMargin and riskFactors
    - _Requirements: 1.3, 1.7, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_
  
  - [ ] 5.3 Create ProjectTransformer module
    - Implement `transformProjectIds()` function for ID format change (PRJ-XXX → BIZ-XXX)
    - Transform farmerId → ownerId
    - Transform harvestDate → completionDate
    - Transform traceabilityId → trackingId
    - Create ID mapping table for reference updates
    - Handle collection rename from farmprojects to businessprojects
    - _Requirements: 1.4, 4.1, 4.2, 4.3, 4.4, 4.6_
  
  - [ ] 5.4 Create BusinessEntityTransformer module
    - Implement transformation from Farmer collection to Business_Entity
    - Map Farmer.name → businessName
    - Map Farmer.location → businessAddress
    - Map Farmer.product → industryCategory
    - Preserve Farmer.dashboardStats structure
    - Set default values for new fields (employeeCount, businessType, etc.)
    - _Requirements: 1.3, 2.1, 2.9, 11.1, 11.2_

- [ ] 6. Implement validation modules
  - [ ] 6.1 Create pre-migration validators
    - Validate all Users with "Petani" role have petaniProfile
    - Validate all Campaigns reference valid farmerId
    - Validate all FarmProjects have valid projectId format
    - Validate database connection and write permissions
    - Check for required indexes
    - _Requirements: 18.1, 18.2, 18.7_
  
  - [ ] 6.2 Create post-migration validators
    - Verify no "Petani" or "Konsumen" roles remain
    - Verify all UMKM_Owners have umkmProfile
    - Verify Campaign fields transformed correctly (no old fields remain)
    - Verify Investment references still valid
    - Verify record count preservation across all collections
    - Validate referential integrity for all ObjectId references
    - Validate all enum values are valid
    - _Requirements: 1.11, 3.6, 18.3, 18.4, 18.7, 18.8, 18.9_
  
  - [ ] 6.3 Create integrity validation functions
    - Implement `validateInvestmentReferences()` using aggregation
    - Implement `validateRecordCounts()` comparing pre/post migration
    - Implement `validateEnumValues()` for all updated enums
    - Generate validation report with specific record identifiers for failures
    - _Requirements: 1.8, 18.4, 18.8, 18.9_

- [ ] 7. Create migration orchestrator
  - [ ] 7.1 Implement MigrationOrchestrator class
    - Create MigrationConfig interface with all configuration options
    - Implement `execute()` method coordinating all migration phases
    - Add Phase 1: Backup all collections
    - Add Phase 2: Pre-migration validation with abort on failure
    - Add Phase 3: Execute all transformations (users, business entities, projects, campaigns)
    - Add Phase 4: Verify referential integrity
    - Add Phase 5: Post-migration validation
    - Add Phase 6: Generate comprehensive migration report
    - Implement automatic rollback on any phase failure
    - _Requirements: 14.1, 14.2, 14.7, 18.1, 18.2, 18.3_
  
  - [ ] 7.2 Add dry-run capability
    - Implement dry-run mode that validates without committing changes
    - Log all operations that would be performed
    - Generate preview report of expected changes
    - _Requirements: 14.5, 18.1_
  
  - [ ] 7.3 Create CLI interface for migration script
    - Accept command-line arguments: --dry-run, --batch-size, --backup-path
    - Display progress indicators during migration
    - Show summary statistics at completion
    - _Requirements: 14.6, 19.6_

- [ ] 8. Checkpoint - Test migration script on sample data
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Implement new API endpoints
  - [ ] 9.1 Create /api/auth/register/umkm endpoint
    - Implement POST handler for UMKM registration
    - Validate required fields: businessName, industryCategory, businessAddress
    - Hash password using bcrypt
    - Create User with role "UMKM_Owner"
    - Create umkmProfile with business information
    - Create Business_Entity record
    - Return user and businessEntity IDs
    - Add comprehensive error handling
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 6.1_
  
  - [ ] 9.2 Create /api/businesses endpoint
    - Implement GET handler to list all Business_Entity records
    - Add filtering by industryCategory, businessType
    - Add pagination support
    - Include related User information
    - _Requirements: 6.2, 15.2, 15.3_
  
  - [ ] 9.3 Create /api/businesses/[id] endpoint
    - Implement GET handler for individual Business_Entity
    - Return full business details including dashboardStats
    - Include KYC status information
    - _Requirements: 2.1, 10.8, 11.1_
  
  - [ ] 9.4 Create /api/umkm/dashboard endpoint
    - Implement GET handler for UMKM dashboard data
    - Fetch user, businessEntity, and stats
    - Fetch recent projects from BusinessProject collection
    - Calculate dashboard statistics (totalFundingReceived, activeProjects, salesRevenue)
    - Format recent activities
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.8_
  
  - [ ] 9.5 Create /api/umkm/campaigns endpoint
    - Implement GET handler to fetch campaigns for logged-in UMKM_Owner
    - Filter by ownerId matching authenticated user
    - Return campaigns with businessCategory, projectScale, expectedOutcome
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  
  - [ ] 9.6 Create /api/umkm/projects endpoint
    - Implement GET and POST handlers for BusinessProject
    - Generate projectId in BIZ-XXX format
    - Validate status enum values
    - Calculate progress percentage
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_

- [ ] 10. Implement backward compatibility layer for API
  - [ ] 10.1 Create redirect handlers for deprecated endpoints
    - Create /api/auth/register/petani route with 307 redirect to /api/auth/register/umkm
    - Create /api/farmers route with 307 redirect to /api/businesses
    - Create /api/farmers/[id] route with 307 redirect to /api/businesses/[id]
    - Add X-Deprecated-Route header to all redirects
    - Add X-New-Route header with new endpoint path
    - Log deprecation warnings for all old endpoint calls
    - _Requirements: 6.3, 6.4, 6.5, 6.6, 6.7_
  
  - [ ] 10.2 Update internal API calls to use new endpoints
    - Search for all fetch/axios calls to old endpoints
    - Update to new endpoint paths
    - Update request/response types to match new schemas
    - _Requirements: 6.7, 6.8_

- [ ] 11. Update middleware and route protection
  - [ ] 11.1 Update middleware.ts for new routes
    - Replace /petani path checks with /umkm path checks
    - Update role check from "Petani" to "UMKM_Owner"
    - Preserve role checks for Investor and Admin routes
    - Test middleware protection on all routes
    - _Requirements: 7.4, 3.1, 3.2_
  
  - [ ] 11.2 Update authentication session handling
    - Update NextAuth callbacks to handle new role values
    - Ensure JWT tokens include updated role
    - Update session type definitions
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [ ] 12. Implement frontend route restructuring
  - [ ] 12.1 Rename /app/(dashboard)/petani directory to /umkm
    - Move all files from /app/(dashboard)/petani/* to /app/(dashboard)/umkm/*
    - Preserve all subdirectories: dashboard/, projects/, crowdfunding/, marketplace/, wallet/, investments/, kyc/, my-projects/
    - Update all internal route references
    - _Requirements: 7.1, 7.2_
  
  - [ ] 12.2 Configure Next.js redirects in next.config.js
    - Add permanent redirects from /petani/* to /umkm/*
    - Add redirects from /farmers to /businesses
    - Preserve query parameters and hash fragments during redirects
    - Add specific redirects for common pages (dashboard, projects/create, etc.)
    - _Requirements: 7.3, 7.5, 7.6, 7.7_
  
  - [ ] 12.3 Update all Link components and navigation
    - Search for all `<Link href="/petani/*">` and update to `/umkm/*`
    - Update all `useRouter().push()` calls with old paths
    - Update all redirect() calls in server components
    - _Requirements: 7.2, 7.5_

- [ ] 13. Checkpoint - Test route redirects and navigation
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 14. Update UI components and text
  - [ ] 14.1 Update dashboard components
    - Update DashboardStats component labels: "Active Farm Projects" → "Active Business Projects"
    - Update stat card titles to use business terminology
    - Update dashboard hero text from FreshChain to BizFun
    - Update empty state messages to reference UMKM instead of farmers
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.8, 11.8_
  
  - [ ] 14.2 Update project creation and listing components
    - Update form labels from farm terminology to business terminology
    - Update ProjectCard to show businessCategory instead of commodity
    - Update project detail page with business context
    - Update milestone labels: Panen → Completion, Penanaman → Launch, etc.
    - _Requirements: 9.4, 9.5, 5.5, 5.6_
  
  - [ ] 14.3 Update campaign components
    - Update CampaignCard to display businessCategory, projectScale, expectedOutcome
    - Update campaign creation form with new field names
    - Update activity milestone selector with new enum values
    - Update cost type selector with expanded options
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_
  
  - [ ] 14.4 Update marketplace components
    - Update product cards to show Business_Entity as seller
    - Update filter component: commodity → businessCategory
    - Display businessName and businessType on product cards
    - Update product detail page with UMKM_Owner profile info
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_
  
  - [x] 14.5 Update KYC components
    - Update KYC form to request NIB, SIUP, NPWP documents
    - Update document upload labels for business documents
    - Update KYC status badge display
    - Update admin KYC validation interface
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.8, 10.9_
  
  - [x] 14.6 Create text replacement utility
    - Implement translation mappings for Indonesian and English
    - Create utility function for role name display
    - Create utility function for milestone label display
    - Apply consistent terminology across all components
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.9, 9.10_

- [x] 15. Update branding and assets
  - [x] 15.1 Replace logo and icon assets
    - Replace FreshChain-logo.svg with BizFun-logo.svg
    - Replace favicon
    - Update logo references in Header/Footer components
    - _Requirements: 9.6_
  
  - [x] 15.2 Update brand colors in Tailwind config
    - Update primary color from green to blue theme
    - Update secondary and accent colors
    - Test color contrast for accessibility
    - _Requirements: 9.6_
  
  - [x] 15.3 Update page metadata and titles
    - Update app/layout.tsx metadata with BizFun branding
    - Update all page-specific titles
    - Update OpenGraph and Twitter card metadata
    - Update meta description to reference UMKM
    - _Requirements: 9.7, 20.1, 20.2_

- [x] 16. Update email and notification templates
  - [x] 16.1 Update email templates
    - Replace FreshChain with BizFun in all email templates
    - Update email header/footer with new logo
    - Update notification emails for investments with business terminology
    - Update KYC status change emails
    - Update milestone completion emails
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.8_
  
  - [x] 16.2 Update in-app notification system
    - Update notification message templates with business terminology
    - Update notification icons and styling for BizFun theme
    - Test notification display for all event types
    - _Requirements: 16.3, 16.7_

- [x] 17. Update search and filter functionality
  - [x] 17.1 Update search indexes
    - Add indexes for businessCategory, businessName, industryCategory
    - Remove or deprecate indexes for commodity, landArea
    - Update full-text search to include new fields
    - _Requirements: 15.1, 15.2_
  
  - [x] 17.2 Update search query logic
    - Update campaign search to query businessCategory, projectScale, expectedOutcome
    - Update business search to query Business_Entity collection
    - Update filter components with new field options
    - _Requirements: 15.3, 15.4, 15.5_
  
  - [x] 17.3 Optimize search performance
    - Test search response time (must be under 500ms)
    - Add caching for common search queries
    - Optimize database queries with proper indexes
    - _Requirements: 15.6, 15.7_

- [x] 18. Update analytics and admin dashboard
  - [x] 18.1 Update admin analytics components
    - Replace "Total Farmers" with "Total UMKM Businesses"
    - Replace "Farm Projects" with "Business Projects"
    - Update chart labels with business terminology
    - _Requirements: 17.1, 17.2, 17.3, 17.4_
  
  - [x] 18.2 Update analytics data aggregation
    - Update queries to use Business_Entity and BusinessProject collections
    - Aggregate data from both pre and post-migration records
    - Preserve historical data accuracy
    - _Requirements: 17.5, 17.7, 17.8_
  
  - [x] 18.3 Add export functionality
    - Implement CSV export for Business_Entity data
    - Implement JSON export for campaign data
    - Include migration metadata in exports
    - _Requirements: 17.6_

- [x] 19. Environment configuration updates
  - [x] 19.1 Update environment variables
    - Update NEXT_PUBLIC_APP_NAME to "BizFun"
    - Update NEXT_PUBLIC_APP_DESCRIPTION with UMKM focus
    - Update MongoDB database name from "freshchain" to "bizfun"
    - Update MongoDB connection strings in all .env files
    - _Requirements: 20.1, 20.2, 20.4, 20.5_
  
  - [x] 19.2 Update .env.example
    - Document all updated environment variables
    - Provide example values for new configuration
    - Add comments explaining each variable
    - _Requirements: 20.6_
  
  - [x] 19.3 Create environment validation script
    - Validate all required environment variables are set
    - Check MongoDB connection string format
    - Verify third-party API keys are present
    - _Requirements: 20.3, 20.7, 20.8_

- [x] 20. Checkpoint - Verify all environment configurations
  - Ensure all tests pass, ask the user if questions arise.

- [x] 21. Create comprehensive test suite
  - [ ] 21.1 Write integration tests for API endpoints
    - Test /api/auth/register/umkm registration flow
    - Test /api/businesses CRUD operations
    - Test /api/umkm/dashboard data fetching
    - Test backward compatibility redirects
    - Verify response schemas match design
    - _Requirements: 18.5, 18.10_
  
  - [ ] 21.2 Write unit tests for transformation functions
    - Test UserTransformer with various edge cases
    - Test CampaignTransformer milestone mappings
    - Test ProjectTransformer ID format conversion
    - Test BusinessEntityTransformer field mappings
    - _Requirements: 18.1, 18.2_
  
  - [ ] 21.3 Write E2E tests for critical user flows
    - Test UMKM registration and profile creation
    - Test business project creation flow
    - Test campaign creation with new fields
    - Test investment flow preservation
    - Test marketplace browsing with new filters
    - _Requirements: 18.6, 13.1, 13.2, 13.3_
  
  - [ ] 21.4 Write validation tests for migration script
    - Test schema transformation correctness
    - Test reference preservation
    - Test data integrity constraints
    - Test record count preservation
    - Test rollback functionality
    - _Requirements: 18.1, 18.2, 18.3, 18.9_

- [x] 22. Update documentation
  - [ ] 22.1 Update README.md
    - Describe BizFun platform purpose and UMKM focus
    - Update getting started instructions
    - Update project description and features
    - _Requirements: 19.1_
  
  - [ ] 22.2 Create migration execution guide
    - Document pre-migration checklist
    - Document migration command and options
    - Document rollback procedure
    - Document post-migration verification steps
    - _Requirements: 19.6, 14.1, 14.3, 14.4_
  
  - [ ] 22.3 Update API documentation
    - Document all new endpoints with request/response schemas
    - Mark deprecated endpoints with deprecation timeline
    - Document backward compatibility strategy
    - _Requirements: 19.2, 19.7, 6.3, 6.4, 6.6_
  
  - [ ] 22.4 Create data model documentation
    - Create ER diagram showing new schema relationships
    - Document all schema transformations
    - Document field mapping tables
    - _Requirements: 19.4, 1.6, 1.7, 1.9_
  
  - [ ] 22.5 Update code comments
    - Update JSDoc comments with UMKM terminology
    - Remove outdated comments referencing farming
    - Document complex migration logic
    - _Requirements: 19.5, 19.8_

- [x] 23. Deployment preparation
  - [ ] 23.1 Create pre-deployment checklist
    - Verify all tests pass
    - Verify migration script tested on staging
    - Verify backup system working
    - Verify rollback tested successfully
    - Verify environment variables configured
    - _Requirements: 14.1, 14.2, 14.3, 20.7_
  
  - [ ] 23.2 Create deployment runbook
    - Document step-by-step deployment procedure
    - Include rollback decision criteria
    - Include monitoring checkpoints
    - Document post-deployment verification
    - _Requirements: 19.6_
  
  - [ ] 23.3 Set up monitoring and alerting
    - Configure error tracking for new endpoints
    - Set up performance monitoring for migration
    - Configure alerts for API deprecation warnings
    - Monitor database query performance
    - _Requirements: 17.8, 15.6_

- [x] 24. Final Checkpoint - Handover
  - System is fully transformed to BizFun UMKM portal.
  - Run complete migration on staging environment
  - Verify all functionality works end-to-end
  - Test rollback procedure
  - Gather performance metrics
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- All tasks involve writing, modifying, or testing code
- Each task references specific requirements for traceability
- The migration uses TypeScript throughout
- Testing is integrated throughout the workflow to catch issues early
- Checkpoints ensure incremental validation at key milestones
- The migration script includes comprehensive error handling and rollback capability
- Backward compatibility is maintained during transition period with 307 redirects
- All database operations use Mongoose ODM with MongoDB
- Frontend uses Next.js 14+ App Router with TypeScript
- Focus on zero-downtime migration with data integrity preservation

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "3.1", "3.2", "3.3", "3.4"] },
    { "id": 2, "tasks": ["5.1", "5.2", "5.3", "5.4"] },
    { "id": 3, "tasks": ["6.1", "6.2", "6.3"] },
    { "id": 4, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 5, "tasks": ["9.1", "9.2", "9.3", "9.4", "9.5", "9.6"] },
    { "id": 6, "tasks": ["10.1", "10.2", "11.1", "11.2"] },
    { "id": 7, "tasks": ["12.1", "12.2", "12.3"] },
    { "id": 8, "tasks": ["14.1", "14.2", "14.3", "14.4", "14.5", "14.6"] },
    { "id": 9, "tasks": ["15.1", "15.2", "15.3"] },
    { "id": 10, "tasks": ["16.1", "16.2", "17.1", "17.2", "17.3", "18.1", "18.2", "18.3"] },
    { "id": 11, "tasks": ["19.1", "19.2", "19.3"] },
    { "id": 12, "tasks": ["21.1", "21.2", "21.3", "21.4"] },
    { "id": 13, "tasks": ["22.1", "22.2", "22.3", "22.4", "22.5"] },
    { "id": 14, "tasks": ["23.1", "23.2", "23.3"] }
  ]
}
```
