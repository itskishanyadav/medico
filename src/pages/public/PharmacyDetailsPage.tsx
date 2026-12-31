import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CalendarCheck,
  Download,
  ExternalLink,
  FileBadge2,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import {
  formatDate,
  formatDateTime,
  isSafePublicUrl,
  sanitizeDownloadFilename,
} from '../../lib/api';

const STATUS_LABELS: Record<string, string> = {
  self_declared: 'Self-declared (not government-verified)',
  pending_review: 'Pending internal review',
  user_marked_verified: 'Marked verified by operator (not govt. certified)',
};

const PHARMACIST_STATUS_MAP: Record<string, string> = {
  self_declared: 'Self-declared by pharmacy',
  pending_review: 'Pending review',
  user_marked_verified: 'Marked verified by operator',
};

export function PharmacyDetailsPage() {
  const { publicDetail, loadingDetail } = useApp();
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  if (loadingDetail && !publicDetail) {
    return <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  if (!publicDetail) {
    return (
      <div className="ui-card p-10 text-center text-sm text-slate-600">
        Pharmacy details are currently unavailable.
      </div>
    );
  }

  const { pharmacy, settings, licenses, pharmacists } = publicDetail;

  return (
    <div>
      <PageHeader
        title="Pharmacy & Pharmacist Details"
        subtitle="Self-declared business identity, drug licence records, and supervising registered pharmacist details approved for public display."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Pharmacy & Pharmacist' },
        ]}
        actions={
          <Link to="/contact" className="ui-btn-secondary text-xs">
            <MapPin className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
            <span>Directions & Contact</span>
          </Link>
        }
      />

      {/* Disclaimer */}
      <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          All licence and pharmacist details below are maintained by the pharmacy operator for public convenience. This portal does not automatically connect to government registries or issue official certification badges. Personal staff contact details remain private.
        </p>
      </div>

      {/* Business Information */}
      <section className="ui-card mb-8 p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-[#0F2744]">Registered Business Identity</h2>
        <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-slate-500">Registered Business Name</dt>
            <dd className="mt-1 font-semibold text-[#0F2744]">{pharmacy.business_name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Display Name</dt>
            <dd className="mt-1 font-semibold text-[#0F2744]">{pharmacy.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Pharmacy Type</dt>
            <dd className="mt-1 font-semibold text-[#0D6E52]">
              {pharmacy.pharmacy_type === 'hospital' ? 'Hospital Pharmacy' : 'Retail Medical Store'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Licence Holder Name</dt>
            <dd className="mt-1 font-semibold text-[#0F2744]">{pharmacy.license_holder_name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Contact Number</dt>
            <dd className="mt-1 font-data font-semibold text-[#0F2744]">
              <a
                href={`tel:${pharmacy.phone.replace(/[^+\d]/g, '')}`}
                className="inline-flex items-center gap-1.5 hover:text-[#0D6E52] hover:underline"
              >
                <Phone className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
                {pharmacy.phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Public Email</dt>
            <dd className="mt-1 text-[#0F2744]">{pharmacy.email || 'Not published'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium text-slate-500">Premises Address</dt>
            <dd className="mt-1 text-[#0F2744]">
              {pharmacy.address_line}, {pharmacy.city}, {pharmacy.district}, {pharmacy.state} – {pharmacy.pincode}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Opening Hours</dt>
            <dd className="mt-1 text-[#0F2744]">{pharmacy.opening_hours}</dd>
          </div>
        </dl>
      </section>

      {/* Registered Pharmacist Section */}
      <section className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0F2744]">
            <UserCheck className="h-5 w-5 text-[#0D6E52]" aria-hidden="true" />
            <span>Registered Pharmacist</span>
          </h2>
          <span className="font-data text-xs text-slate-500">
            {pharmacists.length} published profile{pharmacists.length === 1 ? '' : 's'}
          </span>
        </div>

        {pharmacists.length === 0 ? (
          <div className="ui-card p-10 text-center">
            <UserCheck className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
            <h3 className="mt-3 font-display text-sm font-bold text-[#0F2744]">
              No public pharmacist profiles published
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              The pharmacy operator has not yet enabled any registered pharmacist profiles for public display.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {pharmacists.map((ph) => {
              const safePhoto =
                ph.photo_url && isSafePublicUrl(ph.photo_url, 'image') && !failedPhotos[ph.id];
              const initials = ph.full_name
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('');

              return (
                <article key={ph.id} className="ui-card overflow-hidden p-6">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    {safePhoto ? (
                      <img
                        src={ph.photo_url}
                        alt={ph.full_name}
                        onError={() => setFailedPhotos((prev) => ({ ...prev, [ph.id]: true }))}
                        className="h-24 w-24 shrink-0 rounded-2xl border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[#EBF5F2] font-display text-2xl font-bold text-[#0D6E52]">
                        {initials || 'RP'}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-[#0F2744]">
                          {ph.full_name}
                        </h3>
                        {ph.is_active && (
                          <span className="rounded-md bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6E52]">
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ph.qualification}</span>
                      </p>

                      <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="text-slate-500">Registration Number</dt>
                          <dd className="mt-0.5 font-data font-semibold text-[#0F2744]">
                            {ph.registration_number}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Registration Council</dt>
                          <dd className="mt-0.5 font-medium text-[#0F2744]">
                            {ph.registration_council}
                          </dd>
                        </div>
                        <div>
                          <dt className="flex items-center gap-1 text-slate-500">
                            <CalendarCheck className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
                            <span>Valid Until</span>
                          </dt>
                          <dd className="mt-0.5 font-data text-[#0F2744]">
                            {ph.registration_valid_until
                              ? formatDate(ph.registration_valid_until)
                              : 'Not specified'}
                          </dd>
                        </div>
                        <div>
                          <dt className="flex items-center gap-1 text-slate-500">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
                            <span>Record Status</span>
                          </dt>
                          <dd className="mt-0.5 text-slate-700">
                            {PHARMACIST_STATUS_MAP[ph.verification_status] ||
                              PHARMACIST_STATUS_MAP.self_declared}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  {ph.professional_details && (
                    <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-600">
                      {ph.professional_details}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Drug Licence Cards */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0F2744]">
            <FileBadge2 className="h-5 w-5 text-[#0D6E52]" aria-hidden="true" />
            <span>Drug Licence Records</span>
          </h2>
          <span className="font-data text-xs text-slate-500">
            Last updated {formatDateTime(pharmacy.updated_at)}
          </span>
        </div>

        {licenses.length === 0 ? (
          <div className="ui-card p-10 text-center">
            <FileBadge2 className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-display text-sm font-bold text-[#0F2744]">No drug licence published yet</p>
            <p className="mt-1 text-xs text-slate-500">
              The pharmacy operator has not yet published drug licence records on this portal.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {licenses.map((lic) => {
              const showDoc =
                settings.show_licence_docs_publicly &&
                lic.is_public_document &&
                lic.document_url &&
                isSafePublicUrl(lic.document_url, 'document');
              const isDataUrl = lic.document_url?.toLowerCase().startsWith('data:');

              return (
                <article key={lic.id} className="ui-card p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {lic.license_type}
                      </p>
                      <h3 className="mt-1 font-data text-lg font-bold text-[#0F2744]">
                        {lic.license_number}
                      </h3>
                    </div>
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {lic.is_current ? 'Current Record' : 'Historical'}
                    </span>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-slate-500">Licence Holder</dt>
                      <dd className="mt-0.5 font-semibold text-[#0F2744]">{lic.license_holder}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Issuing Authority</dt>
                      <dd className="mt-0.5 font-medium text-[#0F2744]">{lic.issuing_authority || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Issue Date</dt>
                      <dd className="mt-0.5 font-data text-[#0F2744]">{formatDate(lic.issue_date)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Validity / Retention Date</dt>
                      <dd className="mt-0.5 font-data text-[#0F2744]">
                        {lic.expiry_date ? formatDate(lic.expiry_date) : 'As per applicable rules'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500">Record Status</dt>
                      <dd className="mt-0.5 text-slate-700">
                        {STATUS_LABELS[lic.verification_status] || STATUS_LABELS.self_declared}
                      </dd>
                    </div>
                  </dl>

                  {showDoc ? (
                    <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                      <span className="truncate font-medium text-slate-700">
                        {lic.document_name || 'Licence Document'}
                      </span>
                      <a
                        href={lic.document_url}
                        target={isDataUrl ? undefined : '_blank'}
                        rel={isDataUrl ? undefined : 'noopener noreferrer'}
                        download={isDataUrl ? sanitizeDownloadFilename(lic.document_name, 'licence-document') : undefined}
                        className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-[#0D6E52] hover:underline"
                      >
                        {isDataUrl ? (
                          <>
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Download Copy
                          </>
                        ) : (
                          <>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Open Copy
                          </>
                        )}
                      </a>
                    </div>
                  ) : (
                    <p className="mt-4 text-[11px] text-slate-500">
                      Document copy is not enabled for public download.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
