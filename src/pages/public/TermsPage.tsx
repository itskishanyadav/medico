import { Link } from 'react-router-dom';
import { FileText, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../lib/api';

export function TermsPage() {
  const { publicDetail, loadingDetail } = useApp();

  if (loadingDetail && !publicDetail) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  const pharmacyName = publicDetail?.pharmacy.name || 'this pharmacy';
  const termsText = publicDetail?.settings.terms_conditions;

  return (
    <div>
      <PageHeader
        title="Terms & Conditions"
        subtitle={`Usage terms and transparency disclaimer for ${pharmacyName}'s public information portal.`}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Terms & Conditions' },
        ]}
        actions={
          <Link to="/privacy-policy" className="ui-btn-secondary text-xs">
            Privacy Policy
          </Link>
        }
      />

      <div className="space-y-6">
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            This website is a public transparency and medicine stock information portal—it is not an e-commerce store and does not process online prescription medicine orders or issue government approvals.
          </p>
        </div>

        <section className="ui-card p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D6E52]">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Terms of Use</span>
          </div>
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-700">
            {termsText ||
              `1. Information on this portal is maintained by ${pharmacyName} for patient convenience and transparency.\n2. Medicine availability counts reflect the most recent published stock update and may change during dispensing hours.\n3. Prescription medicines are dispensed strictly against a valid prescription under the supervision of a registered pharmacist.\n4. Drug licence numbers and pharmacist registration details shown here are self-declared records unless independently verified with the relevant statutory authority.`}
          </p>
          {publicDetail?.settings.updated_at && (
            <p className="mt-5 font-data text-xs text-slate-500">
              Last updated: {formatDateTime(publicDetail.settings.updated_at)}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
