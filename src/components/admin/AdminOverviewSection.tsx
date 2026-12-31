import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  ClipboardCheck,
  Clock,
  PackageCheck,
  Pill,
  Timer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, formatDateTime } from '../../lib/api';
import type { AdminOverviewData, NotificationRecord } from '../../types/models';

interface AdminOverviewSectionProps {
  data: AdminOverviewData | null;
  loading: boolean;
  pharmacyId: string;
  token: string;
  onNavigate: (tab: string) => void;
}

const tooltipStyle = {
  borderRadius: '10px',
  border: '1px solid #E2E8F0',
  boxShadow: '0 4px 12px rgba(15, 39, 68, 0.08)',
  fontSize: '12px',
};

export function AdminOverviewSection({ data, loading, pharmacyId, token, onNavigate }: AdminOverviewSectionProps) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [notifError, setNotifError] = useState('');

  useEffect(() => {
    if (!pharmacyId || !token) return;
    setNotifError('');
    apiRequest<{ notifications: NotificationRecord[] }>(`/api/admin/pharmacy/${pharmacyId}/notifications`, {}, token)
      .then((res) => setNotifications(res.notifications))
      .catch((err) => setNotifError(err instanceof Error ? err.message : 'Unable to load notifications.'));
  }, [pharmacyId, token]);

  async function markRead(id: string) {
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/notifications/${id}/read`, { method: 'PUT' }, token);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to mark alert as read.');
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  const k = data.kpis;
  const pctComplete =
    data.compliance_summary.total > 0
      ? Math.round((data.compliance_summary.complete / data.compliance_summary.total) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Primary KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ui-card flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Total Medicines</p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2744]">
              <Pill className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-data text-2xl font-semibold text-[#0F2744] sm:text-3xl">
              {k.total_medicines}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Published publicly: <span className="font-data font-medium text-slate-700">{k.total_published_medicines}</span>
            </p>
          </div>
        </div>

        <div className="ui-card flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Available Stock</p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#15803D]">
              <PackageCheck className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-data text-2xl font-semibold text-[#15803D] sm:text-3xl">
              {k.available_medicines}
            </p>
            <p className="mt-1 text-xs text-slate-500">Above reorder threshold</p>
          </div>
        </div>

        <div className="ui-card flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Low / Out of Stock</p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#B45309]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-data text-2xl font-semibold sm:text-3xl">
              <span className="text-[#B45309]">{k.low_stock_medicines}</span>
              <span className="mx-1.5 font-normal text-slate-300">/</span>
              <span className="text-[#B91C1C]">{k.out_of_stock_medicines}</span>
            </p>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="mt-1 text-xs font-semibold text-[#0D6E52] hover:underline"
            >
              Manage batch stock
            </button>
          </div>
        </div>

        <div className="ui-card flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Expiring Batches (≤60d)</p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
              <Timer className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-data text-2xl font-semibold text-[#B91C1C] sm:text-3xl">
              {k.expiring_soon_batches}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="mt-1 text-xs font-semibold text-[#0D6E52] hover:underline"
            >
              Open expiry report
            </button>
          </div>
        </div>
      </div>

      {/* Publication & Checklist Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="ui-card p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
            <span>Last Stock Publication</span>
          </div>
          <p className="mt-2 font-data text-sm font-semibold text-[#0F2744]">
            {formatDateTime(k.last_stock_update)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('weekly')}
            className="mt-2.5 text-xs font-semibold text-[#0D6E52] hover:underline"
          >
            Publish weekly update
          </button>
        </div>

        <div className="ui-card p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CalendarClock className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
            <span>Next Scheduled Update</span>
          </div>
          <p className="mt-2 font-data text-sm font-semibold text-[#0F2744]">
            {formatDateTime(k.next_scheduled_update)}
          </p>
          <p className="mt-2.5 text-xs text-slate-500">
            Publication alone does not certify legal compliance.
          </p>
        </div>

        <div className="ui-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-2">
              <ClipboardCheck className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span>Checklist Progress</span>
            </span>
            <span className="font-data font-semibold text-[#0F2744]">{pctComplete}%</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#0D6E52] transition-all duration-300"
              style={{ width: `${pctComplete}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="font-data">
              {data.compliance_summary.complete} Complete · {data.compliance_summary.needs_review} Review · {data.compliance_summary.pending} Pending
            </span>
            <button
              type="button"
              onClick={() => onNavigate('compliance')}
              className="font-semibold text-[#0D6E52] hover:underline"
            >
              Review
            </button>
          </div>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="ui-card p-6 lg:col-span-4">
          <h3 className="font-display text-base font-bold text-[#0F2744]">Stock Status Distribution</h3>
          <p className="mt-0.5 text-xs text-slate-500">Live counts across active medicine records</p>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.stock_distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {data.stock_distribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ui-card p-6 lg:col-span-8">
          <h3 className="font-display text-base font-bold text-[#0F2744]">Inventory by Category</h3>
          <p className="mt-0.5 text-xs text-slate-500">Available, low stock, and out-of-stock comparison</p>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.category_breakdown}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="available" name="Available" stackId="a" fill="#0D6E52" radius={[0, 0, 0, 0]} />
                <Bar dataKey="low_stock" name="Low Stock" stackId="a" fill="#D97706" />
                <Bar dataKey="out_of_stock" name="Out of Stock" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Expiry Buckets & Activity Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="ui-card p-6 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-[#0F2744]">Batch Expiry Window</h3>
          <p className="mt-0.5 text-xs text-slate-500">Active batches grouped by remaining shelf life</p>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.expiry_buckets}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="batches" name="Batches" fill="#0F2744" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ui-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F2744]">Recent Activity Log</h3>
              <p className="text-xs text-slate-500">Latest audited changes across this tenant</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-xs font-semibold text-[#0D6E52] hover:underline"
            >
              Full Audit Log
            </button>
          </div>
          <div className="mt-2 divide-y divide-slate-100">
            {data.recent_activity.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No recent activity recorded.</p>
            ) : (
              data.recent_activity.slice(0, 6).map((item) => (
                <div key={item.id} className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-start sm:gap-4">
                  <div className="min-w-0">
                    <div className="font-medium text-[#0F2744]">{item.details}</div>
                    <div className="mt-0.5 text-slate-500">
                      {item.actor_name}
                      <span aria-hidden="true"> · </span>
                      <span className="font-data text-[11px]">{item.action}</span>
                    </div>
                  </div>
                  <span className="shrink-0 font-data text-[11px] text-slate-400">
                    {formatDateTime(item.created_at)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Notifications Panel */}
      <div className="ui-card p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#0F2744]">Operational Alerts & Reminders</h3>
          </div>
          <span className="font-data text-xs font-medium text-slate-500">
            {notifications.filter((n) => !n.is_read).length} unread
          </span>
        </div>
        {notifError && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            {notifError}
          </div>
        )}
        <div className="mt-2 divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No alerts or reminders for this pharmacy.</p>
          ) : (
            notifications.slice(0, 8).map((n) => (
              <div key={n.id} className={`flex flex-col justify-between gap-2 py-3 text-xs sm:flex-row sm:items-center ${n.is_read ? 'opacity-60' : ''}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#0F2744]">{n.title}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      n.severity === 'urgent'
                        ? 'bg-red-50 text-[#B91C1C]'
                        : n.severity === 'warning'
                        ? 'bg-amber-50 text-[#B45309]'
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {n.severity}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-600">{n.message}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-data text-[11px] text-slate-400">{formatDateTime(n.created_at)}</span>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D6E52] hover:bg-slate-50"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" /> Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
