import { AdminLicensesSection } from '../../components/admin/AdminProfileAndPeople';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminLicencePage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Drug Licence Management"
        subtitle="Maintain self-declared drug licence records, validity dates, and control which approved copies appear publicly."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Licence Management' },
        ]}
      />
      <AdminLicensesSection
        pharmacyId={activeAdminPharmacy.id}
        token={authToken}
        canManage={can('license:manage')}
      />
    </div>
  );
}
