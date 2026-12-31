import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  PackageCheck,
  PackageX,
  Pill,
  RotateCcw,
  Search,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { useApp } from '../../context/AppContext';
import { t } from '../../i18n/translations';
import { apiRequest, formatCurrency, formatDate, formatDateTime } from '../../lib/api';
import { getMedicineProductImage } from '../../lib/productImages';
import type { PublicMedicineRow } from '../../types/models';

const PAGE_SIZE = 12;

export function MedicineProductsPage() {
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
            setError(err instanceof Error ? err.message : 'Unable to load medicine products.');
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
  const hasFilters = Boolean(
    search.trim() || category !== 'all' || manufacturer !== 'all' || availability !== 'all'
  );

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
        title="Medicine Products"
        subtitle={`Browse all published medicine products with current availability, transparent pricing, and product update dates. Last published: ${formatDateTime(publicDetail?.pharmacy.last_stock_published_at)}.`}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Medicine Products' },
        ]}
      />

      {/* Filter Bar */}
      <div className="ui-card mb-6 overflow-hidden">
        <div className="grid grid-cols-1 gap-3 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={copy.searchPlaceholder}
              aria-label="Search medicine products"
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
              <option key={c} value={c}>
                {c}
              </option>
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
              <option key={m} value={m}>
                {m}
              </option>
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-5 py-2.5 text-xs text-slate-600">
          <span className="font-data">
            {total} product{total === 1 ? '' : 's'} {hasFilters ? 'matching filters' : 'published'}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#0D6E52] hover:underline"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* Product Card Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="ui-card p-14 text-center">
          <Pill className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 font-display text-base font-bold text-[#0F2744]">
            No medicine products found
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search or selecting a different category, manufacturer, or availability status.
          </p>
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="ui-btn-secondary mt-4 text-xs">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((m) => {
            const hasDiscount =
              m.mrp !== null &&
              m.selling_price !== null &&
              m.selling_price < m.mrp &&
              m.discount_percent !== null &&
              m.discount_percent > 0;
            const productImg = getMedicineProductImage(m);

            return (
              <article
                key={m.id}
                className="ui-card group flex flex-col justify-between overflow-hidden transition-all hover:border-[#0D6E52]/40 hover:shadow-md"
              >
                <div>
                  {/* Product Image */}
                  <Link
                    to={`/medicines/${encodeURIComponent(m.id)}`}
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-slate-100"
                  >
                    <img
                      src={productImg}
                      alt={m.medicine_name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute top-2.5 right-2.5">
                      {m.stock_status === 'available' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#15803D] shadow-xs">
                          <PackageCheck className="h-3 w-3" aria-hidden="true" />
                          {copy.available}
                        </span>
                      ) : m.stock_status === 'low_stock' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#B45309] shadow-xs">
                          {copy.lowStock}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C] shadow-xs">
                          <PackageX className="h-3 w-3" aria-hidden="true" />
                          {copy.outOfStock}
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="p-4">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-[#0D6E52]">
                      {m.category_name ||
                        (m.item_kind === 'medical_device' ? 'Medical Device' : 'Medicine')}
                    </p>
                    <Link
                      to={`/medicines/${encodeURIComponent(m.id)}`}
                      className="mt-1 line-clamp-1 font-display text-sm font-bold text-[#0F2744] group-hover:text-[#0D6E52]"
                    >
                      {m.medicine_name}
                    </Link>
                    <p className="truncate text-xs text-slate-600">
                      {m.brand_name || m.generic_name}
                    </p>

                    <div className="mt-2.5 space-y-0.5 text-[11px] text-slate-600">
                      <p className="truncate">
                        <span className="font-medium text-slate-500">Generic:</span>{' '}
                        {m.generic_name || '—'}
                      </p>
                      <p className="truncate">
                        <span className="font-medium text-slate-500">Pack:</span>{' '}
                        {[m.strength, m.dosage_form, m.pack_size].filter(Boolean).join(' · ') || '—'}
                      </p>
                      {m.manufacturer_name && (
                        <p className="truncate text-slate-500">{m.manufacturer_name}</p>
                      )}
                      {showBatch && m.batch_number && (
                        <p className="truncate font-data text-slate-500">
                          Batch: {m.batch_number}
                        </p>
                      )}
                      {showExpiry && m.expiry_date && (
                        <p className="truncate font-data text-slate-500">
                          Expiry: {formatDate(m.expiry_date)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 px-4 pt-3 pb-4">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="font-data text-base font-bold text-[#0D6E52]">
                        {formatCurrency(m.selling_price ?? m.mrp)}
                      </p>
                      {hasDiscount ? (
                        <p className="font-data text-[11px] text-slate-500">
                          <span className="line-through">{formatCurrency(m.mrp)}</span>
                          <span className="ml-1.5 font-semibold text-[#15803D]">
                            {m.discount_percent!.toFixed(0)}% off
                          </span>
                        </p>
                      ) : (
                        <p className="font-data text-[11px] text-slate-500">
                          MRP {formatCurrency(m.mrp)}
                        </p>
                      )}
                    </div>
                    <p className="font-data text-[11px] font-medium text-slate-600">
                      Qty:{' '}
                      <span className="font-semibold text-[#0F2744]">{m.available_quantity}</span>
                    </p>
                  </div>

                  {/* Product Update Date */}
                  <p className="mt-2.5 flex items-center gap-1.5 font-data text-[11px] text-slate-500">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#0D6E52]" aria-hidden="true" />
                    <span>Updated: {formatDate(m.last_updated_at)}</span>
                  </p>

                  <Link
                    to={`/medicines/${encodeURIComponent(m.id)}`}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2744] transition-colors hover:border-[#0D6E52]/40 hover:bg-[#EBF5F2] hover:text-[#0D6E52]"
                  >
                    <span>View Details</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {total > PAGE_SIZE && (
        <div className="ui-card mt-6 overflow-hidden">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="products"
          />
        </div>
      )}
    </div>
  );
}
