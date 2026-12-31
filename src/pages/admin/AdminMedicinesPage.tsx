import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AdminMedicinesSection } from '../../components/admin/AdminCatalogAndStock';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';

export function AdminMedicinesPage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  if (!activeAdminPharmacy || !authToken) return null;
  const canManage = can('medicine:manage');

  return (
    <div>
      <PageHeader
        title="Medicine Master Management"
        subtitle="Search, edit, bulk import CSV/Excel, publish/unpublish, or export your pharmacy medicine catalog."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Medicines' },
        ]}
        actions={
          canManage ? (
            <Link to="/admin/medicines/add" className="ui-btn-primary text-xs">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add New Medicine</span>
            </Link>
          ) : undefined
        }
      />
      <AdminMedicinesSection
        pharmacyId={activeAdminPharmacy.id}
        pharmacyType={activeAdminPharmacy.pharmacy_type}
        token={authToken}
        canManage={canManage}
      />
    </div>
  );
}
