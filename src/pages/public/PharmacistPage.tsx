import { useState } from 'react';
import { Award, CalendarCheck, ShieldCheck, UserCheck } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { formatDate, isSafePublicUrl } from '../../lib/api';

const STATUS_MAP: Record<string, string> = {
  self_declared: 'Self-declared by pharmacy',
  pending_review: 'Pending review',
  user_marked_verified: 'Marked verified by operator',
};

export function PharmacistPage() {
  const { publicDetail, loadingDetail } = useApp();
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  if (loadingDetail && !publicDetail) {
    return (
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-56 animate-pulse rounded-2xl bg-slate-200/70" />
        ))}
      </div>
    );
  }

  const pharmacists = publicDetail?.pharmacists || [];

  return (
    <div>
      <PageHeader
        title="Registered Pharmacist Profile"
        subtitle="Authorized professional details of registered pharmacists supervising dispensing at this pharmacy. Personal phone numbers and emails are kept private."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Pharmacist' },
        ]}
      />

      {pharmacists.length === 0 ? (
        <div className="ui-card p-12 text-center">
          <UserCheck className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 font-display text-base font-bold text-[#0F2744]">
            No public pharmacist profiles published
          </h2>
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
                      <h2 className="font-display text-lg font-bold text-[#0F2744]">
                        {ph.full_name}
                      </h2>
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
                          <span>Registration Valid Until</span>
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
                          {STATUS_MAP[ph.verification_status] || STATUS_MAP.self_declared}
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
    </div>
  );
}
