# Requirements Document

## Introduction

This document specifies the requirements for migrating the FreshChain platform (farmer-focused crowdfunding and marketplace) to BizFun (UMKM/SME-focused crowdfunding and marketplace platform). The migration involves comprehensive changes to data models, terminology, business logic, user interfaces, and API endpoints while maintaining core functionality for crowdfunding, marketplace, and investment tracking.

## Glossary

- **BizFun_Platform**: The new UMKM-focused crowdfunding and marketplace platform (formerly FreshChain)
- **UMKM_Owner**: Small and Medium Enterprise business owner (formerly Petani/Farmer)
- **Business_Entity**: A registered UMKM business profile containing business information, KYC documents, and operational data
- **Business_Project**: A crowdfunding campaign created by UMKM_Owner for business development (formerly FarmProject)
- **Business_Campaign**: The detailed crowdfunding campaign with funding goals, milestones, and investment terms (formerly Campaign with farming context)
- **Investor**: An individual or entity that provides funding to Business_Projects
- **Consumer**: An individual who purchases products or services from UMKM through the marketplace
- **Admin**: Platform administrator with validation and oversight capabilities
- **KYC_Documents**: Know Your Customer verification documents including NIB, SIUP, TDP, NPWP, KTP
- **Business_Milestone**: Progress tracking points for business projects (formerly harvest/farming milestones)
- **Migration_Script**: Automated script that transforms existing database records from FreshChain schema to BizFun schema
- **API_Endpoint**: RESTful API route for client-server communication
- **Database_Collection**: MongoDB collection storing structured data
- **User_Role**: The role assigned to a user (UMKM_Owner, Investor, Consumer, Admin)

## Requirements

### Requirement 1: Database Schema Transformation

**User Story:** As a system administrator, I want to migrate all existing database schemas from farmer-focused models to UMKM-focused models, so that the platform accurately represents the new business domain.

#### Acceptance Criteria

1. THE Migration_Script SHALL transform the User collection "petaniProfile" field to "umkmProfile" field
2. THE Migration_Script SHALL rename all "Petani" role values to "UMKM_Owner" role values
3. THE Migration_Script SHALL transform Farmer collection data into Business_Entity collection data
4. THE Migration_Script SHALL transform FarmProject collection to BusinessProject collection
5. THE Migration_Script SHALL transform Campaign collection agricultural fields to business-oriented fields
6. WHEN transforming petaniProfile to umkmProfile, THE Migration_Script SHALL map:
   - nik → nik (preserved)
   - groupName → businessName
   - location → businessAddress
   - commodity → businessCategory
   - area → employeeCount (set to 0 as placeholder)
   - kycKTPUrl → kycKTPUrl (preserved)
   - kycLandUrl → kycBusinessLicenseUrl
7. WHEN transforming Campaign activities, THE Migration_Script SHALL map milestone values:
   - "Persiapan" → "Planning"
   - "Penanaman" → "Launch"
   - "Pemeliharaan" → "Operation"
   - "Panen" → "Completion"
8. THE Migration_Script SHALL preserve all Investment and Transaction references using ObjectId mappings
9. WHEN a field has no direct equivalent, THE Migration_Script SHALL create placeholder values or null values with documentation
10. THE Migration_Script SHALL generate a migration log containing all transformations performed
11. FOR ALL migrated records, re-reading the record from database SHALL return the transformed schema structure (idempotence property)

### Requirement 2: UMKM Profile Schema

**User Story:** As a UMKM Owner, I want to register my business with comprehensive business information, so that I can access crowdfunding and marketplace features.

#### Acceptance Criteria

