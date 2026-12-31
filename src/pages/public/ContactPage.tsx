import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  QrCode,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { t } from '../../i18n/translations';
import { copyTextToClipboard, exportQrPosterPdf } from '../../lib/api';

export function ContactPage() {
  const { publicDetail, loadingDetail, lang } = useApp();
  const copy = t(lang);
  const [copied, setCopied] = useState(false);

  if (loadingDetail && !publicDetail) {
    return <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  if (!publicDetail) {
    return (
      <div className="ui-card p-10 text-center text-sm text-slate-600">
        Contact information is not available right now.
      </div>
    );
  }

  const { pharmacy, licenses, qr, qr_data_url } = publicDetail;
  const currentLicense = licenses[0];
  const fullAddress = `${pharmacy.address_line}, ${pharmacy.city}, ${pharmacy.district}, ${pharmacy.state} – ${pharmacy.pincode}`;
  const safePhone = pharmacy.phone.replace(/[^+\d]/g, '');
  const safeWhatsapp = (pharmacy.whatsapp_number || '').replace(/\D/g, '');
  const mapsUrl =
    pharmacy.latitude !== null && pharmacy.longitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${pharmacy.latitude},${pharmacy.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;
  const targetUrl = qr?.target_url || window.location.origin;

  async function handleCopy() {
    const ok = await copyTextToClipboard(targetUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleDownloadPng() {
    if (!qr_data_url) return;
    const a = document.createElement('a');
    a.href = qr_data_url;
    a.download = `${pharmacy.slug}-qr.png`;
    a.click();
  }

  function handleDownloadPdf() {
    if (!qr_data_url) return;
    exportQrPosterPdf({
      pharmacyName: pharmacy.name,
      pharmacyType: pharmacy.pharmacy_type === 'hospital' ? 'Hospital Pharmacy' : 'Retail Medical Store',
      licenseNumber: currentLicense?.license_number || 'Self-declared pending',
      address: fullAddress,
      phone: pharmacy.phone,
      targetUrl,
      qrDataUrl: qr_data_url,
    });
  }

  return (
    <div>
      <PageHeader
        title="Contact & Location"
        subtitle={`Reach ${pharmacy.name}, get directions, or scan the public counter QR code on your phone.`}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Contact' },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Contact Details */}
        <section className="ui-card space-y-6 p-6 sm:p-8 lg:col-span-7">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2744]">{pharmacy.name}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{pharmacy.business_name}</p>
          </div>

          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0D6E52]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Address</p>
                <p className="mt-0.5 text-[#0F2744]">{fullAddress}</p>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0D6E52] hover:underline"
                >
                  <span>{copy.openGoogleMaps}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0D6E52]">
                <Phone className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Phone</p>
                <a
                  href={`tel:${safePhone}`}
                  className="mt-0.5 inline-block font-data font-semibold text-[#0F2744] hover:text-[#0D6E52] hover:underline"
                >
                  {pharmacy.phone}
                </a>
              </div>
            </div>

            {safeWhatsapp && (
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0D6E52]">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">WhatsApp</p>
                  <a
                    href={`https://wa.me/${safeWhatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-[#0D6E52] hover:underline"
                  >
                    <span>{copy.whatsappChat}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            )}

            {pharmacy.email && (
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0D6E52]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Public Email</p>
                  <a
                    href={`mailto:${pharmacy.email}`}
                    className="mt-0.5 inline-block text-[#0F2744] hover:text-[#0D6E52] hover:underline"
                  >
                    {pharmacy.email}
                  </a>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0D6E52]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{copy.openingHours}</p>
                <p className="mt-0.5 text-[#0F2744]">{pharmacy.opening_hours}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            <strong className="text-[#0F2744]">Coordinates:</strong>{' '}
            {pharmacy.latitude !== null && pharmacy.longitude !== null
              ? `${pharmacy.latitude}, ${pharmacy.longitude}`
              : 'Address-based map lookup enabled'}
          </div>
        </section>

        {/* QR Code Card */}
        <aside className="ui-card flex flex-col items-center p-6 text-center sm:p-8 lg:col-span-5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6E52]">
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span>{copy.qrHeading}</span>
          </div>
          {qr_data_url ? (
            <div className="mt-5 rounded-2xl border-2 border-[#0D6E52]/30 bg-white p-3 shadow-xs">
              <img
                src={qr_data_url}
                alt={`QR code for ${pharmacy.name}`}
                className="h-48 w-48 object-contain"
              />
            </div>
          ) : (
            <div className="mt-5 flex h-48 w-48 items-center justify-center rounded-2xl border border-dashed border-slate-300 text-xs text-slate-400">
              QR unavailable
            </div>
          )}
          <p className="mt-4 max-w-xs break-all font-data text-[11px] text-slate-500">{targetUrl}</p>

          <div className="mt-5 grid w-full grid-cols-2 gap-2">
            <button type="button" onClick={handleDownloadPng} disabled={!qr_data_url} className="ui-btn-secondary justify-center text-xs">
              <Download className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span>{copy.downloadPng}</span>
            </button>
            <button type="button" onClick={handleDownloadPdf} disabled={!qr_data_url} className="ui-btn-secondary justify-center text-xs">
              <Download className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span>{copy.downloadPdf}</span>
            </button>
            <button type="button" onClick={() => window.print()} className="ui-btn-secondary justify-center text-xs">
              <Printer className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span>{copy.printQr}</span>
            </button>
            <button type="button" onClick={handleCopy} className="ui-btn-primary justify-center text-xs">
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{copied ? copy.copied : copy.copyUrl}</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
