import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Save } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import type { Manufacturer, Medicine, MedicineCategory } from '../../types/models';

export function AdminAddMedicinePage() {
  const { activeAdminPharmacy, authToken, can } = useApp();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<MedicineCategory[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [newCat, setNewCat] = useState('');
  const [newMfg, setNewMfg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState({
    medicine_name: '',
    brand_name: '',
    generic_name: '',
    category_id: '',
    manufacturer_id: '',
    composition: '',
    strength: '',
    dosage_form: 'Tablet',
    pack_size: '',
    item_kind: 'medicine' as 'medicine' | 'medical_device',
    reorder_level: 15,
    is_published: true,
    // Optional opening stock
    initial_qty: '',
    batch_number: '',
    expiry_date: '',
    // Optional opening price
    purchase_price: '',
    mrp: '',
    selling_price: '',
    patient_selling_price: '',
  });

  const canManageMedicine = can('medicine:manage');
  const canManageInventory = can('inventory:manage');
  const canManagePrice = can('price:manage');

  useEffect(() => {
    if (!activeAdminPharmacy?.id || !authToken) return;
    apiRequest<{ categories: MedicineCategory[]; manufacturers: Manufacturer[] }>(
      `/api/admin/pharmacy/${activeAdminPharmacy.id}/catalog`,
      {},
      authToken
    )
      .then((res) => {
        setCategories(res.categories);
        setManufacturers(res.manufacturers);
      })
      .catch(() => {});
  }, [activeAdminPharmacy?.id, authToken]);

  if (!activeAdminPharmacy || !authToken) return null;

  async function addCategory() {
    if (!newCat.trim() || !activeAdminPharmacy) return;
    setError('');
    try {
      const res = await apiRequest<{ category: MedicineCategory }>(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/categories`,
        { method: 'POST', body: JSON.stringify({ name: newCat.trim() }) },
        authToken
      );
      setCategories((prev) => [...prev, res.category]);
      setForm((f) => ({ ...f, category_id: res.category.id }));
      setNewCat('');
      setNotice('Category added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add category.');
    }
  }

  async function addManufacturer() {
    if (!newMfg.trim() || !activeAdminPharmacy) return;
    setError('');
    try {
      const res = await apiRequest<{ manufacturer: Manufacturer }>(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/manufacturers`,
        { method: 'POST', body: JSON.stringify({ name: newMfg.trim() }) },
        authToken
      );
      setManufacturers((prev) => [...prev, res.manufacturer]);
      setForm((f) => ({ ...f, manufacturer_id: res.manufacturer.id }));
      setNewMfg('');
      setNotice('Manufacturer added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add manufacturer.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAdminPharmacy) return;
    setError('');
    setNotice('');

    const hasOpeningStock = form.initial_qty !== '' && Number(form.initial_qty) > 0;
    if (hasOpeningStock && (!form.batch_number.trim() || !form.expiry_date)) {
      setError('To record opening stock, please enter both Batch Number and Expiry Date.');
      return;
    }

    const hasOpeningPrice = form.mrp !== '' || form.selling_price !== '';
    if (hasOpeningPrice) {
      const mrp = Number(form.mrp);
      const sp = Number(form.selling_price);
      if (!(mrp > 0) || !(sp > 0)) {
        setError('Both MRP and Selling Price must be positive numbers.');
        return;
      }
      if (sp > mrp) {
        setError('Selling price cannot exceed MRP.');
        return;
      }
      if (form.patient_selling_price !== '' && Number(form.patient_selling_price) > mrp) {
        setError('Patient selling price cannot exceed MRP.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const created = await apiRequest<{ medicine: Medicine }>(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/medicines`,
        {
          method: 'POST',
          body: JSON.stringify({
            medicine_name: form.medicine_name.trim(),
            brand_name: form.brand_name.trim(),
            generic_name: form.generic_name.trim(),
            category_id: form.category_id || null,
            manufacturer_id: form.manufacturer_id || null,
            composition: form.composition.trim(),
            strength: form.strength.trim(),
            dosage_form: form.dosage_form.trim(),
            pack_size: form.pack_size.trim(),
            item_kind: form.item_kind,
            reorder_level: Number(form.reorder_level),
            is_published: form.is_published,
          }),
        },
        authToken
      );

      const medId = created.medicine.id;
      const followUpErrors: string[] = [];

      if (hasOpeningStock && canManageInventory) {
        try {
          await apiRequest(
            `/api/admin/pharmacy/${activeAdminPharmacy.id}/batches/movement`,
            {
              method: 'POST',
              body: JSON.stringify({
                medicine_id: medId,
                batch_number: form.batch_number.trim(),
                expiry_date: form.expiry_date,
                transaction_type: 'stock_in',
                quantity: Number(form.initial_qty),
                reason: 'Opening stock entry',
              }),
            },
            authToken
          );
        } catch (err) {
          followUpErrors.push(err instanceof Error ? err.message : 'Opening stock failed');
        }
      }

      if (hasOpeningPrice && canManagePrice) {
        try {
          await apiRequest(
            `/api/admin/pharmacy/${activeAdminPharmacy.id}/prices`,
            {
              method: 'POST',
              body: JSON.stringify({
                medicine_id: medId,
                purchase_price: form.purchase_price !== '' ? Number(form.purchase_price) : 0,
                mrp: Number(form.mrp),
                selling_price: Number(form.selling_price),
                patient_selling_price:
                  form.patient_selling_price !== '' ? Number(form.patient_selling_price) : null,
                effective_date: new Date().toISOString().slice(0, 10),
              }),
            },
            authToken
          );
        } catch (err) {
          followUpErrors.push(err instanceof Error ? err.message : 'Opening price failed');
        }
      }

      if (followUpErrors.length > 0) {
        setError(`Medicine created, but follow-up step failed: ${followUpErrors.join('; ')}`);
        return;
      }

      navigate('/admin/medicines', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save medicine.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Add New Medicine"
        subtitle={`Register a new medicine or medical device in ${activeAdminPharmacy.name}'s catalog with optional opening batch and pricing.`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Medicines', to: '/admin/medicines' },
          { label: 'Add New Medicine' },
        ]}
        actions={
          <Link to="/admin/medicines" className="ui-btn-secondary text-xs">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Medicines</span>
          </Link>
        }
      />

      {!canManageMedicine ? (
        <div className="ui-card p-8 text-center text-sm text-slate-600">
          Your role does not have permission to add new medicines.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {notice}
            </div>
          )}

          {/* Section 1: Medicine Identity */}
          <section className="ui-card p-6">
            <h2 className="font-display text-base font-bold text-[#0F2744]">1. Medicine Identity</h2>
            <p className="mt-0.5 text-xs text-slate-500">Required fields are used for public stock search and transparency listing.</p>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="ui-label">Medicine Name *</label>
                <input
                  required
                  minLength={2}
                  value={form.medicine_name}
                  onChange={(e) => setForm({ ...form, medicine_name: e.target.value })}
                  placeholder="e.g. Paracetamol 650mg"
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Brand Name *</label>
                <input
                  required
                  value={form.brand_name}
                  onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                  placeholder="e.g. Dolo 650"
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Generic Name *</label>
                <input
                  required
                  value={form.generic_name}
                  onChange={(e) => setForm({ ...form, generic_name: e.target.value })}
                  placeholder="e.g. Paracetamol"
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Category</label>
                <select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="ui-select"
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <div className="mt-2 flex gap-1.5">
                  <input
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    placeholder="New category..."
                    className="ui-input py-1.5 text-xs"
                  />
                  <button type="button" onClick={addCategory} className="ui-btn-secondary px-2.5 py-1.5 text-xs">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div>
                <label className="ui-label">Manufacturer</label>
                <select
                  value={form.manufacturer_id}
                  onChange={(e) => setForm({ ...form, manufacturer_id: e.target.value })}
                  className="ui-select"
                >
                  <option value="">Select Manufacturer</option>
                  {manufacturers.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <div className="mt-2 flex gap-1.5">
                  <input
                    value={newMfg}
                    onChange={(e) => setNewMfg(e.target.value)}
                    placeholder="New manufacturer..."
                    className="ui-input py-1.5 text-xs"
                  />
                  <button type="button" onClick={addManufacturer} className="ui-btn-secondary px-2.5 py-1.5 text-xs">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div>
                <label className="ui-label">Item Kind</label>
                <select
                  value={form.item_kind}
                  onChange={(e) => setForm({ ...form, item_kind: e.target.value as 'medicine' | 'medical_device' })}
                  className="ui-select"
                >
                  <option value="medicine">Medicine</option>
                  <option value="medical_device">Medical Device</option>
                </select>
              </div>
            </div>
          </section>

          {/* Section 2: Formulation & Visibility */}
          <section className="ui-card p-6">
            <h2 className="font-display text-base font-bold text-[#0F2744]">2. Formulation & Reorder Settings</h2>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="md:col-span-2">
                <label className="ui-label">Composition</label>
                <input
                  value={form.composition}
                  onChange={(e) => setForm({ ...form, composition: e.target.value })}
                  placeholder="e.g. Paracetamol IP 650 mg"
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Strength</label>
                <input
                  value={form.strength}
                  onChange={(e) => setForm({ ...form, strength: e.target.value })}
                  placeholder="e.g. 650 mg"
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Dosage Form</label>
                <input
                  value={form.dosage_form}
                  onChange={(e) => setForm({ ...form, dosage_form: e.target.value })}
                  placeholder="Tablet / Syrup / Injection"
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Pack Size</label>
                <input
                  value={form.pack_size}
                  onChange={(e) => setForm({ ...form, pack_size: e.target.value })}
                  placeholder="e.g. Strip of 15 tablets"
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Low-Stock Reorder Level</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={form.reorder_level}
                  onChange={(e) => setForm({ ...form, reorder_level: Number(e.target.value) })}
                  className="ui-input font-data"
                />
              </div>
              <div className="flex items-end md:col-span-2">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 accent-[#0D6E52]"
                  />
                  <span>Publish this medicine on the public availability portal</span>
                </label>
              </div>
            </div>
          </section>

          {/* Section 3: Optional Opening Batch */}
          {canManageInventory && (
            <section className="ui-card p-6">
              <h2 className="font-display text-base font-bold text-[#0F2744]">3. Opening Batch & Stock (Optional)</h2>
              <p className="mt-0.5 text-xs text-slate-500">Leave blank if you want to add stock batches later from Inventory Management.</p>
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="ui-label">Batch Number</label>
                  <input
                    value={form.batch_number}
                    onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
                    placeholder="e.g. B-2026-01"
                    className="ui-input font-data"
                  />
                </div>
                <div>
                  <label className="ui-label">Expiry Date</label>
                  <input
                    type="date"
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="ui-input font-data"
                  />
                </div>
                <div>
                  <label className="ui-label">Opening Quantity</label>
                  <input
                    type="number"
                    min={1}
                    value={form.initial_qty}
                    onChange={(e) => setForm({ ...form, initial_qty: e.target.value })}
                    placeholder="e.g. 50"
                    className="ui-input font-data"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Section 4: Optional Opening Price */}
          {canManagePrice && (
            <section className="ui-card p-6">
              <h2 className="font-display text-base font-bold text-[#0F2744]">4. Opening Price (Optional)</h2>
              <p className="mt-0.5 text-xs text-slate-500">Selling price cannot exceed MRP. Purchase cost remains private for retail medical stores.</p>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="ui-label">Purchase Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.purchase_price}
                    onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                    placeholder="0.00"
                    className="ui-input font-data"
                  />
                </div>
                <div>
                  <label className="ui-label">MRP (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    placeholder="0.00"
                    className="ui-input font-data"
                  />
                </div>
                <div>
                  <label className="ui-label">Selling Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.selling_price}
                    onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                    placeholder="0.00"
                    className="ui-input font-data"
                  />
                </div>
                {activeAdminPharmacy.pharmacy_type === 'hospital' && (
                  <div>
                    <label className="ui-label">Patient Selling Price (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.patient_selling_price}
                      onChange={(e) => setForm({ ...form, patient_selling_price: e.target.value })}
                      placeholder="0.00"
                      className="ui-input font-data"
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <Link to="/admin/medicines" className="ui-btn-secondary text-xs">
              Cancel
            </Link>
            <button type="submit" disabled={submitting} className="ui-btn-primary text-xs">
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Saving Medicine...' : 'Save Medicine'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