1. THE Business_Entity SHALL contain fields: businessName, businessType, industryCategory, businessAddress, employeeCount, yearEstablished, businessDescription
2. THE Business_Entity SHALL contain KYC fields: nik, nib, siup, tdp, npwpBusiness, kycKTPUrl, kycBusinessLicenseUrl, kycNPWPUrl
3. WHEN businessType is provided, THE BizFun_Platform SHALL validate it against enum: ["Mikro", "Kecil", "Menengah"]
4. WHEN industryCategory is provided, THE BizFun_Platform SHALL validate it against enum: ["Kuliner", "Fashion", "Teknologi", "Jasa", "Manufaktur", "Retail", "Pertanian", "Lainnya"]
5. THE BizFun_Platform SHALL require businessName, businessAddress, and industryCategory as mandatory fields
6. WHEN NIB is provided, THE BizFun_Platform SHALL validate it follows 13-digit format
7. WHEN NPWP is provided, THE BizFun_Platform SHALL validate it follows 15-digit format
8. FOR ALL valid Business_Entity records, retrieving by businessName SHALL return exactly one unique record (uniqueness property)

### Requirement 3: User Role Migration

**User Story:** As a system administrator, I want to update all user roles from farmer terminology to UMKM terminology, so that the system reflects the new business model.

#### Acceptance Criteria

1. THE Migration_Script SHALL update User.role enum from ["Petani", "Konsumen", "Investor", "Admin"] to ["UMKM_Owner", "Consumer", "Investor", "Admin"]
2. WHEN a User has role "Petani", THE Migration_Script SHALL update it to "UMKM_Owner"
3. WHEN a User has role "Konsumen", THE Migration_Script SHALL update it to "Consumer"
4. THE Migration_Script SHALL preserve "Investor" and "Admin" roles without modification
5. THE BizFun_Platform SHALL reject any User creation or update with role "Petani" or "Konsumen"
6. FOR ALL migrated users, counting users with old roles SHALL return zero (completeness property)
7. FOR ALL migrated users, the sum of all role counts before and after migration SHALL remain equal (preservation property)

### Requirement 4: Business Project Schema

**User Story:** As a UMKM Owner, I want to create business development projects with funding goals and milestones, so that I can raise capital for business growth.

#### Acceptance Criteria

1. THE BusinessProject SHALL contain fields: ownerId, projectId, title, status, fundingGoal, currentFunding, progress, completionDate, businessPlanUrl
2. THE BusinessProject SHALL replace "farmerId" reference with "ownerId" reference to User with role "UMKM_Owner"
3. THE BusinessProject SHALL replace "harvestDate" with "completionDate"
4. THE BusinessProject SHALL replace "traceabilityId" with "trackingId"
5. WHEN status is provided, THE BizFun_Platform SHALL validate it against enum: ["Draft", "Funding", "In_Progress", "Completed", "Cancelled"]
6. THE BusinessProject SHALL generate projectId in format "BIZ-{sequential_number}" (e.g., "BIZ-001", "BIZ-002")
7. WHEN currentFunding reaches or exceeds fundingGoal, THE BizFun_Platform SHALL automatically update status to "In_Progress"
8. FOR ALL BusinessProjects, progress SHALL equal (currentFunding / fundingGoal) * 100 (invariant property)

### Requirement 5: Business Campaign Schema

**User Story:** As a UMKM Owner, I want to create detailed crowdfunding campaigns with business milestones and investment terms, so that investors can understand my business plan.

#### Acceptance Criteria

1. THE Business_Campaign SHALL replace "commodity" field with "businessCategory" field
2. THE Business_Campaign SHALL replace "landArea" field with "projectScale" field (string description)
3. THE Business_Campaign SHALL replace "targetHarvest" field with "expectedOutcome" field
4. THE Business_Campaign SHALL replace "farmerId" reference with "ownerId" reference
5. THE Business_Campaign.activities SHALL use milestone enum: ["Planning", "Launch", "Operation", "Completion"]
6. THE Business_Campaign.activities.items SHALL use costType enum: ["Material", "Service", "Operational", "Logistics", "Marketing", "Technology"]
7. WHEN returnSimulation is provided, THE BizFun_Platform SHALL validate it contains: revenueProjection, profitMargin, riskFactors
8. THE Business_Campaign SHALL preserve investmentTerms structure with fields: minInvestment, profitSharing, fundingDeadline, returnIfFailed
9. FOR ALL Business_Campaigns, the sum of all activities.items.total SHALL equal targetAmount (consistency property)
10. FOR ALL Business_Campaigns with status "Funding", currentAmount SHALL be less than or equal to targetAmount (funding invariant)

