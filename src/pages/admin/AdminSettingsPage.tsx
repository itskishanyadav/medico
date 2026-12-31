import { AdminSettingsSection } from '../../components/admin/AdminComplianceAndOps';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminSettingsPage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Website Settings"
        subtitle="Configure public disclosure toggles, SEO metadata, privacy policy, terms & conditions, and weekly reminder day."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Settings' },
        ]}
      />
      <AdminSettingsSection
        pharmacyId={activeAdminPharmacy.id}
        token={authToken}
        canManage={can('settings:manage')}
      />
    </div>
  );
}
