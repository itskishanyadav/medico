import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Clock, FileBadge2, ShieldCheck, UserCheck } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { t } from '../../i18n/translations';
import { formatDateTime } from '../../lib/api';

export function AboutPage() {
  const { publicDetail, loadingDetail, lang } = useApp();
  const copy = t(lang);

  if (loadingDetail && !publicDetail) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  if (!publicDetail) {
    return (
      <div className="ui-card p-10 text-center text-sm text-slate-600">
        Pharmacy information is not available right now.
      </div>
    );
  }

  const { pharmacy, pharmacists, stock_summary } = publicDetail;

  return (
    <div>
      <PageHeader
        title="About Pharmacy"
        subtitle={`Background, service scope, and public transparency practices for ${pharmacy.name}.`}
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'About' }]}
        actions={
          <Link to="/pharmacy-details" className="ui-btn-secondary text-xs">
            <FileBadge2 className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
            <span>Pharmacy & Pharmacist</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="ui-card p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0D6E52]">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>{pharmacy.pharmacy_type === 'hospital' ? copy.hospitalLabel : copy.retailLabel}</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-[#0F2744]">
              {pharmacy.business_name}
            </h2>
            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-700">
              {pharmacy.about_text ||
                `${pharmacy.name} operates in ${pharmacy.city}, Uttar Pradesh, providing public visibility into its registered pharmacy details, supervising pharmacist information, and regularly updated medicine availability.`}
            </p>
          </section>

          <section className="ui-card p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[#0F2744]">Transparency Commitments</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-bold text-[#0F2744]">Accurate Public Records</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Drug licence references and registered pharmacist credentials are entered by the operator and flagged as self-declared records.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-bold text-[#0F2744]">Privacy Protection</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Internal supplier costs, private contact numbers, and internal compliance notes are kept strictly private inside the admin portal.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-bold text-[#0F2744]">Medicine Availability Updates</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Stock publication timestamps are recorded so patients know when availability counts were last refreshed.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-bold text-[#0F2744]">Pricing Clarity</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {pharmacy.pharmacy_type === 'hospital' ? copy.hospitalPriceNote : copy.retailPriceNote}
                </p>
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="ui-card p-6">
            <h3 className="font-display text-sm font-bold text-[#0F2744]">At a Glance</h3>
            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Type</dt>
                <dd className="font-semibold text-[#0F2744]">
                  {pharmacy.pharmacy_type === 'hospital' ? 'Hospital Pharmacy' : 'Retail Medical Store'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">City / District</dt>
                <dd className="font-semibold text-[#0F2744]">{pharmacy.city}, {pharmacy.district}</dd>
              </div>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Published Medicines</dt>
                <dd className="font-data font-semibold text-[#0D6E52]">{stock_summary.total_published}</dd>
              </div>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Pharmacists Listed</dt>
                <dd className="font-data font-semibold text-[#0D6E52]">{pharmacists.length}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <Clock className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
                  <span>{copy.openingHours}</span>
                </dt>
                <dd className="mt-1 font-medium text-[#0F2744]">{pharmacy.opening_hours}</dd>
              </div>
              <div className="pt-1">
                <dt className="text-slate-500">{copy.lastUpdated}</dt>
                <dd className="mt-0.5 font-data font-medium text-[#0F2744]">
                  {formatDateTime(pharmacy.last_stock_published_at)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs leading-relaxed text-amber-900">
            <p className="flex items-center gap-1.5 font-bold">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Important Notice</span>
            </p>
            <p className="mt-1.5">{copy.disclaimerBanner}</p>
          </div>

          <div className="flex flex-col gap-2">
            <Link to="/pharmacy-details" className="ui-btn-secondary justify-between text-xs">
              <span className="inline-flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
                Pharmacy & Pharmacist Details
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link to="/medicine-products" className="ui-btn-primary justify-between text-xs">
              <span>Browse Medicine Products</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
