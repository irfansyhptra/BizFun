import OwnerInvestmentManagement from "@/components/dashboard/OwnerInvestmentManagement";

export default function UmkmInvestmentsPage() {
  return (
    <OwnerInvestmentManagement
      roleBasePath="/umkm"
      ownerLabel="UMKM"
    />
  );
}
