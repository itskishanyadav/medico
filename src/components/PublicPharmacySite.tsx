import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileBadge2,
  FileText,
  Globe,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  PackageCheck,
  PackageX,
  Phone,
  Pill,
  Printer,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { t } from '../i18n/translations';
import {
  apiRequest,
  copyTextToClipboard,
  exportQrPosterPdf,
  formatCurrency,
  formatDate,
  formatDateTime,
  isSafePublicUrl,
  sanitizeDownloadFilename,
} from '../lib/api';
import type {
  Language,
  PublicMedicineRow,
  PublicPharmacyDetail,
  PublicPharmacySummary,
} from '../types/models';

interface PublicPharmacySiteProps {
  pharmacies: PublicPharmacySummary[];
  activeSlug: string;
  onSelectSlug: (slug: string) => void;
  lang: Language;
  onToggleLang: () => void;
  onOpenAdmin: () => void;
}

export function PublicPharmacySite({
  pharmacies,
  activeSlug,
  onSelectSlug,
  lang,
  onToggleLang,
  onOpenAdmin,
}: PublicPharmacySiteProps) {
  const copy = t(lang);
  const [detail, setDetail] = useState<PublicPharmacyDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [manufacturer, setManufacturer] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [page, setPage] = useState(1);
  const [medRows, setMedRows] = useState<PublicMedicineRow[]>([]);
  const [medTotal, setMedTotal] = useState(0);
  const [loadingMeds, setLoadingMeds] = useState(false);
  const [medsError, setMedsError] = useState('');

  const [copiedUrl, setCopiedUrl] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!activeSlug) return;
    let cancelled = false;
    setLoadingDetail(true);
    setError('');
    setCategory('all');
    setManufacturer('all');
    setAvailability('all');
    setPage(1);
    setLogoFailed(false);
    setFailedPhotos({});

    apiRequest<PublicPharmacyDetail>(`/api/public/pharmacies/${encodeURIComponent(activeSlug)}`)
      .then((data) => {
        if (!cancelled) {
          setDetail(data);
          document.title = data.settings.seo_title || `${data.pharmacy.name} | AushadhiSetu`;
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load pharmacy.');
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSlug]);

  useEffect(() => {
    if (!activeSlug) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoadingMeds(true);
      setMedsError('');
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '10',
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
            setMedRows(res.items);
            setMedTotal(res.total);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setMedRows([]);
            setMedTotal(0);
            setMedsError(err instanceof Error ? err.message : 'Unable to load medicine availability.');
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingMeds(false);
        });
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeSlug, search, category, manufacturer, availability, page]);

  const currentLicense = detail?.licenses[0];
  const isHospital = detail?.pharmacy.pharmacy_type === 'hospital';
  const totalPages = Math.max(1, Math.ceil(medTotal / 10));
  const hasFilters = Boolean(search.trim() || category !== 'all' || manufacturer !== 'all' || availability !== 'all');

  function clearFilters() {
    setSearch('');
    setCategory('all');
    setManufacturer('all');
    setAvailability('all');
    setPage(1);
  }

  async function handleCopyUrl() {
    if (!detail) return;
    const url = detail.qr?.target_url || `${window.location.origin}/?pharmacy=${detail.pharmacy.slug}`;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    }
  }

  function handleDownloadPng() {
    if (!detail?.qr_data_url) return;
    const link = document.createElement('a');
    link.href = detail.qr_data_url;
    link.download = `${detail.pharmacy.slug}-qr.png`;
    link.click();
  }

  function handleDownloadPdf() {
    if (!detail?.qr_data_url) return;
    exportQrPosterPdf({
      pharmacyName: detail.pharmacy.name,
      pharmacyType: isHospital ? copy.hospitalLabel : copy.retailLabel,
      licenseNumber: currentLicense?.license_number ?? 'Not declared',
      address: `${detail.pharmacy.address_line}, ${detail.pharmacy.city}, ${detail.pharmacy.state} - ${detail.pharmacy.pincode}`,
      phone: detail.pharmacy.phone,
      targetUrl: detail.qr?.target_url || `${window.location.origin}/?pharmacy=${detail.pharmacy.slug}`,
      qrDataUrl: detail.qr_data_url,
    });
  }

  const mapsQuery = detail
    ? encodeURIComponent(
        detail.pharmacy.latitude && detail.pharmacy.longitude
          ? `${detail.pharmacy.latitude},${detail.pharmacy.longitude}`
          : `${detail.pharmacy.name}, ${detail.pharmacy.address_line}, ${detail.pharmacy.city}, Uttar Pradesh`
      )
    : '';

  const statusMeta = (status: PublicMedicineRow['stock_status']) => {
    if (status === 'available') {
      return { label: copy.available, className: 'text-[#15803D] bg-[#F0FDF4]' };
    }
    if (status === 'low_stock') {
      return { label: copy.lowStock, className: 'text-[#B45309] bg-[#FFFBEB]' };
    }
    return { label: copy.outOfStock, className: 'text-[#B91C1C] bg-[#FEF2F2]' };
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-[#0F2744] whitespace-nowrap shrink-0 transition-colors hover:text-[#0D6E52]"
          >
            {copy.brand}
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            {[
              { href: '#overview', label: copy.navOverview },
              { href: '#medicines', label: copy.navMedicines },
              { href: '#pricing', label: copy.navPricing },
              { href: '#pharmacists', label: copy.navPharmacists },
              { href: '#contact', label: copy.navContact },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0F2744] after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#0D6E52] after:transition-transform after:duration-150 hover:after:scale-x-100"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="ui-btn-primary px-4 py-2 text-xs"
            >
              {copy.adminPortal}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-[#0F2744]/45 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <span className="font-display text-base font-bold text-[#0F2744]">{copy.brand}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-4">
              {[
                { href: '#overview', label: copy.navOverview },
                { href: '#medicines', label: copy.navMedicines },
                { href: '#pricing', label: copy.navPricing },
                { href: '#pharmacists', label: copy.navPharmacists },
                { href: '#contact', label: copy.navContact },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center justify-between rounded-lg px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#0D6E52]"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-4 w-4 text-slate-300" aria-hidden="true" />
                </a>
              ))}
            </nav>
            <div className="space-y-3 border-t border-slate-100 p-4">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-slate-500">{copy.publicDirectory}</p>
                <select
                  value={activeSlug}
                  onChange={(e) => {
                    onSelectSlug(e.target.value);
                    setMobileMenuOpen(false);
                  }}
                  className="ui-select py-2 text-xs"
                >
                  {pharmacies.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  onToggleLang();
                  setMobileMenuOpen(false);
                }}
                className="ui-btn-secondary w-full min-h-[44px] text-xs"
              >
                <Globe className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
                <span>{copy.switchLang}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workspace utility strip (desktop pharmacy switcher + language switch) */}
      <div className="no-print border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5 text-xs">
            <span className="hidden font-medium text-slate-500 sm:inline">{copy.publicDirectory}:</span>
            <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
              {pharmacies.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectSlug(p.slug)}
                  className={`min-h-[30px] rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    p.slug === activeSlug
                      ? 'bg-white text-[#0F2744] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#0F2744] whitespace-nowrap transition-colors hover:bg-slate-50"
          >
            <Globe className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
            <span>{copy.switchLang}</span>
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        {loadingDetail || !detail ? (
          <div className="space-y-6">
            <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
          </div>
        ) : (
          <div className="space-y-12 sm:space-y-14">
            {/* Hero Section — Balanced 2-Column Editorial Split */}
            <section
              id="overview"
              className="ui-card grid grid-cols-1 items-stretch overflow-hidden lg:grid-cols-12"
            >
              <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-11">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
                    <span className="text-[#0D6E52]">
                      {isHospital ? copy.hospitalLabel : copy.retailLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {detail.pharmacy.city}, {detail.pharmacy.state}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-data text-slate-500">
                      {currentLicense?.license_number ?? 'Not declared'}
                    </span>
                  </div>

                  <div className="mt-5 flex items-start gap-4 sm:items-center">
                    {isSafePublicUrl(detail.pharmacy.logo_url, 'image') && !logoFailed ? (
                      <img
                        src={detail.pharmacy.logo_url}
                        alt={`${detail.pharmacy.name} logo`}
                        referrerPolicy="no-referrer"
                        onError={() => setLogoFailed(true)}
                        className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0F2744] font-display text-lg font-bold text-white shadow-sm">
                        {detail.pharmacy.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <h1
                      className="font-display text-2xl font-bold leading-tight text-[#0F2744] sm:text-3xl lg:text-4xl"
                      style={{ textWrap: 'balance' }}
                    >
                      {detail.settings.website_title || detail.pharmacy.name}
                    </h1>
                  </div>

                  <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                    {detail.settings.hero_subtitle || detail.pharmacy.about_text}
                  </p>

                  <dl className="mt-7 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{copy.licenceHolder}</dt>
                      <dd className="mt-1 font-semibold text-[#0F2744]">
                        {detail.pharmacy.license_holder_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{copy.openingHours}</dt>
                      <dd className="mt-1 font-medium text-[#0F2744]">{detail.pharmacy.opening_hours}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{copy.drugLicence}</dt>
                      <dd className="mt-1 font-data text-xs font-medium text-[#0F2744]">
                        {currentLicense?.license_number ?? 'Not declared'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">{copy.lastUpdated}</dt>
                      <dd className="mt-1 font-data text-xs font-medium text-[#0F2744]">
                        {formatDateTime(detail.pharmacy.last_stock_published_at)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a href="#medicines" className="ui-btn-primary px-5 py-2.5">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.navMedicines}</span>
                  </a>
                  <a href="#contact" className="ui-btn-secondary px-5 py-2.5">
                    <MapPin className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
                    <span>{copy.openGoogleMaps}</span>
                  </a>
                </div>
              </div>

              <div className="relative min-h-[260px] bg-[#0F2744] lg:col-span-5">
                {isSafePublicUrl(detail.pharmacy.hero_image_url, 'image') && (
                  <img
                    src={detail.pharmacy.hero_image_url}
                    alt={`${detail.pharmacy.name} facility`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F2744]/85 via-[#0F2744]/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-7">
                  <p className="text-xs font-medium text-slate-200">{copy.notVerifiedBadge}</p>
                  <p className="mt-1.5 text-sm font-medium leading-snug">
                    {detail.pharmacy.address_line}, {detail.pharmacy.city} — {detail.pharmacy.pincode}
                  </p>
                </div>
              </div>
            </section>

            {/* Full-Width 4-Column Summary Strip */}
            <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="ui-card flex items-start justify-between gap-3 p-5 sm:p-6">
                <div>
                  <p className="text-xs font-medium text-slate-500">Published Items</p>
                  <p className="mt-2 font-data text-3xl font-semibold text-[#0F2744]">
                    {detail.stock_summary.total_published}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2744]">
                  <Pill className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>

              <div className="ui-card flex items-start justify-between gap-3 p-5 sm:p-6">
                <div>
                  <p className="text-xs font-medium text-slate-500">{copy.available}</p>
                  <p className="mt-2 font-data text-3xl font-semibold text-[#15803D]">
                    {detail.stock_summary.available}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#15803D]">
                  <PackageCheck className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>

              <div className="ui-card flex items-start justify-between gap-3 p-5 sm:p-6">
                <div>
                  <p className="text-xs font-medium text-slate-500">{copy.lowStock}</p>
                  <p className="mt-2 font-data text-3xl font-semibold text-[#B45309]">
                    {detail.stock_summary.low_stock}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#B45309]">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>

              <div className="ui-card flex items-start justify-between gap-3 p-5 sm:p-6">
                <div>
                  <p className="text-xs font-medium text-slate-500">{copy.outOfStock}</p>
                  <p className="mt-2 font-data text-3xl font-semibold text-[#B91C1C]">
                    {detail.stock_summary.out_of_stock}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
                  <PackageX className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
            </section>

            {/* Medicine Stock Availability Section */}
            <section id="medicines" className="scroll-mt-24">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0F2744]">
                    {lang === 'hi' ? 'दवा स्टॉक उपलब्धता' : 'Medicine Stock Availability'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {lang === 'hi'
                      ? 'सार्वजनिक खोज में संवेदनशील बैच या खरीद विवरण छिपे रहते हैं।'
                      : 'Search live published availability by name, brand, generic salt, manufacturer, or category.'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-semibold text-[#0D6E52] hover:underline"
                    >
                      Clear filters
                    </button>
                  )}
                  <p className="font-data text-xs font-medium text-slate-500">
                    {medTotal} {lang === 'hi' ? 'परिणाम' : 'records'}
                  </p>
                </div>
              </div>

              <div className="ui-card mt-5 overflow-hidden">
                {/* Filter Bar */}
                <div className="grid grid-cols-1 gap-3 border-b border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="relative sm:col-span-2 lg:col-span-5">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder={copy.searchPlaceholder}
                      className="ui-input py-2 pl-10"
                    />
                  </div>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setPage(1);
                    }}
                    className="ui-select py-2 lg:col-span-3"
                  >
                    <option value="all">{copy.allCategories}</option>
                    {detail.categories.map((c) => (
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
                    className="ui-select py-2 lg:col-span-2"
                  >
                    <option value="all">{copy.allManufacturers}</option>
                    {detail.manufacturers.map((m) => (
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
                    className="ui-select py-2 lg:col-span-2"
                  >
                    <option value="all">{copy.allStatuses}</option>
                    <option value="available">{copy.available}</option>
                    <option value="low_stock">{copy.lowStock}</option>
                    <option value="out_of_stock">{copy.outOfStock}</option>
                  </select>
                </div>

                {medsError && (
                  <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
                    {medsError}
                  </div>
                )}

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/50">
                        <th className="ui-th">Medicine / Brand</th>
                        <th className="ui-th">Generic & Composition</th>
                        <th className="ui-th">Manufacturer</th>
                        <th className="ui-th">Pack / Form</th>
                        <th className="ui-th text-right">Qty</th>
                        <th className="ui-th">Status</th>
                        {detail.settings.show_batch_publicly && <th className="ui-th">Batch</th>}
                        {detail.settings.show_expiry_publicly && <th className="ui-th">Expiry</th>}
                        <th className="ui-th">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingMeds ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                            Loading stock availability...
                          </td>
                        </tr>
                      ) : medRows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                            No published medicines match the current filters.
                          </td>
                        </tr>
                      ) : (
                        medRows.map((row) => {
                          const st = statusMeta(row.stock_status);
                          return (
                            <tr key={row.id} className="transition-colors hover:bg-slate-50/80">
                              <td className="ui-td">
                                <div className="font-semibold text-[#0F2744]">{row.medicine_name}</div>
                                <div className="mt-0.5 text-xs text-slate-500">
                                  {row.brand_name}
                                  <span aria-hidden="true"> · </span>
                                  {row.category_name}
                                  {row.item_kind === 'medical_device' && (
                                    <>
                                      <span aria-hidden="true"> · </span>
                                      <span className="font-medium text-[#0D6E52]">Medical Device</span>
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className="ui-td">
                                <div className="font-medium text-slate-800">{row.generic_name}</div>
                                <div className="mt-0.5 text-xs text-slate-500">
                                  {row.composition || row.strength}
                                </div>
                              </td>
                              <td className="ui-td text-slate-700">{row.manufacturer_name}</td>
                              <td className="ui-td text-xs text-slate-600">
                                {row.dosage_form}
                                <span aria-hidden="true"> · </span>
                                {row.pack_size || row.strength}
                              </td>
                              <td className="ui-td text-right font-data font-semibold text-[#0F2744]">
                                {row.available_quantity}
                              </td>
                              <td className="ui-td">
                                <span className={`inline-block rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${st.className}`}>
                                  {st.label}
                                </span>
                              </td>
                              {detail.settings.show_batch_publicly && (
                                <td className="ui-td font-data text-xs text-slate-600">
                                  {row.batch_number || '—'}
                                </td>
                              )}
                              {detail.settings.show_expiry_publicly && (
                                <td className="ui-td font-data text-xs text-slate-600">
                                  {formatDate(row.expiry_date)}
                                </td>
                              )}
                              <td className="ui-td font-data text-xs text-slate-500 whitespace-nowrap">
                                {formatDate(row.last_updated_at)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {loadingMeds ? (
                    <div className="p-8 text-center text-sm text-slate-500">Loading stock availability...</div>
                  ) : medRows.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No published medicines match your search.
                    </div>
                  ) : (
                    medRows.map((row) => {
                      const st = statusMeta(row.stock_status);
                      return (
                        <div key={`mob-${row.id}`} className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="font-semibold text-[#0F2744]">{row.medicine_name}</h3>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {row.brand_name} · {row.category_name}
                              </p>
                            </div>
                            <span className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold ${st.className}`}>
                              {st.label}
                            </span>
                          </div>
                          <p className="mt-2 text-xs text-slate-700">
                            {row.generic_name}
                            {row.composition ? ` — ${row.composition}` : ''}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                            <span>
                              {row.manufacturer_name} · {row.pack_size || row.dosage_form}
                            </span>
                            <span className="font-data font-semibold text-[#0F2744]">
                              Qty: {row.available_quantity}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination Bar */}
                <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/50 px-4 py-3 text-xs text-slate-600">
                  <span className="font-data">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="ui-btn-secondary min-h-[34px] px-3 py-1 text-xs"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="ui-btn-secondary min-h-[34px] px-3 py-1 text-xs"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Price Transparency Section */}
            <section id="pricing" className="scroll-mt-24">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#0F2744]">
                  {copy.priceTransparency}
                </h2>
                <p className="mt-1 max-w-3xl text-sm text-slate-600">
                  {isHospital ? copy.hospitalPriceNote : copy.retailPriceNote}
                  {(hasFilters || totalPages > 1) && (
                    <span className="ml-1.5 text-xs font-medium text-[#0D6E52]">
                      (Showing current stock page{hasFilters ? ' & active filters' : ''}: {medRows.length} of {medTotal} items)
                    </span>
                  )}
                </p>
              </div>

              <div className="ui-card mt-5 overflow-hidden">
                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70">
                        <th className="ui-th">Medicine / Item</th>
                        <th className="ui-th">Manufacturer</th>
                        {isHospital && <th className="ui-th">Brand / Generic</th>}
                        <th className="ui-th text-right">MRP</th>
                        <th className="ui-th text-right">
                          {isHospital ? 'Patient Selling Price' : 'Selling Price'}
                        </th>
                        <th className="ui-th text-right">Discount</th>
                        {isHospital && detail.settings.show_purchase_price_publicly && (
                          <th className="ui-th text-right">Purchase Price</th>
                        )}
                        <th className="ui-th">Price Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {medRows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                            No published pricing records available.
                          </td>
                        </tr>
                      ) : (
                        medRows.map((row) => (
                          <tr key={`price-${row.id}`} className="transition-colors hover:bg-slate-50/80">
                            <td className="ui-td">
                              <div className="font-semibold text-[#0F2744]">{row.medicine_name}</div>
                              {row.item_kind === 'medical_device' && (
                                <div className="mt-0.5 text-xs font-medium text-[#0D6E52]">
                                  Applicable Medical Device
                                </div>
                              )}
                            </td>
                            <td className="ui-td text-slate-700">{row.manufacturer_name}</td>
                            {isHospital && (
                              <td className="ui-td text-xs text-slate-600">
                                {row.brand_name}
                                <span aria-hidden="true"> · </span>
                                {row.generic_name}
                              </td>
                            )}
                            <td className="ui-td text-right font-data text-slate-600">
                              {formatCurrency(row.mrp)}
                            </td>
                            <td className="ui-td text-right font-data font-semibold text-[#0D6E52]">
                              {formatCurrency(
                                isHospital ? row.patient_selling_price ?? row.selling_price : row.selling_price
                              )}
                            </td>
                            <td className="ui-td text-right font-data text-slate-600">
                              {row.discount_percent !== null ? `${row.discount_percent.toFixed(1)}%` : '—'}
                            </td>
                            {isHospital && detail.settings.show_purchase_price_publicly && (
                              <td className="ui-td text-right font-data text-slate-600">
                                {formatCurrency(row.purchase_price)}
                              </td>
                            )}
                            <td className="ui-td font-data text-xs text-slate-500 whitespace-nowrap">
                              {formatDate(row.last_price_updated_at)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Price Cards */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {medRows.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No published pricing records available.
                    </div>
                  ) : (
                    medRows.map((row) => (
                      <div key={`mprice-${row.id}`} className="p-4">
                        <div className="font-semibold text-[#0F2744]">{row.medicine_name}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {row.manufacturer_name}
                          {row.item_kind === 'medical_device' ? ' · Medical Device' : ''}
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                          <div>
                            <div className="text-slate-500">MRP</div>
                            <div className="mt-0.5 font-data font-medium text-slate-800">
                              {formatCurrency(row.mrp)}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">{isHospital ? 'Patient Price' : 'Selling'}</div>
                            <div className="mt-0.5 font-data font-semibold text-[#0D6E52]">
                              {formatCurrency(
                                isHospital ? row.patient_selling_price ?? row.selling_price : row.selling_price
                              )}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-slate-500">Discount</div>
                            <div className="mt-0.5 font-data font-medium text-slate-800">
                              {row.discount_percent !== null ? `${row.discount_percent.toFixed(1)}%` : '—'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            {/* Pharmacists & Licence Details */}
            <section id="pharmacists" className="grid grid-cols-1 gap-8 scroll-mt-24 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="font-display text-2xl font-bold text-[#0F2744]">
                  {copy.registeredPharmacists}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Personal phone numbers and private emails remain protected and withheld from public display.
                </p>

                <div className="mt-5 space-y-4">
                  {detail.pharmacists.length === 0 ? (
                    <div className="ui-card p-6 text-sm text-slate-500">
                      No public pharmacist profile has been published yet.
                    </div>
                  ) : (
                    detail.pharmacists.map((ph) => (
                      <div
                        key={ph.id}
                        className="ui-card flex flex-col gap-5 p-6 sm:flex-row sm:items-start"
                      >
                        {isSafePublicUrl(ph.photo_url, 'image') && !failedPhotos[ph.id] ? (
                          <img
                            src={ph.photo_url}
                            alt={ph.full_name}
                            referrerPolicy="no-referrer"
                            onError={() => setFailedPhotos((prev) => ({ ...prev, [ph.id]: true }))}
                            className="h-24 w-24 shrink-0 rounded-xl border border-slate-100 object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2744]">
                            <UserCheck className="h-8 w-8" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-slate-500">
                            <span className="text-[#0D6E52]">{ph.qualification}</span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {ph.verification_status === 'user_marked_verified'
                                ? 'Operator-marked Verified (Requires Official Proof)'
                                : ph.verification_status === 'pending_review'
                                ? 'Pending Review'
                                : 'Self-declared'}
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-lg font-bold text-[#0F2744]">
                            {ph.full_name}
                          </h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                            {ph.professional_details}
                          </p>
                          <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2">
                            <div>
                              <dt className="text-slate-500">Registration Number</dt>
                              <dd className="mt-0.5 font-data font-semibold text-[#0F2744]">
                                {ph.registration_number}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Registration Council</dt>
                              <dd className="mt-0.5 font-medium text-slate-800">
                                {ph.registration_council}
                              </dd>
                            </div>
                            {ph.registration_valid_until && (
                              <div>
                                <dt className="text-slate-500">Validity Date (Listed)</dt>
                                <dd className="mt-0.5 font-data text-slate-800">
                                  {formatDate(ph.registration_valid_until)}
                                </dd>
                              </div>
                            )}
                          </dl>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-5">
                <h2 className="font-display text-2xl font-bold text-[#0F2744]">
                  Pharmacy & Licence Details
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Documents appear only when explicitly approved for public display.
                </p>

                <div className="ui-card mt-5 p-6">
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0D6E52]">
                      <FileBadge2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-slate-500">Registered Business Name</div>
                      <div className="font-display text-sm font-bold text-[#0F2744]">
                        {detail.pharmacy.business_name}
                      </div>
                    </div>
                  </div>

                  <dl className="mt-4 space-y-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-xs font-medium text-slate-500">Pharmacy Type</dt>
                      <dd className="inline-flex items-center gap-1.5 font-medium text-[#0F2744]">
                        <Building2 className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
                        <span>{isHospital ? copy.hospitalLabel : copy.retailLabel}</span>
                      </dd>
                    </div>
                    {currentLicense ? (
                      <>
                        <div className="border-t border-slate-100 pt-4">
                          <dt className="text-xs font-medium text-slate-500">Licence Number</dt>
                          <dd className="mt-1 font-data text-sm font-semibold text-[#0F2744]">
                            {currentLicense.license_number}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500">Type & Issuing Authority</dt>
                          <dd className="mt-1 text-slate-800">{currentLicense.license_type}</dd>
                          <dd className="text-xs text-slate-500">{currentLicense.issuing_authority}</dd>
                        </div>
                        <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-3.5">
                          <div>
                            <dt className="text-[11px] font-medium text-slate-500">Issue Date</dt>
                            <dd className="mt-0.5 font-data text-xs font-semibold text-[#0F2744]">
                              {formatDate(currentLicense.issue_date)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] font-medium text-slate-500">Validity (If Applicable)</dt>
                            <dd className="mt-0.5 font-data text-xs font-semibold text-[#0F2744]">
                              {formatDate(currentLicense.expiry_date)}
                            </dd>
                          </div>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500">Verification Status</dt>
                          <dd className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {currentLicense.verification_status === 'self_declared'
                                ? 'Self-declared (No automated government verification)'
                                : currentLicense.verification_status === 'pending_review'
                                ? 'Pending review'
                                : 'Operator-marked verified (Requires independent proof)'}
                            </span>
                          </dd>
                        </div>
                        {currentLicense.document_name &&
                          isSafePublicUrl(currentLicense.document_url, 'document') &&
                          (currentLicense.document_url.toLowerCase().startsWith('data:') ? (
                            <a
                              href={currentLicense.document_url}
                              download={sanitizeDownloadFilename(currentLicense.document_name, 'licence-document')}
                              className="ui-btn-secondary w-full text-xs"
                            >
                              <Download className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
                              <span>Download Approved Document: {sanitizeDownloadFilename(currentLicense.document_name, 'licence-document')}</span>
                            </a>
                          ) : (
                            <a
                              href={currentLicense.document_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ui-btn-secondary w-full text-xs"
                            >
                              <FileText className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
                              <span>View Approved Document: {sanitizeDownloadFilename(currentLicense.document_name, 'licence-document')}</span>
                            </a>
                          ))}
                      </>
                    ) : (
                      <p className="text-sm text-slate-500">No drug licence entry published yet.</p>
                    )}
                  </dl>
                </div>
              </div>
            </section>

            {/* Contact Us & QR Code Landing Card */}
            <section id="contact" className="grid grid-cols-1 gap-8 scroll-mt-24 lg:grid-cols-12">
              <div className="ui-card flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0F2744]">{copy.contactUs}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Confirm prescription requirements and counter stock availability before visiting.
                  </p>

                  <dl className="mt-6 grid grid-cols-1 gap-6 text-sm sm:grid-cols-2">
                    <div className="rounded-xl bg-slate-50/80 p-4">
                      <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
                        <span>Full Address</span>
                      </dt>
                      <dd className="mt-2 leading-relaxed text-[#0F2744]">
                        {detail.pharmacy.address_line}
                        <br />
                        {detail.pharmacy.city}, {detail.pharmacy.district}
                        <br />
                        {detail.pharmacy.state} — {detail.pharmacy.pincode}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50/80 p-4">
                      <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
                        <span>{copy.openingHours}</span>
                      </dt>
                      <dd className="mt-2 font-medium text-[#0F2744]">{detail.pharmacy.opening_hours}</dd>
                      <dd className="mt-3 flex items-center gap-1.5 font-data text-xs font-medium text-[#0F2744]">
                        <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{detail.pharmacy.phone}</span>
                      </dd>
                      {detail.pharmacy.email && (
                        <dd className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                          <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>{detail.pharmacy.email}</span>
                        </dd>
                      )}
                    </div>
                  </dl>
                </div>

                <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
                  <a
                    href={`tel:${detail.pharmacy.phone.replace(/[^\d+()-]/g, '')}`}
                    className="ui-btn-navy text-xs"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>Call Pharmacy</span>
                  </a>
                  {detail.pharmacy.whatsapp_number && (
                    <a
                      href={`https://wa.me/${detail.pharmacy.whatsapp_number.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ui-btn-primary text-xs"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.whatsappChat}</span>
                    </a>
                  )}
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ui-btn-secondary text-xs"
                  >
                    <ExternalLink className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
                    <span>{copy.openGoogleMaps}</span>
                  </a>
                </div>
              </div>

              <div className="ui-card flex flex-col items-center justify-between p-6 text-center sm:p-8 lg:col-span-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F2744]">{copy.qrHeading}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    Scan with any smartphone camera to open this pharmacy’s live public stock & information page.
                  </p>
                </div>

                {detail.qr_data_url && (
                  <div className="my-5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                    <img
                      src={detail.qr_data_url}
                      alt={`QR Code for ${detail.pharmacy.name}`}
                      className="h-44 w-44"
                    />
                  </div>
                )}

                <div className="no-print grid w-full grid-cols-2 gap-2.5">
                  <button type="button" onClick={handleDownloadPng} className="ui-btn-secondary min-h-[38px] px-3 py-1.5 text-xs">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.downloadPng}</span>
                  </button>
                  <button type="button" onClick={handleDownloadPdf} className="ui-btn-primary min-h-[38px] px-3 py-1.5 text-xs">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.downloadPdf}</span>
                  </button>
                  <button type="button" onClick={() => window.print()} className="ui-btn-secondary min-h-[38px] px-3 py-1.5 text-xs">
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.printQr}</span>
                  </button>
                  <button type="button" onClick={handleCopyUrl} className="ui-btn-secondary min-h-[38px] px-3 py-1.5 text-xs">
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedUrl ? copy.copied : copy.copyUrl}</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="no-print mt-14 border-t border-slate-200 bg-[#0F2744] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
            <div className="max-w-2xl">
              <p className="font-display text-lg font-bold text-white">{copy.brand}</p>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                {detail?.settings.footer_text || copy.disclaimerBanner}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{copy.disclaimerBanner}</p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-slate-200">
              <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-white hover:underline">
                {copy.privacyPolicy}
              </button>
              <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-white hover:underline">
                {copy.terms}
              </button>
              <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-white hover:underline">
                Sitemap XML
              </a>
              <button type="button" onClick={onOpenAdmin} className="hover:text-white hover:underline">
                {copy.adminPortal}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {legalModal && detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="font-display text-lg font-bold text-[#0F2744]">
                {legalModal === 'privacy' ? copy.privacyPolicy : copy.terms}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
              {legalModal === 'privacy'
                ? detail.settings.privacy_policy || 'No privacy policy configured yet.'
                : detail.settings.terms_conditions || 'No terms configured yet.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
