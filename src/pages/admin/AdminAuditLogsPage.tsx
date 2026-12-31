import { useEffect, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { useApp } from '../../context/AppContext';
import { apiRequest, formatDateTime } from '../../lib/api';
import type { AuditLog } from '../../types/models';

const PAGE_SIZE = 15;

export function AdminAuditLogsPage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [page, setPage] = useState(1);

  const canAudit = can('audit:view');

  useEffect(() => {
    if (!activeAdminPharmacy?.id || !authToken || !canAudit) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    apiRequest<{ logs: AuditLog[] }>(
      `/api/admin/pharmacy/${activeAdminPharmacy.id}/audit-logs`,
      {},
      authToken
    )
      .then((res) => {
        if (!cancelled) setLogs(res.logs);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load audit logs.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeAdminPharmacy?.id, authToken, canAudit]);

  if (!activeAdminPharmacy || !authToken) return null;

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action))).sort();

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      l.details.toLowerCase().includes(q) ||
      l.actor_name.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.entity_type.toLowerCase().includes(q);
    const matchAction = actionFilter === 'all' || l.action === actionFilter;
    return matchQ && matchAction;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        title="Activity & Audit Logs"
        subtitle={`Immutable trail of catalog, inventory, price, licence, user, and compliance changes for ${activeAdminPharmacy.name}.`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Audit Logs' },
        ]}
      />

      {!canAudit ? (
        <div className="ui-card p-10 text-center text-sm text-slate-600">
          Your role does not have permission to view audit logs.
        </div>
      ) : (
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
                placeholder="Search details, actor, or action..."
                className="ui-input py-2 pl-9 text-xs"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by action"
              className="ui-select py-2 text-xs sm:w-60"
            >
              <option value="all">All Action Types</option>
              {uniqueActions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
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
                  <th className="ui-th">Timestamp</th>
                  <th className="ui-th">Action</th>
                  <th className="ui-th">Actor</th>
                  <th className="ui-th">Entity</th>
                  <th className="ui-th">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={5} className="px-5 py-4">
                        <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center">
                      <Activity className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                      <p className="mt-2 font-display text-sm font-bold text-[#0F2744]">No audit entries found</p>
                      <p className="mt-1 text-xs text-slate-500">Try clearing your search or selecting another action filter.</p>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="ui-td font-data whitespace-nowrap text-slate-500">
                        {formatDateTime(l.created_at)}
                      </td>
                      <td className="ui-td whitespace-nowrap">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-data text-[11px] font-semibold text-[#0F2744]">
                          {l.action}
                        </span>
                      </td>
                      <td className="ui-td whitespace-nowrap">
                        <div className="font-semibold text-[#0F2744]">{l.actor_name}</div>
                        <div className="text-[11px] capitalize text-slate-500">
                          {l.actor_role.replace(/_/g, ' ')}
                        </div>
                      </td>
                      <td className="ui-td capitalize text-slate-600">{l.entity_type}</td>
                      <td className="ui-td text-slate-700">{l.details}</td>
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
            itemLabel="events"
          />
        </div>
      )}
    </div>
  );
}
