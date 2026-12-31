import { AdminComplianceSection } from '../../components/admin/AdminComplianceAndOps';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminCompliancePage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Compliance Checklist"
        subtitle="Track regulatory references (Drugs & Cosmetics Rules, 1945; Pharmacy Act, 1948; DPCO, 2013) separately from optional operator recommendations."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Compliance' },
        ]}
      />
      <AdminComplianceSection
        pharmacyId={activeAdminPharmacy.id}
        token={authToken}
        canManage={can('compliance:manage')}
      />
    </div>
  );
}
