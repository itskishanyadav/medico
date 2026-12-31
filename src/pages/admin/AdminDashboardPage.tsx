import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Boxes, CalendarClock, Plus, QrCode } from 'lucide-react';
import { AdminOverviewSection } from '../../components/admin/AdminOverviewSection';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import type { AdminOverviewData } from '../../types/models';

const TAB_ROUTES: Record<string, string> = {
  overview: '/admin/dashboard',
  profile: '/admin/pharmacy-profile',
  licenses: '/admin/licence-management',
  pharmacists: '/admin/pharmacists',
  medicines: '/admin/medicines',
  inventory: '/admin/inventory',
  batches: '/admin/batches',
  pricing: '/admin/pricing',
  weekly: '/admin/weekly-stock',
  compliance: '/admin/compliance',
  reports: '/admin/reports',
  qr: '/admin/qr-code',
  users: '/admin/audit-logs',
  settings: '/admin/settings',
};

export function AdminDashboardPage() {
  const { activeAdminPharmacy, authToken } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeAdminPharmacy?.id || !authToken) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiRequest<AdminOverviewData>(
      `/api/admin/overview?pharmacyId=${encodeURIComponent(activeAdminPharmacy.id)}`,
      {},
      authToken
    )
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(err instanceof Error ? err.message : 'Unable to load dashboard overview.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeAdminPharmacy?.id, authToken]);

  if (!activeAdminPharmacy || !authToken) return null;

  return (
    <div>
      <PageHeader
        title="Dashboard Overview"
        subtitle={`Live stock KPIs, expiry buckets, compliance progress, and recent activity for ${activeAdminPharmacy.name}.`}
        breadcrumbs={[{ label: 'Dashboard' }]}
        actions={
          <>
            <Link to="/admin/medicines/add" className="ui-btn-primary text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Medicine</span>
            </Link>
            <Link to="/admin/inventory" className="ui-btn-secondary text-xs">
              <Boxes className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span>Stock Movement</span>
            </Link>
            <Link to="/admin/weekly-stock" className="ui-btn-secondary text-xs">
              <CalendarClock className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span>Weekly Update</span>
            </Link>
            <Link to="/admin/qr-code" className="ui-btn-secondary text-xs">
              <QrCode className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span>QR Code</span>
            </Link>
          </>
        }
      />

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      <AdminOverviewSection
        data={data}
        loading={loading}
        pharmacyId={activeAdminPharmacy.id}
        token={authToken}
        onNavigate={(tab) => navigate(TAB_ROUTES[tab] || '/admin/dashboard')}
      />
    </div>
  );
}
