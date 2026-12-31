import { AdminReportsSection } from '../../components/admin/AdminComplianceAndOps';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminReportsPage() {
  const { activeAdminPharmacy, authToken } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Export stock summaries, low-stock lists, expiry reports, price lists, and publication logs to Excel or PDF."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Reports' },
        ]}
      />
      <AdminReportsSection pharmacy={activeAdminPharmacy} token={authToken} />
    </div>
  );
}
