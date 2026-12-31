import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  IndianRupee,
  PackageCheck,
  PackageX,
  Phone,
  Pill,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { t } from '../../i18n/translations';
import {
  apiRequest,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../../lib/api';
import { getMedicineProductImage } from '../../lib/productImages';
import type { PublicMedicineRow } from '../../types/models';

export function MedicineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { activeSlug, publicDetail, lang } = useApp();
  const copy = t(lang);

  const [medicine, setMedicine] = useState<PublicMedicineRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeSlug || !id) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiRequest<{ medicine: PublicMedicineRow }>(
      `/api/public/pharmacies/${encodeURIComponent(activeSlug)}/medicines/${encodeURIComponent(id)}`
    )
      .then((res) => {
        if (!cancelled) setMedicine(res.medicine);
      })
      .catch((err) => {
        if (!cancelled) {
          setMedicine(null);
          setError(err instanceof Error ? err.message : 'Medicine record not found.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSlug, id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-14 w-72 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  if (error || !medicine) {
    return (
      <div>
        <PageHeader
          title="Medicine Not Found"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Medicine Products', to: '/medicine-products' },
            { label: 'Details' },
          ]}
        />
        <div className="ui-card p-10 text-center">
          <Pill className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 font-display text-base font-bold text-[#0F2744]">
            This medicine is not currently published
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {error || 'It may have been archived or belongs to another pharmacy tenant.'}
          </p>
          <Link to="/medicine-products" className="ui-btn-primary mt-5 text-xs">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Medicine Products</span>
          </Link>
        </div>
      </div>
    );
  }

  const isHospital = publicDetail?.pharmacy.pharmacy_type === 'hospital';
  const showBatch = Boolean(publicDetail?.settings.show_batch_publicly && medicine.batch_number);
  const showExpiry = Boolean(publicDetail?.settings.show_expiry_publicly && medicine.expiry_date);
  const showPurchasePrice = Boolean(
    isHospital &&
      publicDetail?.settings.show_purchase_price_publicly &&
      medicine.purchase_price !== undefined &&
      medicine.purchase_price !== null
  );

  return (
    <div>
      <PageHeader
        title={medicine.medicine_name}
        subtitle={`${medicine.generic_name}${medicine.strength ? ` · ${medicine.strength}` : ''}${medicine.dosage_form ? ` · ${medicine.dosage_form}` : ''}`}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Medicine Products', to: '/medicine-products' },
          { label: medicine.medicine_name },
        ]}
        badge={
          medicine.stock_status === 'available' ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#F0FDF4] px-2.5 py-1 text-xs font-semibold text-[#15803D]">
              <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.available}
            </span>
          ) : medicine.stock_status === 'low_stock' ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
              {copy.lowStock}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#B91C1C]">
              <PackageX className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.outOfStock}
            </span>
          )
        }
        actions={
          <Link to="/medicine-products" className="ui-btn-secondary text-xs">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Products</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Specification Card */}
        <section className="ui-card overflow-hidden lg:col-span-2">
          <div className="aspect-[16/7] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
            <img
              src={getMedicineProductImage(medicine)}
              alt={medicine.medicine_name}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold text-[#0F2744]">Medicine Specification</h2>
          <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Brand Name</dt>
              <dd className="mt-1 font-semibold text-[#0F2744]">{medicine.brand_name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Generic Name</dt>
              <dd className="mt-1 font-semibold text-[#0F2744]">{medicine.generic_name || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Composition</dt>
              <dd className="mt-1 text-slate-800">{medicine.composition || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Manufacturer</dt>
              <dd className="mt-1 font-medium text-[#0F2744]">{medicine.manufacturer_name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Category</dt>
              <dd className="mt-1 font-medium text-[#0F2744]">{medicine.category_name || 'General'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Strength & Dosage Form</dt>
              <dd className="mt-1 text-slate-800">
                {[medicine.strength, medicine.dosage_form].filter(Boolean).join(' · ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Pack Size</dt>
              <dd className="mt-1 text-slate-800">{medicine.pack_size || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Item Classification</dt>
              <dd className="mt-1 capitalize text-slate-800">
                {medicine.item_kind === 'medical_device' ? 'Medical Device' : 'Medicine'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Available Quantity</dt>
              <dd className="mt-1 font-data text-base font-bold text-[#0D6E52]">
                {medicine.available_quantity} units
              </dd>
            </div>
            {showBatch && (
              <div>
                <dt className="text-xs font-medium text-slate-500">Current Batch</dt>
                <dd className="mt-1 font-data text-slate-800">{medicine.batch_number}</dd>
              </div>
            )}
            {showExpiry && (
              <div>
                <dt className="text-xs font-medium text-slate-500">Nearest Expiry Date</dt>
                <dd className="mt-1 font-data text-slate-800">{formatDate(medicine.expiry_date)}</dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Last Updated</dt>
              <dd className="mt-1 font-data text-xs text-slate-600">
                {formatDateTime(medicine.last_updated_at)}
              </dd>
            </div>
          </dl>
          </div>
        </section>

        {/* Pricing & Contact Side Column */}
        <aside className="space-y-4">
          <div className="ui-card p-6">
            <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#0F2744]">
              <IndianRupee className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
              <span>Price Information</span>
            </h2>
            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">MRP</dt>
                <dd className="font-data text-sm font-semibold text-[#0F2744]">
                  {formatCurrency(medicine.mrp)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Selling Price</dt>
                <dd className="font-data text-base font-bold text-[#0D6E52]">
                  {formatCurrency(medicine.selling_price)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Discount</dt>
                <dd className="font-data font-semibold text-[#15803D]">
                  {medicine.discount_percent !== null && medicine.discount_percent !== undefined
                    ? `${medicine.discount_percent.toFixed(1)}%`
                    : '—'}
                </dd>
              </div>
              {isHospital && (
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-500">Patient Selling Price</dt>
                  <dd className="font-data font-semibold text-[#0F2744]">
                    {formatCurrency(medicine.patient_selling_price ?? medicine.selling_price)}
                  </dd>
                </div>
              )}
              {showPurchasePrice && (
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-500">Purchase Price / PTR</dt>
                  <dd className="font-data font-semibold text-slate-700">
                    {formatCurrency(medicine.purchase_price)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between pt-1">
                <dt className="text-slate-500">Price Updated</dt>
                <dd className="font-data text-[11px] text-slate-600">
                  {formatDate(medicine.last_price_updated_at)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-relaxed text-amber-900">
            <p className="flex items-center gap-1.5 font-bold">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Prescription & Availability Notice</span>
            </p>
            <p className="mt-1">
              Stock counts reflect the latest published update. Please confirm availability and carry a valid prescription when visiting the counter.
            </p>
          </div>

          {publicDetail?.pharmacy.phone && (
            <a
              href={`tel:${publicDetail.pharmacy.phone.replace(/[^+\d]/g, '')}`}
              className="ui-btn-primary w-full justify-center text-xs"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Call Pharmacy ({publicDetail.pharmacy.phone})</span>
            </a>
          )}
        </aside>
      </div>
    </div>
  );
}
