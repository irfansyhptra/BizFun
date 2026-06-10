/**
 * Utility functions for handling terminology changes across the platform.
 * Provides mappings from legacy terminology (Agriculture/Farmers) 
 * to new terminology (Business/UMKM).
 */

export const TERMINOLOGY_MAP: Record<string, string> = {
  // Roles
  Petani: "UMKM_Owner",
  petani: "umkm",
  Konsumen: "Consumer",
  konsumen: "consumer",
  
  // Entities
  Farm: "Business",
  farm: "business",
  Farmer: "UMKM Owner",
  farmer: "umkm_owner",
  Commodity: "Kategori Bisnis",
  commodity: "business_category",
  
  // Project
  "Land Area": "Skala Proyek",
  landArea: "projectScale",
  "Target Harvest": "Expected Outcome",
  targetHarvest: "expectedOutcome",
  "Est. Harvest": "Est. Completion",
  harvestDate: "completionDate",
  
  // Traceability
  Traceability: "Tracking",
  traceability: "tracking",
  "Traceability Batch": "Tracking ID",
  traceabilityId: "trackingId",
  
  // General text
  "BizFun": "BizFun",
  "Agriculture": "UMKM",
  "Agritek": "UMKM",
};

/**
 * Returns the business equivalent for a given legacy term
 */
export function getBusinessTerm(legacyTerm: string): string {
  return TERMINOLOGY_MAP[legacyTerm] || legacyTerm;
}

/**
 * Replace all occurrences of legacy terms in a string
 */
export function translateToBusinessTerminology(text: string): string {
  if (!text) return text;
  
  let result = text;
  Object.entries(TERMINOLOGY_MAP).forEach(([legacy, business]) => {
    // Only match whole words to avoid partial replacements
    const regex = new RegExp(`\\b${legacy}\\b`, 'g');
    result = result.replace(regex, business);
  });
  
  return result;
}

/**
 * Maps milestone states to their business equivalents
 */
export function mapMilestoneLabel(milestone: string): string {
  const MILESTONE_LABELS: Record<string, string> = {
    "Persiapan Lahan": "Perencanaan",
    "Penanaman": "Pelaksanaan",
    "Pemeliharaan": "Pengembangan",
    "Panen": "Penyelesaian",
  };
  return MILESTONE_LABELS[milestone] || milestone;
}

/**
 * Formats ID based on prefix
 */
export function formatProjectId(id: string): string {
  if (id.startsWith('PRJ-')) {
    return id.replace('PRJ-', 'BIZ-');
  }
  return id;
}
