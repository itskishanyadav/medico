import { AdminPharmacistsSection } from '../../components/admin/AdminProfileAndPeople';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminPharmacistsPage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Pharmacist Management"
        subtitle="Manage registered pharmacists, council registration details, public visibility, and private internal contact fields."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Pharmacists' },
        ]}
      />
      <AdminPharmacistsSection
        pharmacyId={activeAdminPharmacy.id}
        token={authToken}
        canManage={can('pharmacist:manage')}
      />
    </div>
  );
}