### Requirement 6: API Route Migration

**User Story:** As a developer, I want all API endpoints to reflect UMKM terminology, so that the API is semantically consistent with the business domain.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL rename route "/api/auth/register/petani" to "/api/auth/register/umkm"
2. THE BizFun_Platform SHALL rename route "/api/farmers" to "/api/businesses"
3. THE BizFun_Platform SHALL create alias routes for backward compatibility: "/api/auth/register/petani" → 307 redirect to "/api/auth/register/umkm"
4. THE BizFun_Platform SHALL create alias routes for backward compatibility: "/api/farmers" → 307 redirect to "/api/businesses"
5. WHEN a deprecated route is called, THE BizFun_Platform SHALL log a deprecation warning
6. WHEN a deprecated route is called, THE BizFun_Platform SHALL include "X-Deprecated-Route" header with value "true" in response
7. THE BizFun_Platform SHALL update all internal API calls to use new route names
8. FOR ALL API routes, calling the new route SHALL return the same response structure as calling the old route (equivalence property)

### Requirement 7: Frontend Route Migration

**User Story:** As a developer, I want to migrate all frontend routes from farmer paths to UMKM paths, so that URLs reflect the new platform identity.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL rename directory "/app/(dashboard)/petani" to "/app/(dashboard)/umkm"
2. THE BizFun_Platform SHALL update all route imports and navigation links to use "/umkm" paths
3. THE BizFun_Platform SHALL implement Next.js redirects from "/petani/*" to "/umkm/*" in next.config.js
4. THE BizFun_Platform SHALL update all middleware route protection logic to use "umkm" path segments
5. WHEN a user navigates to "/petani/dashboard", THE BizFun_Platform SHALL redirect to "/umkm/dashboard" with status 308
6. THE BizFun_Platform SHALL preserve all query parameters and hash fragments during redirects
7. FOR ALL frontend routes, the redirect chain length SHALL NOT exceed 1 (performance property)

### Requirement 8: Component and File Naming Migration

**User Story:** As a developer, I want to rename all components and files containing farmer terminology, so that the codebase is semantically accurate.

#### Acceptance Criteria

1. THE Migration_Script SHALL identify all files containing "farmer", "petani", "farm" in their names or paths
2. THE Migration_Script SHALL rename files following mapping: "farmer" → "business", "petani" → "umkm", "farm" → "business"
3. THE Migration_Script SHALL update all import statements referencing renamed files
4. THE Migration_Script SHALL update all component names and exported identifiers
5. THE Migration_Script SHALL preserve file extensions and directory structure
6. WHEN a file is renamed, THE Migration_Script SHALL update all references in other files
7. THE Migration_Script SHALL generate a mapping file documenting all renames performed
8. FOR ALL renamed files, running TypeScript compiler SHALL produce zero errors related to missing imports (correctness property)

### Requirement 9: UI Text and Branding Migration

