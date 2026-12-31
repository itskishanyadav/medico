import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, Layers, Search, Timer } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { useApp } from '../../context/AppContext';
import { apiRequest, formatDate, formatDateTime } from '../../lib/api';
import type { MedicineBatch } from '../../types/models';

type BatchRow = MedicineBatch & { medicine_name?: string };
type ExpiryBucket = 'all' | 'expired' | '30' | '60' | 'healthy';

const PAGE_SIZE = 12;

export function AdminBatchesPage() {
  const { activeAdminPharmacy, authToken } = useApp();
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [bucket, setBucket] = useState<ExpiryBucket>('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!activeAdminPharmacy?.id || !authToken) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiRequest<{ batches: BatchRow[] }>(
      `/api/admin/pharmacy/${activeAdminPharmacy.id}/batches`,
      {},
      authToken
    )
      .then((res) => {
        if (!cancelled) setBatches(res.batches);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load batches.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeAdminPharmacy?.id, authToken]);

  if (!activeAdminPharmacy || !authToken) return null;

  const enriched = batches.map((b) => {
    const days = Math.ceil((new Date(b.expiry_date).getTime() - Date.now()) / 86400000);
    return { ...b, daysRemaining: days };
  });

  const expiredCount = enriched.filter((b) => b.daysRemaining <= 0).length;
  const due30Count = enriched.filter((b) => b.daysRemaining > 0 && b.daysRemaining <= 30).length;
  const due60Count = enriched.filter((b) => b.daysRemaining > 30 && b.daysRemaining <= 60).length;

  const filtered = enriched.filter((b) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      (b.medicine_name || '').toLowerCase().includes(q) ||
      b.batch_number.toLowerCase().includes(q);
    if (!matchQuery) return false;
    if (bucket === 'expired') return b.daysRemaining <= 0;
    if (bucket === '30') return b.daysRemaining > 0 && b.daysRemaining <= 30;
    if (bucket === '60') return b.daysRemaining > 30 && b.daysRemaining <= 60;
    if (bucket === 'healthy') return b.daysRemaining > 60;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        title="Batch & Expiry Management"
        subtitle="Monitor remaining shelf life across every medicine batch, filter near-expiry stock, and jump to stock adjustments."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Batch Management' },
        ]}
        actions={
          <Link to="/admin/inventory" className="ui-btn-primary text-xs">
            <Boxes className="h-4 w-4" aria-hidden="true" />
            <span>Record Stock Movement</span>
          </Link>
        }
      />

      {/* Expiry Summary KPIs */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ui-card p-5">
          <p className="text-xs font-medium text-slate-500">Total Active Batches</p>
          <p className="mt-2 font-data text-2xl font-bold text-[#0F2744] sm:text-3xl">{enriched.length}</p>
        </div>
        <div className="ui-card p-5">
          <p className="text-xs font-medium text-slate-500">Expired</p>
          <p className="mt-2 flex items-center gap-2 font-data text-2xl font-bold text-[#B91C1C] sm:text-3xl">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            {expiredCount}
          </p>
        </div>
        <div className="ui-card p-5">
          <p className="text-xs font-medium text-slate-500">Expiring ≤ 30 Days</p>
          <p className="mt-2 flex items-center gap-2 font-data text-2xl font-bold text-[#B45309] sm:text-3xl">
            <Timer className="h-5 w-5" aria-hidden="true" />
            {due30Count}
          </p>
        </div>
        <div className="ui-card p-5">
          <p className="text-xs font-medium text-slate-500">Expiring 31–60 Days</p>
          <p className="mt-2 font-data text-2xl font-bold text-[#0D6E52] sm:text-3xl">{due60Count}</p>
        </div>
      </div>

      <div className="ui-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search medicine name or batch number..."
              className="ui-input py-2 pl-9 text-xs"
            />
          </div>
          <select
            value={bucket}
            onChange={(e) => {
              setBucket(e.target.value as ExpiryBucket);
              setPage(1);
            }}
            aria-label="Filter by expiry window"
            className="ui-select py-2 text-xs sm:w-52"
          >
            <option value="all">All Expiry Windows</option>
            <option value="expired">Expired</option>
            <option value="30">Expiring ≤ 30 Days</option>
            <option value="60">Expiring 31–60 Days</option>
            <option value="healthy">More than 60 Days</option>
          </select>
        </div>

        {error && (
          <div className="m-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                <th className="ui-th">Medicine</th>
                <th className="ui-th">Batch Number</th>
                <th className="ui-th">Expiry Date</th>
                <th className="ui-th">Shelf-Life Status</th>
                <th className="ui-th text-right">Qty Available</th>
                <th className="ui-th text-right">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <Layers className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                    <p className="mt-2 font-display text-sm font-bold text-[#0F2744]">No matching batches</p>
                    <p className="mt-1 text-xs text-slate-500">Adjust your filter or record new stock in Inventory Management.</p>
                  </td>
                </tr>
              ) : (
                pageRows.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="ui-td font-semibold text-[#0F2744]">{b.medicine_name || '—'}</td>
                    <td className="ui-td font-data text-slate-700">{b.batch_number}</td>
                    <td className="ui-td font-data whitespace-nowrap text-slate-700">{formatDate(b.expiry_date)}</td>
                    <td className="ui-td whitespace-nowrap">
                      {b.daysRemaining <= 0 ? (
                        <span className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                          Expired ({Math.abs(b.daysRemaining)}d ago)
                        </span>
                      ) : b.daysRemaining <= 30 ? (
                        <span className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                          Critical · {b.daysRemaining}d left
                        </span>
                      ) : b.daysRemaining <= 60 ? (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                          Soon · {b.daysRemaining}d left
                        </span>
                      ) : (
                        <span className="rounded-md bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                          Healthy · {b.daysRemaining}d left
                        </span>
                      )}
                    </td>
                    <td className="ui-td text-right font-data font-bold text-[#0F2744]">{b.quantity_available}</td>
                    <td className="ui-td text-right font-data whitespace-nowrap text-slate-500">
                      {formatDateTime(b.updated_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="batches"
        />
      </div>
    </div>
  );
}
