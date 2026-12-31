import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../lib/api';

export function PrivacyPolicyPage() {
  const { publicDetail, loadingDetail } = useApp();

  if (loadingDetail && !publicDetail) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  const pharmacyName = publicDetail?.pharmacy.name || 'this pharmacy';
  const policyText = publicDetail?.settings.privacy_policy;

  return (
    <div>
      <PageHeader
        title="Privacy Policy"
        subtitle={`How ${pharmacyName} separates publicly disclosed pharmacy information from private operational records.`}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Privacy Policy' },
        ]}
        actions={
          <Link to="/terms" className="ui-btn-secondary text-xs">
            Terms & Conditions
          </Link>
        }
      />

      <div className="space-y-6">
        <section className="ui-card p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D6E52]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Operator Privacy Statement</span>
          </div>
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-700">
            {policyText ||
              `${pharmacyName} publishes only authorized pharmacy details, business contact information, registered pharmacist professional credentials, and medicine availability/price information. Personal staff phone numbers, private emails, supplier purchase costs, and internal compliance notes are never published on public pages.`}
          </p>
          {publicDetail?.settings.updated_at && (
            <p className="mt-5 font-data text-xs text-slate-500">
              Last updated: {formatDateTime(publicDetail.settings.updated_at)}
            </p>
          )}
        </section>

        <section className="ui-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
            <Lock className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#0F2744]">Public vs. Private Data Boundary</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="ui-th">Data Category</th>
                  <th className="ui-th">Public Portal</th>
                  <th className="ui-th">Admin Portal (Protected)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="ui-td font-semibold text-[#0F2744]">Pharmacy Business Details</td>
                  <td className="ui-td text-slate-600">Name, address, business phone, hours</td>
                  <td className="ui-td text-slate-600">Editable profile & settings</td>
                </tr>
                <tr>
                  <td className="ui-td font-semibold text-[#0F2744]">Drug Licence Records</td>
                  <td className="ui-td text-slate-600">Number, type, validity & approved copies only</td>
                  <td className="ui-td text-slate-600">Full history & internal notes</td>
                </tr>
                <tr>
                  <td className="ui-td font-semibold text-[#0F2744]">Registered Pharmacist</td>
                  <td className="ui-td text-slate-600">Name, reg. no., council, qualification</td>
                  <td className="ui-td text-slate-600">Private phone & email (managers only)</td>
                </tr>
                <tr>
                  <td className="ui-td font-semibold text-[#0F2744]">Medicine Inventory & Pricing</td>
                  <td className="ui-td text-slate-600">MRP, selling price, discount, published stock</td>
                  <td className="ui-td text-slate-600">Supplier purchase price, batch ledger</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