**User Story:** As a user, I want to see BizFun branding and UMKM-related terminology throughout the platform, so that the platform identity is clear and consistent.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL replace all instances of "FreshChain" with "BizFun" in UI text
2. THE BizFun_Platform SHALL replace all instances of "Petani" with "Pemilik UMKM" in Indonesian UI text
3. THE BizFun_Platform SHALL replace all instances of "Farmer" with "Business Owner" in English UI text
4. THE BizFun_Platform SHALL replace all instances of "Farm Project" with "Business Project" in UI text
5. THE BizFun_Platform SHALL replace all instances of "Harvest" with "Completion" or "Milestone" in UI text
6. THE BizFun_Platform SHALL update logo images and brand assets to use BizFun branding
7. THE BizFun_Platform SHALL update page titles and meta tags to reference BizFun
8. THE BizFun_Platform SHALL update all dashboard labels: "Total Funding Received" → "Total Funding Received", "Active Farm Projects" → "Active Business Projects"
9. WHEN user language is Indonesian, THE BizFun_Platform SHALL display "Pemilik UMKM" for business owner role
10. WHEN user language is English, THE BizFun_Platform SHALL display "Business Owner" for business owner role

### Requirement 10: KYC Validation for UMKM

**User Story:** As an Admin, I want to validate UMKM business documents during KYC process, so that only legitimate businesses can use the platform.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL require UMKM_Owners to upload: KTP, business license (SIUP/NIB), and NPWP documents
2. WHEN a UMKM_Owner submits KYC documents, THE BizFun_Platform SHALL validate file types are image (jpg, png, pdf)
3. WHEN a UMKM_Owner submits KYC documents, THE BizFun_Platform SHALL validate file sizes are under 5MB per file
4. THE Admin SHALL be able to review KYC documents and set status to "Verified", "Rejected", or "Pending"
5. WHEN Admin rejects KYC, THE BizFun_Platform SHALL require rejection reason to be provided
6. WHEN KYC status is "Verified", THE UMKM_Owner SHALL be able to create Business_Campaigns
7. WHEN KYC status is NOT "Verified", THE BizFun_Platform SHALL prevent Business_Campaign creation
8. THE BizFun_Platform SHALL display KYC status badge on UMKM_Owner profile page
9. FOR ALL UMKM_Owners with "Verified" status, kycKTPUrl and kycBusinessLicenseUrl fields SHALL NOT be null (completeness property)

### Requirement 11: Dashboard Statistics Migration

**User Story:** As a UMKM Owner, I want to see business-relevant statistics on my dashboard, so that I can track my funding and sales performance.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL rename Farmer.dashboardStats fields to Business_Entity.dashboardStats
2. THE Business_Entity.dashboardStats SHALL contain: totalFundingReceived, fundingGrowthPercent, activeProjects, salesRevenue
3. WHEN calculating totalFundingReceived, THE BizFun_Platform SHALL sum all Investment amounts where Business_Campaign.ownerId matches the UMKM_Owner
4. WHEN calculating activeProjects, THE BizFun_Platform SHALL count all BusinessProjects with status "Funding" or "In_Progress"
5. WHEN calculating salesRevenue, THE BizFun_Platform SHALL sum all marketplace orders for products owned by the UMKM_Owner
6. THE BizFun_Platform SHALL update dashboard statistics every time a new investment or sale occurs
7. THE BizFun_Platform SHALL cache dashboard statistics and refresh every 5 minutes
8. FOR ALL UMKM_Owners, totalFundingReceived SHALL equal the sum of all related Investment amounts (aggregation invariant)

### Requirement 12: Marketplace Context Migration

**User Story:** As a Consumer, I want to browse and purchase UMKM products and services, so that I can support small businesses.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL update marketplace product listings to show Business_Entity as seller
2. THE BizFun_Platform SHALL replace "commodity" filter with "businessCategory" filter
3. THE BizFun_Platform SHALL display UMKM business name and business type on product cards
4. THE BizFun_Platform SHALL update product detail pages to show UMKM_Owner profile information
5. WHEN browsing marketplace, THE Consumer SHALL be able to filter by: businessCategory, priceRange, location, businessType
6. THE BizFun_Platform SHALL preserve all existing marketplace functionality: cart, checkout, order tracking
7. THE BizFun_Platform SHALL update order confirmation emails to reference BizFun branding
8. FOR ALL marketplace products, the product.ownerId SHALL reference a User with role "UMKM_Owner" (referential integrity)

