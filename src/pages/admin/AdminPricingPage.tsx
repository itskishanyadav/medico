import { AdminPricingSection } from '../../components/admin/AdminCatalogAndStock';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminPricingPage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Medicine Price Management"
        subtitle="Update MRP, selling price, discount calculation, and internal purchase costs with full price revision history."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Pricing' },
        ]}
      />
      <AdminPricingSection
        pharmacyId={activeAdminPharmacy.id}
        pharmacyType={activeAdminPharmacy.pharmacy_type}
        token={authToken}
        canManage={can('price:manage')}
      />
    </div>
  );
}
