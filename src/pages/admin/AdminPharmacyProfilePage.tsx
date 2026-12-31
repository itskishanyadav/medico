import { AdminProfileSection } from '../../components/admin/AdminProfileAndPeople';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminPharmacyProfilePage() {
  const { activeAdminPharmacy, authToken, can, updateAdminPharmacyInState } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Pharmacy Profile Management"
        subtitle="Update business identity, premises address, contact details, opening hours, logo, and facility photo."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Pharmacy Profile' },
        ]}
      />
      <AdminProfileSection
        pharmacy={activeAdminPharmacy}
        token={authToken}
        canWrite={can('pharmacy:write')}
        onSaved={updateAdminPharmacyInState}
      />
    </div>
  );
}