### Requirement 13: Investment Flow Preservation

**User Story:** As an Investor, I want the investment process to remain unchanged despite platform rebranding, so that I can continue funding projects smoothly.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL preserve Investment model schema without modifications
2. THE BizFun_Platform SHALL preserve investment creation flow: select campaign → enter amount → payment → confirmation
3. THE BizFun_Platform SHALL update investment confirmation messages to reference "Business Projects" instead of "Farm Projects"
4. THE BizFun_Platform SHALL preserve Midtrans payment integration for investment transactions
5. THE BizFun_Platform SHALL preserve investment portfolio display for Investors
6. WHEN an Investment is created, THE BizFun_Platform SHALL increment Business_Campaign.currentAmount by Investment.amount
7. WHEN an Investment is refunded, THE BizFun_Platform SHALL decrement Business_Campaign.currentAmount by Investment.amount
8. FOR ALL Investments, summing Investment amounts grouped by campaignId SHALL equal the corresponding Business_Campaign.currentAmount (consistency property)

### Requirement 14: Data Migration Rollback Capability

**User Story:** As a system administrator, I want the ability to rollback the migration if issues occur, so that we can recover from migration failures.

#### Acceptance Criteria

1. THE Migration_Script SHALL create a backup of all collections before migration
2. THE Migration_Script SHALL generate backup files with timestamp in format: "backup_YYYYMMDD_HHmmss_{collection_name}.json"
3. THE Migration_Script SHALL provide a rollback command that restores from backup files
4. WHEN rollback is executed, THE Migration_Script SHALL drop modified collections and restore from backup
5. THE Migration_Script SHALL validate backup integrity before beginning migration
6. THE Migration_Script SHALL log all migration operations to enable manual rollback if needed
7. IF migration fails at any step, THEN THE Migration_Script SHALL automatically trigger rollback
8. FOR ALL backup-restore cycles, comparing pre-migration and post-rollback database states SHALL show zero differences (round-trip property)

### Requirement 15: Search and Filter Migration

**User Story:** As a user, I want search and filter functionality to work with UMKM terminology, so that I can find businesses and projects effectively.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL update search indexes to include businessCategory, businessName, industryCategory fields
2. THE BizFun_Platform SHALL update campaign search to query Business_Campaign instead of Campaign with farm context
3. WHEN searching for projects, THE BizFun_Platform SHALL search across: title, description, businessCategory, expectedOutcome
4. THE BizFun_Platform SHALL provide filters for: businessCategory, projectScale, fundingProgress, businessType
5. THE BizFun_Platform SHALL remove agriculture-specific filters: commodity, landArea, harvestDate
6. THE BizFun_Platform SHALL preserve search performance with response time under 500ms
7. FOR ALL search queries, searching for term X SHALL return all records where X appears in indexed fields (completeness property)

### Requirement 16: Notification and Email Template Migration

**User Story:** As a user, I want to receive notifications and emails with updated BizFun branding and terminology, so that communication is consistent with platform identity.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL update all email templates to use BizFun branding and logo
2. THE BizFun_Platform SHALL replace "FreshChain" with "BizFun" in all email subjects and bodies
3. THE BizFun_Platform SHALL replace farmer terminology with UMKM terminology in notification messages
4. THE BizFun_Platform SHALL update notification templates for: investment confirmation, project milestones, KYC status changes
5. WHEN UMKM_Owner completes milestone, THE BizFun_Platform SHALL send notification: "Your {milestone} milestone has been completed"
6. WHEN Investor invests in project, THE BizFun_Platform SHALL send notification: "You have successfully invested in {Business_Campaign.title}"
7. THE BizFun_Platform SHALL update all in-app notification text to reference business terminology
8. FOR ALL email templates, the template SHALL contain "BizFun" and SHALL NOT contain "FreshChain" (completeness property)

