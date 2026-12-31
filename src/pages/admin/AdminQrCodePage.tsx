import { AdminQrSection } from '../../components/admin/AdminComplianceAndOps';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminQrCodePage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="QR Code Generator"
        subtitle="Download printable counter posters, PNG files, or regenerate your pharmacy's public portal QR code."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'QR Code' },
        ]}
      />
      <AdminQrSection
        pharmacy={activeAdminPharmacy}
        token={authToken}
        canManage={can('settings:manage')}
      />
    </div>
  );
}
