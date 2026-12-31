import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PackageCheck, PackageX, Pill, RotateCcw, Search } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { useApp } from '../../context/AppContext';
import { t } from '../../i18n/translations';
import { apiRequest, formatDate, formatDateTime } from '../../lib/api';
import type { PublicMedicineRow } from '../../types/models';

const PAGE_SIZE = 10;

export function MedicinesPage() {
  const { activeSlug, publicDetail, lang } = useApp();
  const copy = t(lang);
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('all');
  const [manufacturer, setManufacturer] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<PublicMedicineRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const querySearch = searchParams.get('search') || '';
    setSearch(querySearch);
    setPage(1);
  }, [searchParams]);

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
      if (manufacturer !== 'all') params.set('manufacturer', manufacturer);
      if (availability !== 'all') params.set('availability', availability);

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
            setError(err instanceof Error ? err.message : 'Unable to load medicines.');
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
  }, [activeSlug, search, category, manufacturer, availability, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const showBatch = Boolean(publicDetail?.settings.show_batch_publicly);
  const showExpiry = Boolean(publicDetail?.settings.show_expiry_publicly);
  const hasFilters = Boolean(search.trim() || category !== 'all' || manufacturer !== 'all' || availability !== 'all');

  function resetFilters() {
    setSearch('');
    setCategory('all');
    setManufacturer('all');
    setAvailability('all');
    setPage(1);
    setSearchParams({});
  }

  return (
    <div>
      <PageHeader
        title="Medicine Stock Listing"
        subtitle={`Search published medicines, brand names, generics, and current stock status. Last published: ${formatDateTime(publicDetail?.pharmacy.last_stock_published_at)}.`}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Medicine Stock' },
        ]}
      />

      <div className="ui-card overflow-hidden">
        {/* Filter Bar */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={copy.searchPlaceholder}
              aria-label="Search medicines"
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
            className="ui-select py-2 text-xs"
          >
            <option value="all">{copy.allCategories}</option>
            {(publicDetail?.categories || []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={manufacturer}
            onChange={(e) => {
              setManufacturer(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by manufacturer"
            className="ui-select py-2 text-xs"
          >
            <option value="all">{copy.allManufacturers}</option>
            {(publicDetail?.manufacturers || []).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={availability}
            onChange={(e) => {
              setAvailability(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by availability"
            className="ui-select py-2 text-xs"
          >
            <option value="all">{copy.allStatuses}</option>
            <option value="available">{copy.available}</option>
            <option value="low_stock">{copy.lowStock}</option>
            <option value="out_of_stock">{copy.outOfStock}</option>
          </select>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-2 text-xs text-slate-600">
            <span>Showing filtered results ({total} match{total === 1 ? '' : 'es'})</span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#0D6E52] hover:underline"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Clear filters
            </button>
          </div>
        )}

        {error && (
          <div className="m-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                <th className="ui-th">Medicine / Brand</th>
                <th className="ui-th">Generic & Composition</th>
                <th className="ui-th">Manufacturer</th>
                <th className="ui-th">Form / Pack</th>
                {showBatch && <th className="ui-th">Batch</th>}
                {showExpiry && <th className="ui-th">Expiry</th>}
                <th className="ui-th text-right">Available Qty</th>
                <th className="ui-th">Status</th>
                <th className="ui-th text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={9} className="px-5 py-4">
                      <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center">
                    <Pill className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                    <p className="mt-2 font-display text-sm font-bold text-[#0F2744]">No medicines found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing your search or selecting a different category or stock filter.
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="ui-td">
                      <Link
                        to={`/medicines/${encodeURIComponent(m.id)}`}
                        className="font-semibold text-[#0F2744] hover:text-[#0D6E52] hover:underline"
                      >
                        {m.medicine_name}
                      </Link>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {m.brand_name}
                        {m.category_name ? ` · ${m.category_name}` : ''}
                      </div>
                    </td>
                    <td className="ui-td max-w-[230px]">
                      <div className="font-medium text-slate-800">{m.generic_name}</div>
                      <div className="truncate text-[11px] text-slate-500">{m.composition || '—'}</div>
                    </td>
                    <td className="ui-td text-slate-700">{m.manufacturer_name || '—'}</td>
                    <td className="ui-td whitespace-nowrap text-slate-700">
                      <div>{m.strength} {m.dosage_form}</div>
                      <div className="text-[11px] text-slate-500">{m.pack_size || '—'}</div>
                    </td>
                    {showBatch && <td className="ui-td font-data text-slate-600">{m.batch_number || '—'}</td>}
                    {showExpiry && <td className="ui-td font-data text-slate-600">{formatDate(m.expiry_date)}</td>}
                    <td className="ui-td text-right font-data font-semibold text-[#0F2744]">
                      {m.available_quantity}
                    </td>
                    <td className="ui-td whitespace-nowrap">
                      {m.stock_status === 'available' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                          <PackageCheck className="h-3 w-3" aria-hidden="true" />
                          {copy.available}
                        </span>
                      ) : m.stock_status === 'low_stock' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                          {copy.lowStock}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                          <PackageX className="h-3 w-3" aria-hidden="true" />
                          {copy.outOfStock}
                        </span>
                      )}
                    </td>
                    <td className="ui-td text-right whitespace-nowrap">
                      <Link
                        to={`/medicines/${encodeURIComponent(m.id)}`}
                        className="font-semibold text-[#0D6E52] hover:underline"
                      >
                        View
                      </Link>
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
          itemLabel="medicines"
        />
      </div>
    </div>
  );
}