### Requirement 17: Analytics and Reporting Migration

**User Story:** As an Admin, I want analytics dashboards to reflect UMKM metrics instead of agricultural metrics, so that I can monitor platform health effectively.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL update admin analytics to track: total UMKM businesses, total business projects, funding volume, marketplace transactions
2. THE BizFun_Platform SHALL replace "Total Farmers" metric with "Total UMKM Businesses"
3. THE BizFun_Platform SHALL replace "Farm Projects" metric with "Business Projects"
4. THE BizFun_Platform SHALL update charts and graphs to use business-oriented labels
5. THE BizFun_Platform SHALL preserve historical data in reports with accurate date ranges
6. THE BizFun_Platform SHALL provide export functionality for migrated data in CSV and JSON formats
7. WHEN generating reports, THE BizFun_Platform SHALL aggregate data from both pre-migration and post-migration records
8. FOR ALL time-series analytics, the total count before and after migration SHALL remain consistent (data preservation property)

### Requirement 18: Testing and Validation Requirements

**User Story:** As a quality assurance engineer, I want comprehensive tests to validate migration correctness, so that we can deploy with confidence.

#### Acceptance Criteria

1. THE Migration_Script SHALL include validation tests that verify schema transformations
2. THE Migration_Script SHALL include validation tests that verify all references are preserved
3. THE Migration_Script SHALL include validation tests that verify data integrity constraints
4. THE Migration_Script SHALL report validation failures with specific record identifiers
5. THE BizFun_Platform SHALL include integration tests for all renamed API routes
6. THE BizFun_Platform SHALL include E2E tests for critical user flows: registration, project creation, investment
7. WHEN running validation tests, THE Migration_Script SHALL verify referential integrity for all ObjectId references
8. WHEN running validation tests, THE Migration_Script SHALL verify all enum values are valid
9. FOR ALL collections, counting records before and after migration SHALL return equal values (preservation property)
10. FOR ALL API endpoints, response schemas before and after migration SHALL be equivalent (structural compatibility)

### Requirement 19: Documentation Updates

**User Story:** As a developer, I want updated documentation reflecting BizFun platform and UMKM domain, so that I can understand and maintain the system.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL update README.md to describe BizFun platform purpose and UMKM focus
2. THE BizFun_Platform SHALL update API documentation to reflect renamed endpoints and data models
3. THE BizFun_Platform SHALL provide migration guide documenting all breaking changes
4. THE BizFun_Platform SHALL provide data model diagram showing new Business_Entity and BusinessProject schemas
5. THE BizFun_Platform SHALL update code comments referencing farmer or agriculture terminology
6. THE BizFun_Platform SHALL provide deployment guide for migration execution
7. THE BizFun_Platform SHALL document all backward compatibility routes and deprecation timeline
8. FOR ALL code modules, JSDoc comments SHALL use UMKM terminology consistently (documentation correctness)

### Requirement 20: Environment Configuration Migration

**User Story:** As a DevOps engineer, I want to update environment variables and configuration to reflect BizFun branding, so that deployments use correct settings.

#### Acceptance Criteria

1. THE BizFun_Platform SHALL update environment variables: "NEXT_PUBLIC_APP_NAME" from "FreshChain" to "BizFun"
2. THE BizFun_Platform SHALL update environment variables: "NEXT_PUBLIC_APP_DESCRIPTION" to reference UMKM platform
3. THE BizFun_Platform SHALL preserve all third-party API keys and secrets during migration
4. THE BizFun_Platform SHALL update MongoDB database name from "freshchain" to "bizfun"
5. THE BizFun_Platform SHALL update MongoDB connection strings in all environment files
6. THE BizFun_Platform SHALL provide .env.example with updated variable names and descriptions
7. WHEN deploying to production, THE BizFun_Platform SHALL verify all environment variables are correctly configured
8. FOR ALL configuration files, validating against schema SHALL produce zero errors (configuration correctness)

