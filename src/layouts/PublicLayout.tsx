import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  FileBadge2,
  Globe,
  Mail,
  MapPin,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { isSafePublicUrl } from '../lib/api';

const NAV_ITEMS = [
  { to: '/', label: 'Home', labelHi: 'होम', end: true },
  { to: '/pharmacy-details', label: 'Pharmacy Details', labelHi: 'फार्मेसी विवरण' },
  { to: '/medicine-products', label: 'Medicine Products', labelHi: 'दवा उत्पाद' },
  { to: '/about', label: 'About', labelHi: 'परिचय' },
  { to: '/contact', label: 'Contact', labelHi: 'संपर्क' },
];

export function PublicLayout() {
  const {
    pharmacies,
    activeSlug,
    setActiveSlug,
    publicDetail,
    loadingDirectory,
    directoryError,
    detailError,
    lang,
    toggleLang,
    authUser,
  } = useApp();
  const copy = t(lang);
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    setLogoFailed(false);
  }, [publicDetail?.pharmacy.logo_url]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchTerm.trim();
    setMobileOpen(false);
    navigate(q ? `/medicine-products?search=${encodeURIComponent(q)}` : '/medicine-products');
  }

  const pharmacy = publicDetail?.pharmacy;
  const currentLicense = publicDetail?.licenses[0];
  const logoSafe = pharmacy?.logo_url && isSafePublicUrl(pharmacy.logo_url, 'image') && !logoFailed;
  const initials = (pharmacy?.name || 'AS')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900">
      {/* Transparency Notice Bar */}
      <div className="bg-[#0F2744] text-slate-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] sm:px-6 lg:px-8">
          <p className="flex items-center gap-2 text-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>{copy.notVerifiedBadge}</span>
          </p>
          <div className="flex items-center gap-3">
            {pharmacies.length > 1 && (
              <label className="flex items-center gap-1.5">
                <span className="sr-only">Switch pharmacy</span>
                <Building2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <select
                  value={activeSlug}
                  onChange={(e) => setActiveSlug(e.target.value)}
                  className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white outline-none hover:bg-white/15"
                >
                  {pharmacies.map((p) => (
                    <option key={p.id} value={p.slug} className="text-slate-900">
                      {p.name} ({p.city})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 rounded border border-white/20 bg-white/10 px-2 py-0.5 font-semibold text-white transition-colors hover:bg-white/20"
            >
              <Globe className="h-3 w-3" aria-hidden="true" />
              <span>{copy.switchLang}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-xs backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            {/* Brand / Active Pharmacy */}
            <Link to="/" className="flex min-w-0 shrink-0 items-center gap-3">
              {logoSafe ? (
                <img
                  src={pharmacy.logo_url}
                  alt={pharmacy.name}
                  onError={() => setLogoFailed(true)}
                  className="h-10 w-10 rounded-xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0D6E52] font-display text-sm font-bold text-white shadow-xs">
                  {initials || 'AS'}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-[#0F2744] sm:text-base">
                  {pharmacy?.name || copy.brand}
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {pharmacy
                    ? pharmacy.pharmacy_type === 'hospital'
                      ? copy.hospitalLabel
                      : copy.retailLabel
                    : 'UP Pharmacy Transparency Portal'}
                </p>
              </div>
            </Link>

            {/* Quick Search Medicine (Desktop) */}
            <form onSubmit={handleSearchSubmit} className="hidden max-w-xs flex-1 xl:block">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search medicine..."
                  aria-label="Search medicine"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D6E52] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]/15"
                />
              </div>
            </form>

            {/* Desktop Actions */}
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                to={authUser ? '/admin/dashboard' : '/admin/login'}
                className="inline-flex min-h-[36px] items-center rounded-lg bg-[#0F2744] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#193A63]"
              >
                {authUser ? 'Dashboard' : copy.adminPortal}
              </Link>
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Desktop Navigation Bar */}
          <nav aria-label="Primary" className="hidden items-center gap-1 border-t border-slate-100 py-1.5 lg:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#EBF5F2] text-[#0D6E52]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F2744]'
                  }`
                }
              >
                {lang === 'hi' ? item.labelHi : item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
            <form onSubmit={handleSearchSubmit} className="mb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="ui-input py-2 pl-9 text-xs"
                />
              </div>
            </form>
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                      isActive ? 'bg-[#EBF5F2] text-[#0D6E52]' : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  {lang === 'hi' ? item.labelHi : item.label}
                </NavLink>
              ))}
              <Link
                to={authUser ? '/admin/dashboard' : '/admin/login'}
                className="mt-2 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0F2744] px-4 text-sm font-semibold text-white"
              >
                {authUser ? 'Open Admin Dashboard' : copy.adminPortal}
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        className={
          location.pathname === '/'
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8'
        }
      >
        {(directoryError || detailError) && (
          <div className={location.pathname === '/' ? 'mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8' : ''}>
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{directoryError || detailError}</span>
            </div>
          </div>
        )}
        {loadingDirectory && !publicDetail ? (
          <div className="mx-auto max-w-7xl space-y-4 px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-12 w-64 animate-pulse rounded-xl bg-slate-200/70" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
          </div>
        ) : (
          <Outlet />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-[#0F2744] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            {/* Pharmacy Info */}
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                {pharmacy?.name || copy.brand}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {pharmacy?.business_name || 'Public Pharmacy Compliance & Transparency Portal'}
              </p>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                {copy.disclaimerBanner}
              </p>
            </div>

            {/* Drug Licence Details */}
            <div>
              <h3 className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
                <FileBadge2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.drugLicence}</span>
              </h3>
              <dl className="mt-3 space-y-1.5 text-xs">
                <div>
                  <dt className="text-slate-400">Licence No. (Self-Declared)</dt>
                  <dd className="font-data font-semibold text-white">
                    {currentLicense?.license_number || 'Not published'}
                  </dd>
                </div>
                {currentLicense?.license_type && (
                  <div>
                    <dt className="text-slate-400">Licence Type</dt>
                    <dd className="text-slate-200">{currentLicense.license_type}</dd>
                  </div>
                )}
                {pharmacy?.license_holder_name && (
                  <div>
                    <dt className="text-slate-400">{copy.licenceHolder}</dt>
                    <dd className="text-slate-200">{pharmacy.license_holder_name}</dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Contact Info */}
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
                Contact Information
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {pharmacy && (
                  <li className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>
                      {pharmacy.address_line}, {pharmacy.city}, {pharmacy.district}, {pharmacy.state} – {pharmacy.pincode}
                    </span>
                  </li>
                )}
                {pharmacy?.phone && (
                  <li className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <a
                      href={`tel:${pharmacy.phone.replace(/[^+\d]/g, '')}`}
                      className="font-data hover:text-white hover:underline"
                    >
                      {pharmacy.phone}
                    </a>
                  </li>
                )}
                {pharmacy?.email && (
                  <li className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <a href={`mailto:${pharmacy.email}`} className="truncate hover:text-white hover:underline">
                      {pharmacy.email}
                    </a>
                  </li>
                )}
              </ul>
            </div>

            {/* Important Links */}
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
                Important Links
              </h3>
              <ul className="mt-3 grid grid-cols-1 gap-1.5 text-xs">
                {NAV_ITEMS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="text-slate-300 transition-colors hover:text-white hover:underline">
                      {lang === 'hi' ? item.labelHi : item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to="/privacy-policy" className="text-slate-300 transition-colors hover:text-white hover:underline">
                    {copy.privacyPolicy}
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="text-slate-300 transition-colors hover:text-white hover:underline">
                    {copy.terms}
                  </Link>
                </li>
                <li>
                  <Link
                    to={authUser ? '/admin/dashboard' : '/admin/login'}
                    className="text-emerald-300 transition-colors hover:text-emerald-200 hover:underline"
                  >
                    {copy.adminPortal}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-slate-400 sm:flex-row">
            <p>
              {publicDetail?.settings.footer_text ||
                `© ${new Date().getFullYear()} ${pharmacy?.name || 'AushadhiSetu'}. Self-maintained pharmacy transparency portal.`}
            </p>
            <div className="flex items-center gap-4">
              <Link to="/privacy-policy" className="hover:text-white">
                {copy.privacyPolicy}
              </Link>
              <Link to="/terms" className="hover:text-white">
                {copy.terms}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
