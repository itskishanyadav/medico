import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IndianRupee, Printer, Search } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { useApp } from '../../context/AppContext';
import { t } from '../../i18n/translations';
import { apiRequest, formatCurrency, formatDate } from '../../lib/api';
import type { PublicMedicineRow } from '../../types/models';

const PAGE_SIZE = 15;

export function PriceListPage() {
  const { activeSlug, publicDetail, lang } = useApp();
  const copy = t(lang);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<PublicMedicineRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setPage(1);
  }, [activeSlug]);

  useEffect(() => {
    if (!activeSlug) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'all') params.set('category', category);

      apiRequest<{ items: PublicMedicineRow[]; total: number }>(
        `/api/public/pharmacies/${encodeURIComponent(activeSlug)}/medicines?${params.toString()}`
      )
        .then((res) => {
          if (!cancelled) {
            setRows(res.items);
            setTotal(res.total);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setRows([]);
            setTotal(0);
            setError(err instanceof Error ? err.message : 'Unable to load price list.');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeSlug, search, category, page]);

  const isHospital = publicDetail?.pharmacy.pharmacy_type === 'hospital';
  const showPtr = Boolean(isHospital && publicDetail?.settings.show_purchase_price_publicly);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Medicine Price Information"
        subtitle={isHospital ? copy.hospitalPriceNote : copy.retailPriceNote}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Price List' },
        ]}
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="ui-btn-secondary text-xs print:hidden"
          >
            <Printer className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
            <span>Print Price List</span>
          </button>
        }
      />

      <div className="ui-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row print:hidden">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search medicine, brand, generic, or manufacturer..."
              className="ui-input py-2 pl-9 text-xs"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="ui-select py-2 text-xs sm:w-56"
          >
            <option value="all">{copy.allCategories}</option>
            {(publicDetail?.categories || []).map((c) => (
              <option key={c} value={c}>{c}</option>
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
                <th className="ui-th">Medicine / Generic</th>
                <th className="ui-th">Manufacturer</th>
                <th className="ui-th">Pack</th>
                <th className="ui-th text-right">MRP</th>
                <th className="ui-th text-right">Selling Price</th>
                <th className="ui-th text-right">Discount</th>
                {isHospital && <th className="ui-th text-right">Patient Price</th>}
                {showPtr && <th className="ui-th text-right">PTR / Cost</th>}
                <th className="ui-th text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={9} className="px-5 py-4">
                      <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center">
                    <IndianRupee className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                    <p className="mt-2 font-display text-sm font-bold text-[#0F2744]">No price records found</p>
                    <p className="mt-1 text-xs text-slate-500">Adjust your search or category filter to view pricing.</p>
                  </td>
                </tr>
              ) : (
                rows.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="ui-td">
                      <Link
                        to={`/medicines/${encodeURIComponent(m.id)}`}
                        className="font-semibold text-[#0F2744] hover:text-[#0D6E52] hover:underline"
                      >
                        {m.medicine_name}
                      </Link>
                      <div className="text-[11px] text-slate-500">
                        {m.brand_name} · {m.generic_name}
                      </div>
                    </td>
                    <td className="ui-td text-slate-700">{m.manufacturer_name || '—'}</td>
                    <td className="ui-td whitespace-nowrap text-slate-600">{m.pack_size || '—'}</td>
                    <td className="ui-td text-right font-data text-slate-600">{formatCurrency(m.mrp)}</td>
                    <td className="ui-td text-right font-data font-bold text-[#0D6E52]">
                      {formatCurrency(m.selling_price)}
                    </td>
                    <td className="ui-td text-right font-data text-[#15803D]">
                      {m.discount_percent !== null && m.discount_percent !== undefined
                        ? `${m.discount_percent.toFixed(1)}%`
                        : '—'}
                    </td>
                    {isHospital && (
                      <td className="ui-td text-right font-data font-semibold text-[#0F2744]">
                        {formatCurrency(m.patient_selling_price ?? m.selling_price)}
                      </td>
                    )}
                    {showPtr && (
                      <td className="ui-td text-right font-data text-slate-600">
                        {formatCurrency(m.purchase_price)}
                      </td>
                    )}
                    <td className="ui-td text-right font-data whitespace-nowrap text-slate-500">
                      {formatDate(m.last_price_updated_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={total}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="price entries"
        />
      </div>
    </div>
  );
}
