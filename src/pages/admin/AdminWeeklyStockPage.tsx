import { AdminWeeklyUpdateSection } from '../../components/admin/AdminComplianceAndOps';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminWeeklyStockPage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Weekly Stock Update Management"
        subtitle="Publish scheduled stock snapshots to update the public timestamp and maintain publication history."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Weekly Stock Update' },
        ]}
      />
      <AdminWeeklyUpdateSection
        pharmacyId={activeAdminPharmacy.id}
        token={authToken}
        canPublish={can('weekly:publish')}
      />
    </div>
  );
}
