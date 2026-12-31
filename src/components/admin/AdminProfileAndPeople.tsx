import React, { useEffect, useState } from 'react';
import { Pencil, Trash2, Upload, X } from 'lucide-react';
import { apiRequest, formatDate, isSafePublicUrl } from '../../lib/api';
import type { Pharmacist, Pharmacy, PharmacyLicense, VerificationStatus } from '../../types/models';

export function AdminProfileSection({
  pharmacy,
  token,
  canWrite,
  onSaved,
}: {
  pharmacy: Pharmacy;
  token: string;
  canWrite: boolean;
  onSaved: (updated: Pharmacy) => void;
}) {
  const [form, setForm] = useState(pharmacy);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setForm(pharmacy);
    setMsg(null);
  }, [pharmacy]);

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setMsg({ type: 'err', text: 'Only PNG, JPG, or WEBP logos are allowed.' });
      return;
    }
    if (file.size > 900_000) {
      setMsg({ type: 'err', text: 'Logo file must be under 900 KB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, logo_url: String(reader.result || '') }));
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await apiRequest<{ pharmacy: Pharmacy }>(
        `/api/admin/pharmacy/${pharmacy.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            name: form.name,
            business_name: form.business_name,
            pharmacy_type: form.pharmacy_type,
            logo_url: form.logo_url || '',
            address_line: form.address_line,
            city: form.city,
            district: form.district,
            pincode: form.pincode,
            latitude: form.latitude !== null && form.latitude !== undefined ? Number(form.latitude) : null,
            longitude: form.longitude !== null && form.longitude !== undefined ? Number(form.longitude) : null,
            phone: form.phone,
            whatsapp_number: form.whatsapp_number,
            email: form.email,
            opening_hours: form.opening_hours,
            license_holder_name: form.license_holder_name,
            about_text: form.about_text,
          }),
        },
        token
      );
      onSaved(res.pharmacy);
      setMsg({ type: 'ok', text: 'Pharmacy profile saved successfully.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="ui-card space-y-6 p-6 sm:p-8">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="font-display text-lg font-bold text-[#0F2744]">Pharmacy Profile Management</h2>
        <p className="mt-1 text-xs text-slate-500">
          Selecting Hospital Pharmacy enables medical device pricing and patient selling price transparency fields.
        </p>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-5 border-b border-slate-100 pb-6">
        {isSafePublicUrl(form.logo_url, 'image') ? (
          <img
            src={form.logo_url}
            alt="Logo preview"
            className="h-16 w-16 rounded-2xl border border-slate-200 bg-white object-contain p-1.5"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0F2744] font-display text-lg font-bold text-white">
            {form.name.slice(0, 2).toUpperCase()}
          </div>
        )}
        <div className="space-y-1.5">
          <label className="ui-btn-secondary min-h-[36px] cursor-pointer px-3.5 py-1.5 text-xs">
            <Upload className="h-3.5 w-3.5 text-[#0D6E52]" />
            <span>Upload Logo (PNG/JPG)</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="hidden" disabled={!canWrite} />
          </label>
          <p className="text-xs text-slate-500">
            Public slug: <span className="font-data font-medium text-slate-700">{pharmacy.slug}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="ui-label">Pharmacy Display Name</label>
          <input required disabled={!canWrite} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">Registered Business Name</label>
          <input required disabled={!canWrite} value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">Pharmacy Type</label>
          <select disabled={!canWrite} value={form.pharmacy_type} onChange={(e) => setForm({ ...form, pharmacy_type: e.target.value as 'retail' | 'hospital' })} className="ui-select">
            <option value="retail">Retail Medical Store</option>
            <option value="hospital">Hospital Pharmacy</option>
          </select>
        </div>
        <div>
          <label className="ui-label">Licence Holder Name</label>
          <input required disabled={!canWrite} value={form.license_holder_name} onChange={(e) => setForm({ ...form, license_holder_name: e.target.value })} className="ui-input" />
        </div>
        <div className="md:col-span-2">
          <label className="ui-label">Full Street Address</label>
          <input required disabled={!canWrite} value={form.address_line} onChange={(e) => setForm({ ...form, address_line: e.target.value })} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">City</label>
          <input required disabled={!canWrite} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="ui-input" />
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="ui-label">District</label>
            <input required disabled={!canWrite} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="ui-input" />
          </div>
          <div>
            <label className="ui-label">PIN Code</label>
            <input required disabled={!canWrite} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="ui-input font-data" />
          </div>
        </div>
        <div>
          <label className="ui-label">Contact Phone</label>
          <input required disabled={!canWrite} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="ui-input font-data" />
        </div>
        <div>
          <label className="ui-label">WhatsApp Number (with country code)</label>
          <input disabled={!canWrite} value={form.whatsapp_number} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} className="ui-input font-data" />
        </div>
        <div>
          <label className="ui-label">Public Email</label>
          <input type="email" disabled={!canWrite} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">Opening Hours</label>
          <input required disabled={!canWrite} value={form.opening_hours} onChange={(e) => setForm({ ...form, opening_hours: e.target.value })} className="ui-input" />
        </div>
        <div className="md:col-span-2">
          <label className="ui-label">About / Public Description</label>
          <textarea rows={3} disabled={!canWrite} value={form.about_text} onChange={(e) => setForm({ ...form, about_text: e.target.value })} className="ui-input" />
        </div>
      </div>

      {canWrite && (
        <div className="flex justify-end border-t border-slate-100 pt-5">
          <button type="submit" disabled={saving} className="ui-btn-primary px-6">
            {saving ? 'Saving...' : 'Save Pharmacy Profile'}
          </button>
        </div>
      )}
    </form>
  );
}

export function AdminLicensesSection({
  pharmacyId,
  token,
  canManage,
}: {
  pharmacyId: string;
  token: string;
  canManage: boolean;
}) {
  const [licenses, setLicenses] = useState<PharmacyLicense[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const emptyForm = {
    license_number: '',
    license_type: 'Retail Form 20 & 21',
    license_holder: '',
    issuing_authority: '',
    issue_date: '',
    expiry_date: '',
    document_name: '',
    document_url: '',
    is_public_document: false,
    verification_status: 'self_declared' as VerificationStatus,
    notes: '',
  };
  const [form, setForm] = useState(emptyForm);

  async function load() {
    const res = await apiRequest<{ licenses: PharmacyLicense[] }>(`/api/admin/pharmacy/${pharmacyId}/licenses`, {}, token);
    setLicenses(res.licenses);
  }

  useEffect(() => {
    setEditingId(null);
    setForm(emptyForm);
    setMsg(null);
    load().catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [pharmacyId, token]);

  function startEdit(l: PharmacyLicense) {
    setEditingId(l.id);
    setMsg(null);
    setForm({
      license_number: l.license_number,
      license_type: l.license_type,
      license_holder: l.license_holder,
      issuing_authority: l.issuing_authority,
      issue_date: l.issue_date,
      expiry_date: l.expiry_date || '',
      document_name: l.document_name || '',
      document_url: l.document_url || '',
      is_public_document: l.is_public_document,
      verification_status: l.verification_status,
      notes: l.notes || '',
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  function handleDocUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
      setMsg({ type: 'err', text: 'Upload PDF, PNG, or JPG document.' });
      return;
    }
    if (file.size > 1_200_000) {
      setMsg({ type: 'err', text: 'Document file must be under 1.2 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({ ...f, document_name: file.name, document_url: String(reader.result || '') }));
      setMsg(null);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const payload = { ...form, expiry_date: form.expiry_date || null };
      if (editingId) {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/licenses/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Drug licence updated successfully.' });
      } else {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/licenses`, {
          method: 'POST',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Drug licence added successfully.' });
      }
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save licence.' });
    }
  }

  async function handleDelete(id: string) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/licenses/${id}`, { method: 'DELETE' }, token);
      if (editingId === id) cancelEdit();
      setMsg({ type: 'ok', text: 'Drug licence archived.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to archive licence.' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="ui-card overflow-hidden">
        <div className="border-b border-slate-100 p-6">
          <h2 className="font-display text-lg font-bold text-[#0F2744]">Drug Licence Management</h2>
          <p className="mt-1 text-xs text-slate-600">
            Licences are never automatically marked government-verified. Track renewal reminders and control whether uploaded documents appear publicly.
          </p>
          {msg && (
            <div className={`mt-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="ui-th">Licence Number</th>
                <th className="ui-th">Type & Holder</th>
                <th className="ui-th">Issue / Expiry</th>
                <th className="ui-th">Public Doc</th>
                <th className="ui-th">Status</th>
                {canManage && <th className="ui-th text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {licenses.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">No drug licence entries recorded yet.</td></tr>
              ) : (
                licenses.map((l) => {
                  const daysLeft = l.expiry_date
                    ? Math.ceil((new Date(l.expiry_date).getTime() - Date.now()) / 86400000)
                    : null;
                  return (
                    <tr key={l.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="ui-td font-data text-xs font-semibold text-[#0F2744] whitespace-nowrap">{l.license_number}</td>
                      <td className="ui-td">
                        <div className="font-semibold text-slate-800">{l.license_type}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{l.license_holder} · {l.issuing_authority}</div>
                      </td>
                      <td className="ui-td font-data text-xs whitespace-nowrap">
                        <div className="text-slate-700">{formatDate(l.issue_date)}</div>
                        <div className={daysLeft !== null && daysLeft <= 60 ? 'font-semibold text-[#B91C1C]' : 'text-slate-500'}>
                          Exp: {formatDate(l.expiry_date)} {daysLeft !== null && daysLeft <= 60 ? `(${daysLeft}d)` : ''}
                        </div>
                      </td>
                      <td className="ui-td text-xs font-medium text-slate-600">
                        {l.is_public_document ? 'Approved' : 'Private'}
                      </td>
                      <td className="ui-td text-xs font-semibold text-[#B45309] capitalize">
                        {l.verification_status.replace(/_/g, ' ')}
                      </td>
                      {canManage && (
                        <td className="ui-td text-right whitespace-nowrap">
                          <button type="button" onClick={() => startEdit(l)} className="mr-1 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0F2744]" aria-label="Edit licence">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => handleDelete(l.id)} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700" aria-label="Archive licence">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {canManage && (
        <form onSubmit={handleSubmit} className="ui-card space-y-5 p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0F2744]">
              {editingId ? 'Edit Drug Licence Record' : 'Add Drug Licence Record'}
            </h3>
            {editingId && (
              <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="ui-label">Licence Number</label>
              <input required placeholder="UP-LKO-..." value={form.license_number} onChange={(e) => setForm({ ...form, license_number: e.target.value })} className="ui-input font-data" />
            </div>
            <div>
              <label className="ui-label">Licence Type</label>
              <input required placeholder="Retail Form 20 & 21" value={form.license_type} onChange={(e) => setForm({ ...form, license_type: e.target.value })} className="ui-input" />
            </div>
            <div>
              <label className="ui-label">Licence Holder Name</label>
              <input required placeholder="Full holder name" value={form.license_holder} onChange={(e) => setForm({ ...form, license_holder: e.target.value })} className="ui-input" />
            </div>
            <div>
              <label className="ui-label">Issuing Authority</label>
              <input required placeholder="Assistant Commissioner (Drugs)" value={form.issuing_authority} onChange={(e) => setForm({ ...form, issuing_authority: e.target.value })} className="ui-input" />
            </div>
            <div>
              <label className="ui-label">Issue Date</label>
              <input required type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} className="ui-input font-data" />
            </div>
            <div>
              <label className="ui-label">Expiry Date (Optional)</label>
              <input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="ui-input font-data" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4">
            <label className="ui-btn-secondary min-h-[38px] cursor-pointer px-3.5 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5 text-[#0D6E52]" />
              <span>{form.document_name || 'Attach Licence Copy (PDF/Image)'}</span>
              <input type="file" accept="application/pdf,image/png,image/jpeg" onChange={handleDocUpload} className="hidden" />
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={form.is_public_document} onChange={(e) => setForm({ ...form, is_public_document: e.target.checked })} className="h-4 w-4 rounded accent-[#0D6E52]" />
              <span>Approve document for public display</span>
            </label>
            <select value={form.verification_status} onChange={(e) => setForm({ ...form, verification_status: e.target.value as VerificationStatus })} className="ui-select w-auto py-1.5 text-xs">
              <option value="self_declared">Self-declared</option>
              <option value="pending_review">Pending review</option>
              <option value="user_marked_verified">Operator-marked verified</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            {editingId && (
              <button type="button" onClick={cancelEdit} className="ui-btn-secondary text-xs">Cancel</button>
            )}
            <button type="submit" className="ui-btn-primary text-xs">
              {editingId ? 'Update Licence Record' : 'Save Licence Record'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function AdminPharmacistsSection({
  pharmacyId,
  token,
  canManage,
}: {
  pharmacyId: string;
  token: string;
  canManage: boolean;
}) {
  const [list, setList] = useState<Pharmacist[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const emptyForm = {
    full_name: '',
    registration_number: '',
    registration_council: 'Uttar Pradesh Pharmacy Council',
    qualification: 'B.Pharm',
    registration_valid_until: '',
    professional_details: '',
    private_phone: '',
    private_email: '',
    is_public: true,
    verification_status: 'self_declared' as VerificationStatus,
  };
  const [form, setForm] = useState(emptyForm);

  async function load() {
    const res = await apiRequest<{ pharmacists: Pharmacist[] }>(`/api/admin/pharmacy/${pharmacyId}/pharmacists`, {}, token);
    setList(res.pharmacists);
  }

  useEffect(() => {
    setEditingId(null);
    setForm(emptyForm);
    setMsg(null);
    load().catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [pharmacyId, token]);

  function startEdit(p: Pharmacist) {
    setEditingId(p.id);
    setMsg(null);
    setForm({
      full_name: p.full_name,
      registration_number: p.registration_number,
      registration_council: p.registration_council,
      qualification: p.qualification,
      registration_valid_until: p.registration_valid_until || '',
      professional_details: p.professional_details || '',
      private_phone: p.private_phone || '',
      private_email: p.private_email || '',
      is_public: p.is_public,
      verification_status: p.verification_status,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const payload = { ...form, registration_valid_until: form.registration_valid_until || null };
      if (editingId) {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/pharmacists/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Pharmacist record updated.' });
      } else {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/pharmacists`, {
          method: 'POST',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Pharmacist record added.' });
      }
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save pharmacist.' });
    }
  }

  async function togglePublic(p: Pharmacist) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/pharmacists/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_public: !p.is_public }),
      }, token);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update visibility.' });
    }
  }

  async function handleDelete(id: string) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/pharmacists/${id}`, { method: 'DELETE' }, token);
      if (editingId === id) cancelEdit();
      setMsg({ type: 'ok', text: 'Pharmacist record removed.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to remove pharmacist.' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="ui-card overflow-hidden">
        <div className="border-b border-slate-100 p-6">
          <h2 className="font-display text-lg font-bold text-[#0F2744]">Pharmacist Management</h2>
          <p className="mt-1 text-xs text-slate-600">
            Private mobile numbers and emails are visible only inside the authenticated admin console.
          </p>
          {msg && (
            <div className={`mt-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="ui-th">Name & Qualification</th>
                <th className="ui-th">Registration</th>
                {canManage && <th className="ui-th">Private Contact</th>}
                <th className="ui-th">Public Profile</th>
                <th className="ui-th">Status</th>
                {canManage && <th className="ui-th text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.length === 0 ? (
                <tr><td colSpan={canManage ? 6 : 4} className="px-4 py-10 text-center text-sm text-slate-500">No pharmacist records added yet.</td></tr>
              ) : (
                list.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="ui-td">
                      <div className="font-semibold text-[#0F2744]">{p.full_name}</div>
                      <div className="text-xs text-slate-500">{p.qualification}</div>
                    </td>
                    <td className="ui-td">
                      <div className="font-data text-xs font-semibold text-slate-800">{p.registration_number}</div>
                      <div className="text-xs text-slate-500">{p.registration_council}</div>
                    </td>
                    {canManage && (
                      <td className="ui-td text-xs text-slate-600">
                        <div className="font-data">{p.private_phone || '—'}</div>
                        <div>{p.private_email || '—'}</div>
                      </td>
                    )}
                    <td className="ui-td text-xs">
                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => togglePublic(p)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            p.is_public ? 'bg-[#F0FDF4] text-[#15803D] hover:bg-emerald-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {p.is_public ? 'Published' : 'Hidden'}
                        </button>
                      ) : (
                        <span className="font-medium">{p.is_public ? 'Published' : 'Hidden'}</span>
                      )}
                    </td>
                    <td className="ui-td text-xs font-semibold text-[#B45309] capitalize">
                      {p.verification_status.replace(/_/g, ' ')}
                    </td>
                    {canManage && (
                      <td className="ui-td text-right whitespace-nowrap">
                        <button type="button" onClick={() => startEdit(p)} className="mr-1 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0F2744]" aria-label="Edit pharmacist">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => handleDelete(p.id)} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700" aria-label="Remove pharmacist">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {canManage && (
        <form onSubmit={handleSubmit} className="ui-card space-y-5 p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0F2744]">
              {editingId ? 'Edit Registered Pharmacist' : 'Add Registered Pharmacist'}
            </h3>
            {editingId && (
              <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="ui-label">Full Name</label>
              <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="ui-input" />
            </div>
            <div>
              <label className="ui-label">Registration Number</label>
              <input required placeholder="UPPC-..." value={form.registration_number} onChange={(e) => setForm({ ...form, registration_number: e.target.value })} className="ui-input font-data" />
            </div>
            <div>
              <label className="ui-label">Registration Council</label>
              <input required value={form.registration_council} onChange={(e) => setForm({ ...form, registration_council: e.target.value })} className="ui-input" />
            </div>
            <div>
              <label className="ui-label">Qualification</label>
              <input required placeholder="B.Pharm / D.Pharm" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="ui-input" />
            </div>
            <div>
              <label className="ui-label">Private Phone (Admin Only)</label>
              <input placeholder="+91 ..." value={form.private_phone} onChange={(e) => setForm({ ...form, private_phone: e.target.value })} className="ui-input font-data" />
            </div>
            <div>
              <label className="ui-label">Private Email (Admin Only)</label>
              <input type="email" placeholder="email@domain.com" value={form.private_email} onChange={(e) => setForm({ ...form, private_email: e.target.value })} className="ui-input" />
            </div>
            <div>
              <label className="ui-label">Registration Valid Until</label>
              <input type="date" value={form.registration_valid_until} onChange={(e) => setForm({ ...form, registration_valid_until: e.target.value })} className="ui-input font-data" />
            </div>
            <div className="md:col-span-2">
              <label className="ui-label">Professional Details / Role</label>
              <input placeholder="Supervising pharmacist, dispensing safety..." value={form.professional_details} onChange={(e) => setForm({ ...form, professional_details: e.target.value })} className="ui-input" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })} className="h-4 w-4 rounded accent-[#0D6E52]" />
                <span>Show public profile (private contacts stay hidden)</span>
              </label>
              <select value={form.verification_status} onChange={(e) => setForm({ ...form, verification_status: e.target.value as VerificationStatus })} className="ui-select w-auto py-1.5 text-xs">
                <option value="self_declared">Self-declared</option>
                <option value="pending_review">Pending review</option>
                <option value="user_marked_verified">Operator-marked verified</option>
              </select>
            </div>
            <div className="flex gap-2">
              {editingId && (
                <button type="button" onClick={cancelEdit} className="ui-btn-secondary text-xs">Cancel</button>
              )}
              <button type="submit" className="ui-btn-primary text-xs">
                {editingId ? 'Update Pharmacist' : 'Add Pharmacist'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
