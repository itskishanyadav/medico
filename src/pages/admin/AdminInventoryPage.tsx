import { Link } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { AdminInventorySection } from '../../components/admin/AdminCatalogAndStock';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminInventoryPage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Inventory Management"
        subtitle="Record batch-wise stock-in, stock-out, and exact stock adjustments with an immutable movement ledger."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Inventory' },
        ]}
        actions={
          <Link to="/admin/batches" className="ui-btn-secondary text-xs">
            <Layers className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
            <span>Batch & Expiry View</span>
          </Link>
        }
      />
      <AdminInventorySection
        pharmacyId={activeAdminPharmacy.id}
        token={authToken}
        canManage={can('inventory:manage')}
      />
    </div>
  );
}
