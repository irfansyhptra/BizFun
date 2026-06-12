import OwnerInvestmentManagement from "@/components/dashboard/OwnerInvestmentManagement";

export default function PetaniInvestmentsPage() {
  return (
    <OwnerInvestmentManagement
      roleBasePath="/petani"
      ownerLabel="pemilik project"
    />
  );
}
