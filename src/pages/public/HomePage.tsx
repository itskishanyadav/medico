import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  FileBadge2,
  MapPin,
  PackageCheck,
  PackageX,
  Phone,
  Pill,
  Search,
  ShieldCheck,
} from 'lucide-react';
import defaultHeroImg from '../../assets/images/pharmacy_hero_1798652836392.jpg';
import { useApp } from '../../context/AppContext';
import { t } from '../../i18n/translations';
import { apiRequest, formatCurrency, formatDate, formatDateTime, isSafePublicUrl } from '../../lib/api';
import { getMedicineProductImage } from '../../lib/productImages';
import type { PublicMedicineRow } from '../../types/models';

export function HomePage() {
  const { publicDetail, loadingDetail, lang, pharmacies, activeSlug, setActiveSlug } = useApp();
  const copy = t(lang);
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [heroFailed, setHeroFailed] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [products, setProducts] = useState<PublicMedicineRow[]>([]);
  const [productsTotal, setProductsTotal] = useState(0);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState('');

  useEffect(() => {
    setSelectedCategory('all');
  }, [activeSlug]);

  useEffect(() => {
    if (!activeSlug) return;
    let cancelled = false;
    setLoadingProducts(true);
    setProductsError('');
    const params = new URLSearchParams({ page: '1', pageSize: '12' });
    if (selectedCategory !== 'all') {
      params.set('category', selectedCategory);
    }
    apiRequest<{ items: PublicMedicineRow[]; total: number }>(
      `/api/public/pharmacies/${encodeURIComponent(activeSlug)}/medicines?${params.toString()}`
    )
      .then((res) => {
        if (!cancelled) {
          setProducts(res.items);
          setProductsTotal(res.total);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setProducts([]);
          setProductsTotal(0);
          setProductsError(err instanceof Error ? err.message : 'Unable to load medicine products.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSlug, selectedCategory]);

  if (loadingDetail && !publicDetail) {
    return (
      <div className="space-y-6">
        <div className="h-[78vh] w-full animate-pulse bg-slate-200/70" />
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  if (!publicDetail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="ui-card p-10 text-center">
          <h1 className="font-display text-xl font-bold text-[#0F2744]">No pharmacy published yet</h1>
          <p className="mt-2 text-sm text-slate-600">
            Please select a pharmacy or sign in to the Admin Portal to configure your pharmacy profile.
          </p>
          <Link to="/admin/login" className="ui-btn-primary mt-5 text-xs">
            Open Admin Portal
          </Link>
        </div>
      </div>
    );
  }

  const { pharmacy, settings, licenses, stock_summary, categories } = publicDetail;
  const currentLicense = licenses[0];
  const heroSrc =
    pharmacy.hero_image_url && isSafePublicUrl(pharmacy.hero_image_url, 'image') && !heroFailed
      ? pharmacy.hero_image_url
      : defaultHeroImg;

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/medicine-products?search=${encodeURIComponent(q)}` : '/medicine-products');
  }

  return (
    <div>
      {/* Full-Screen Hero Banner */}
      <section className="relative flex min-h-[calc(100vh-140px)] w-full items-center overflow-hidden bg-[#0F2744]">
        <img
          src={heroSrc}
          alt={`${pharmacy.name} facility`}
          onError={() => setHeroFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0F2744]/92 via-[#0F2744]/76 to-[#0D6E52]/45"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pharmacy.pharmacy_type === 'hospital' ? copy.hospitalLabel : copy.retailLabel}</span>
            </div>

            <h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              {pharmacy.name}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-100/95 sm:text-lg">
              {settings.hero_subtitle ||
                'Public pharmacy information, registered pharmacist details, and regularly updated medicine availability.'}
            </p>

            {/* Medicine Availability Search Bar */}
            <form onSubmit={handleSearch} className="mt-8 flex max-w-xl flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  aria-label="Search medicine availability"
                  className="h-12 w-full rounded-xl border border-white/20 bg-white pr-4 pl-11 text-sm text-slate-900 shadow-lg placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0D6E52] px-6 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#0A5741]"
              >
                <span>Search Stock</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {/* Key Pharmacy Facts */}
            <div className="mt-8 grid grid-cols-1 gap-3 border-t border-white/20 pt-6 text-xs text-slate-100 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <FileBadge2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>
                  <strong className="text-white">Licence:</strong>{' '}
                  <span className="font-data">{currentLicense?.license_number || 'Pending publication'}</span>
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>{pharmacy.opening_hours}</span>
              </div>
              <div className="flex items-start gap-2 sm:col-span-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>
                  {pharmacy.address_line}, {pharmacy.city}, {pharmacy.district}, {pharmacy.state} – {pharmacy.pincode}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <a
                  href={`tel:${pharmacy.phone.replace(/[^+\d]/g, '')}`}
                  className="font-data font-semibold text-white hover:text-emerald-200 hover:underline"
                >
                  {pharmacy.phone}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        {/* Summary Strip */}
        <section aria-label="Stock summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="ui-card p-5">
            <p className="text-xs font-medium text-slate-500">Published Medicines</p>
            <p className="mt-2 font-data text-2xl font-bold text-[#0F2744] sm:text-3xl">
              {stock_summary.total_published}
            </p>
          </div>
          <div className="ui-card p-5">
            <p className="text-xs font-medium text-slate-500">{copy.available}</p>
            <p className="mt-2 flex items-center gap-2 font-data text-2xl font-bold text-[#15803D] sm:text-3xl">
              <PackageCheck className="h-5 w-5" aria-hidden="true" />
              {stock_summary.available}
            </p>
          </div>
          <div className="ui-card p-5">
            <p className="text-xs font-medium text-slate-500">{copy.lowStock}</p>
            <p className="mt-2 font-data text-2xl font-bold text-[#B45309] sm:text-3xl">
              {stock_summary.low_stock}
            </p>
          </div>
          <div className="ui-card p-5">
            <p className="text-xs font-medium text-slate-500">{copy.lastUpdated}</p>
            <p className="mt-2 font-data text-sm font-semibold text-[#0F2744]">
              {formatDateTime(pharmacy.last_stock_published_at)}
            </p>
          </div>
        </section>

        {/* Medicine Products Showcase with Product Images */}
        <section aria-label="Medicine Products">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0F2744]">Medicine Products</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {productsTotal > 0
                  ? `Showing ${products.length} of ${productsTotal} published medicine${productsTotal === 1 ? '' : 's'}.`
                  : 'Published medicine stock and transparent pricing information.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {categories.length > 0 && (
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  aria-label="Filter medicine products by category"
                  className="ui-select h-9 w-auto min-w-[160px] py-1.5 text-xs"
                >
                  <option value="all">{copy.allCategories}</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
              <Link to="/medicine-products" className="ui-btn-secondary h-9 px-3.5 text-xs">
                <span>View All Products</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {productsError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {productsError}
            </div>
          )}

          {loadingProducts ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="ui-card p-10 text-center">
              <Pill className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
              <h3 className="mt-3 font-display text-sm font-bold text-[#0F2744]">
                No medicine products found
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {selectedCategory !== 'all'
                  ? 'Try switching to All Categories or search the full stock listing.'
                  : 'No medicines are currently published for this pharmacy.'}
              </p>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="ui-btn-secondary mt-4 text-xs"
                >
                  Show All Categories
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((m) => {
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
                          {m.category_name || (m.item_kind === 'medical_device' ? 'Medical Device' : 'Medicine')}
                        </p>
                        <Link
                          to={`/medicines/${encodeURIComponent(m.id)}`}
                          className="mt-1 line-clamp-1 font-display text-sm font-bold text-[#0F2744] group-hover:text-[#0D6E52]"
                        >
                          {m.medicine_name}
                        </Link>
                        <p className="truncate text-xs text-slate-600">{m.brand_name || m.generic_name}</p>

                        <div className="mt-2.5 space-y-0.5 text-[11px] text-slate-600">
                          <p className="truncate">
                            <span className="font-medium text-slate-500">Generic:</span> {m.generic_name || '—'}
                          </p>
                          <p className="truncate">
                            <span className="font-medium text-slate-500">Pack:</span>{' '}
                            {[m.strength, m.dosage_form, m.pack_size].filter(Boolean).join(' · ') || '—'}
                          </p>
                          {m.manufacturer_name && (
                            <p className="truncate text-slate-500">{m.manufacturer_name}</p>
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
                          Qty: <span className="font-semibold text-[#0F2744]">{m.available_quantity}</span>
                        </p>
                      </div>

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
        </section>

        {/* Other Participating Pharmacies */}
        {pharmacies.length > 1 && (
          <section className="ui-card p-6">
            <h2 className="font-display text-base font-bold text-[#0F2744]">{copy.publicDirectory}</h2>
            <p className="mt-0.5 text-xs text-slate-500">Switch to view another participating retail or hospital pharmacy.</p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pharmacies.map((p) => {
                const isActive = p.slug === activeSlug;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveSlug(p.slug)}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      isActive
                        ? 'border-[#0D6E52] bg-[#EBF5F2]/60'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-display text-sm font-bold text-[#0F2744]">{p.name}</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {p.pharmacy_type === 'hospital' ? copy.hospitalLabel : copy.retailLabel} · {p.city}
                    </p>
                    <p className="mt-2 font-data text-[11px] text-slate-500">
                      {p.medicine_count} medicines · {p.license_number || 'Licence pending'}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
