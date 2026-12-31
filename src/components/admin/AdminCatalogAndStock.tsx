import React, { useEffect, useState } from 'react';
import { Download, Pencil, Search, Trash2, Upload, X } from 'lucide-react';
import { apiRequest, exportRowsToExcel, formatCurrency, formatDate, formatDateTime, parseSpreadsheetRows } from '../../lib/api';
import type {
  EnrichedMedicineAdmin,
  InventoryTransaction,
  Manufacturer,
  MedicineBatch,
  MedicineCategory,
  MedicinePrice,
  PharmacyType,
} from '../../types/models';

export function AdminMedicinesSection({
  pharmacyId,
  pharmacyType,
  token,
  canManage,
}: {
  pharmacyId: string;
  pharmacyType: PharmacyType;
  token: string;
  canManage: boolean;
}) {
  const [medicines, setMedicines] = useState<EnrichedMedicineAdmin[]>([]);
  const [categories, setCategories] = useState<MedicineCategory[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newCat, setNewCat] = useState('');
  const [newMfg, setNewMfg] = useState('');
  const emptyForm = {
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
  };
  const [form, setForm] = useState(emptyForm);

  async function load() {
    const [mRes, cRes] = await Promise.all([
      apiRequest<{ medicines: EnrichedMedicineAdmin[] }>(`/api/admin/pharmacy/${pharmacyId}/medicines`, {}, token),
      apiRequest<{ categories: MedicineCategory[]; manufacturers: Manufacturer[] }>(`/api/admin/pharmacy/${pharmacyId}/catalog`, {}, token),
    ]);
    setMedicines(mRes.medicines);
    setCategories(cRes.categories);
    setManufacturers(cRes.manufacturers);
  }

  useEffect(() => {
    setEditingId(null);
    setForm(emptyForm);
    setMsg(null);
    load().catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [pharmacyId, token]);

  function startEdit(m: EnrichedMedicineAdmin) {
    setEditingId(m.id);
    setMsg(null);
    setForm({
      medicine_name: m.medicine_name,
      brand_name: m.brand_name,
      generic_name: m.generic_name,
      category_id: m.category_id || '',
      manufacturer_id: m.manufacturer_id || '',
      composition: m.composition || '',
      strength: m.strength || '',
      dosage_form: m.dosage_form || 'Tablet',
      pack_size: m.pack_size || '',
      item_kind: m.item_kind,
      reorder_level: m.reorder_level,
      is_published: m.is_published,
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
      const payload = {
        ...form,
        category_id: form.category_id || null,
        manufacturer_id: form.manufacturer_id || null,
        reorder_level: Number(form.reorder_level),
      };
      if (editingId) {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/medicines/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Medicine updated successfully.' });
      } else {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/medicines`, {
          method: 'POST',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Medicine added to master catalog.' });
      }
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save medicine.' });
    }
  }

  async function handleBulkUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);
    try {
      const rawRows = await parseSpreadsheetRows(file);
      const toOptNum = (v: unknown): number | undefined => {
        if (v === '' || v === null || v === undefined) return undefined;
        const n = Number(v);
        return Number.isFinite(n) ? n : undefined;
      };
      const rows = rawRows
        .map((r) => ({
          medicine_name: String(r.medicine_name || r.Medicine || r.Name || '').trim(),
          brand_name: String(r.brand_name || r.Brand || '').trim() || undefined,
          generic_name: String(r.generic_name || r.Generic || '').trim() || undefined,
          category: String(r.category || r.Category || '').trim() || undefined,
          manufacturer: String(r.manufacturer || r.Manufacturer || '').trim() || undefined,
          composition: String(r.composition || r.Composition || '').trim() || undefined,
          strength: String(r.strength || r.Strength || '').trim() || undefined,
          dosage_form: String(r.dosage_form || r.Form || 'Tablet').trim(),
          pack_size: String(r.pack_size || r.Pack || '').trim() || undefined,
          reorder_level: toOptNum(r.reorder_level),
          quantity: toOptNum(r.quantity),
          batch_number:
            r.batch_number !== '' && r.batch_number !== null && r.batch_number !== undefined
              ? String(r.batch_number).trim()
              : undefined,
          expiry_date:
            r.expiry_date !== '' && r.expiry_date !== null && r.expiry_date !== undefined
              ? (typeof r.expiry_date === 'number' ? r.expiry_date : String(r.expiry_date).trim())
              : undefined,
          mrp: toOptNum(r.mrp),
          selling_price: toOptNum(r.selling_price),
          purchase_price: toOptNum(r.purchase_price),
        }))
        .filter((r) => r.medicine_name.length >= 2);
      if (rows.length === 0) {
        setMsg({ type: 'err', text: 'No valid rows found. Include a "medicine_name" or "Medicine" column.' });
        return;
      }
      const res = await apiRequest<{ importedCount: number }>(`/api/admin/pharmacy/${pharmacyId}/medicines/bulk-import`, {
        method: 'POST',
        body: JSON.stringify({ rows }),
      }, token);
      setMsg({ type: 'ok', text: `Successfully imported ${res.importedCount} medicine rows.` });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Bulk import failed.' });
    } finally {
      e.target.value = '';
    }
  }

  async function addCategory() {
    if (!newCat.trim()) return;
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/categories`, { method: 'POST', body: JSON.stringify({ name: newCat.trim() }) }, token);
      setNewCat('');
      setMsg({ type: 'ok', text: 'Category added.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to add category.' });
    }
  }

  async function addManufacturer() {
    if (!newMfg.trim()) return;
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/manufacturers`, { method: 'POST', body: JSON.stringify({ name: newMfg.trim() }) }, token);
      setNewMfg('');
      setMsg({ type: 'ok', text: 'Manufacturer added.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to add manufacturer.' });
    }
  }

  async function togglePublished(m: EnrichedMedicineAdmin) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/medicines/${m.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_published: !m.is_published }),
      }, token);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update publication status.' });
    }
  }

  async function handleDelete(id: string) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/medicines/${id}`, { method: 'DELETE' }, token);
      if (editingId === id) cancelEdit();
      setMsg({ type: 'ok', text: 'Medicine archived.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to archive medicine.' });
    }
  }

  const filtered = medicines.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.medicine_name.toLowerCase().includes(q) ||
      m.brand_name.toLowerCase().includes(q) ||
      m.generic_name.toLowerCase().includes(q) ||
      m.manufacturer_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="ui-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2744]">Medicine Master Management</h2>
            <p className="mt-0.5 text-xs text-slate-500">Add, edit, bulk import CSV/Excel, or export your medicine catalog.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManage && (
              <label className="ui-btn-secondary min-h-[38px] cursor-pointer px-3.5 py-1.5 text-xs">
                <Upload className="h-3.5 w-3.5 text-[#0D6E52]" />
                <span>Import Excel / CSV</span>
                <input type="file" accept=".xlsx,.csv" onChange={handleBulkUpload} className="hidden" />
              </label>
            )}
            <button
              type="button"
              onClick={() =>
                exportRowsToExcel(
                  medicines.map((m) => ({
                    medicine_name: m.medicine_name,
                    brand_name: m.brand_name,
                    generic_name: m.generic_name,
                    category: m.category_name,
                    manufacturer: m.manufacturer_name,
                    composition: m.composition,
                    strength: m.strength,
                    dosage_form: m.dosage_form,
                    pack_size: m.pack_size,
                    quantity: m.total_quantity,
                    mrp: m.current_price?.mrp ?? '',
                    selling_price: m.current_price?.selling_price ?? '',
                  })),
                  'medicine-master.xlsx',
                  'Medicines'
                )
              }
              className="ui-btn-navy min-h-[38px] px-3.5 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {msg && (
          <div className={`mx-6 mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
            {msg.text}
          </div>
        )}

        <div className="border-b border-slate-100 bg-slate-50/60 px-6 py-3.5">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filter catalog by name, brand, generic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ui-input py-2 pl-10"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                <th className="ui-th">Medicine / Brand</th>
                <th className="ui-th">Generic / Category</th>
                <th className="ui-th">Manufacturer</th>
                <th className="ui-th text-right">Stock</th>
                <th className="ui-th text-right">MRP / Sell</th>
                <th className="ui-th">Published</th>
                {canManage && <th className="ui-th text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr key={m.id} className="transition-colors hover:bg-slate-50/80">
                  <td className="ui-td">
                    <div className="font-semibold text-[#0F2744]">{m.medicine_name}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{m.brand_name} · {m.dosage_form}</div>
                  </td>
                  <td className="ui-td text-xs">
                    <div className="font-medium text-slate-800">{m.generic_name}</div>
                    <div className="text-slate-500">{m.category_name}</div>
                  </td>
                  <td className="ui-td text-xs text-slate-700">{m.manufacturer_name}</td>
                  <td className="ui-td text-right font-data text-xs font-semibold text-[#0F2744]">{m.total_quantity}</td>
                  <td className="ui-td text-right font-data text-xs whitespace-nowrap">
                    {formatCurrency(m.current_price?.mrp)} / <span className="font-semibold text-[#0D6E52]">{formatCurrency(m.current_price?.selling_price)}</span>
                  </td>
                  <td className="ui-td text-xs">
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => togglePublished(m)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        m.is_published ? 'bg-[#F0FDF4] text-[#15803D] hover:bg-emerald-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {m.is_published ? 'Public' : 'Draft'}
                    </button>
                  </td>
                  {canManage && (
                    <td className="ui-td text-right whitespace-nowrap">
                      <button type="button" onClick={() => startEdit(m)} className="mr-1 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0F2744]" aria-label="Edit medicine">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => handleDelete(m.id)} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700" aria-label="Archive medicine">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {canManage && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleSubmit} className="ui-card space-y-5 p-6 lg:col-span-8">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#0F2744]">
                {editingId ? 'Edit Medicine / Item' : 'Add New Medicine / Item'}
              </h3>
              {editingId && (
                <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div><label className="ui-label">Medicine Name</label><input required value={form.medicine_name} onChange={(e) => setForm({ ...form, medicine_name: e.target.value })} className="ui-input" /></div>
              <div><label className="ui-label">Brand Name</label><input required value={form.brand_name} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} className="ui-input" /></div>
              <div><label className="ui-label">Generic Name</label><input required value={form.generic_name} onChange={(e) => setForm({ ...form, generic_name: e.target.value })} className="ui-input" /></div>
              <div>
                <label className="ui-label">Category</label>
                <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="ui-select">
                  <option value="">Select Category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="ui-label">Manufacturer</label>
                <select value={form.manufacturer_id} onChange={(e) => setForm({ ...form, manufacturer_id: e.target.value })} className="ui-select">
                  <option value="">Select Manufacturer</option>
                  {manufacturers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div><label className="ui-label">Strength</label><input placeholder="e.g., 500 mg" value={form.strength} onChange={(e) => setForm({ ...form, strength: e.target.value })} className="ui-input" /></div>
              <div className="sm:col-span-2"><label className="ui-label">Composition</label><input value={form.composition} onChange={(e) => setForm({ ...form, composition: e.target.value })} className="ui-input" /></div>
              <div><label className="ui-label">Dosage Form</label><input value={form.dosage_form} onChange={(e) => setForm({ ...form, dosage_form: e.target.value })} className="ui-input" /></div>
              <div><label className="ui-label">Pack Size</label><input placeholder="Strip of 10" value={form.pack_size} onChange={(e) => setForm({ ...form, pack_size: e.target.value })} className="ui-input" /></div>
              <div><label className="ui-label">Reorder Level</label><input type="number" min={0} value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: Number(e.target.value) })} className="ui-input font-data" /></div>
              {pharmacyType === 'hospital' && (
                <div>
                  <label className="ui-label">Item Kind</label>
                  <select value={form.item_kind} onChange={(e) => setForm({ ...form, item_kind: e.target.value as 'medicine' | 'medical_device' })} className="ui-select">
                    <option value="medicine">Medicine</option>
                    <option value="medical_device">Medical Device</option>
                  </select>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              {editingId && (
                <button type="button" onClick={cancelEdit} className="ui-btn-secondary text-xs">Cancel</button>
              )}
              <button type="submit" className="ui-btn-primary text-xs">
                {editingId ? 'Update Medicine' : 'Add to Catalog'}
              </button>
            </div>
          </form>

          <div className="ui-card space-y-5 p-6 lg:col-span-4">
            <h3 className="font-display text-base font-bold text-[#0F2744]">Categories & Manufacturers</h3>
            <div>
              <label className="ui-label">Add Category</label>
              <div className="flex gap-2">
                <input placeholder="e.g., Pediatrics" value={newCat} onChange={(e) => setNewCat(e.target.value)} className="ui-input py-2 text-xs" />
                <button type="button" onClick={addCategory} className="ui-btn-navy min-h-[38px] px-3.5 text-xs">Add</button>
              </div>
            </div>
            <div>
              <label className="ui-label">Add Manufacturer</label>
              <div className="flex gap-2">
                <input placeholder="e.g., Torrent Pharma" value={newMfg} onChange={(e) => setNewMfg(e.target.value)} className="ui-input py-2 text-xs" />
                <button type="button" onClick={addManufacturer} className="ui-btn-navy min-h-[38px] px-3.5 text-xs">Add</button>
              </div>
            </div>
            <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <span className="font-data font-semibold text-[#0F2744]">{categories.length}</span> categories ·{' '}
              <span className="font-data font-semibold text-[#0F2744]">{manufacturers.length}</span> manufacturers active.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminInventorySection({
  pharmacyId,
  token,
  canManage,
}: {
  pharmacyId: string;
  token: string;
  canManage: boolean;
}) {
  const [medicines, setMedicines] = useState<EnrichedMedicineAdmin[]>([]);
  const [batches, setBatches] = useState<(MedicineBatch & { medicine_name?: string })[]>([]);
  const [txs, setTxs] = useState<InventoryTransaction[]>([]);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({
    medicine_id: '',
    batch_id: '',
    batch_number: '',
    expiry_date: '',
    transaction_type: 'stock_in' as 'stock_in' | 'stock_out' | 'adjustment',
    quantity: 10,
    reason: 'Purchase receipt',
  });

  async function load() {
    const [mRes, bRes, tRes] = await Promise.all([
      apiRequest<{ medicines: EnrichedMedicineAdmin[] }>(`/api/admin/pharmacy/${pharmacyId}/medicines`, {}, token),
      apiRequest<{ batches: (MedicineBatch & { medicine_name?: string })[] }>(`/api/admin/pharmacy/${pharmacyId}/batches`, {}, token),
      apiRequest<{ transactions: InventoryTransaction[] }>(`/api/admin/pharmacy/${pharmacyId}/transactions`, {}, token),
    ]);
    setMedicines(mRes.medicines);
    setBatches(bRes.batches);
    setTxs(tRes.transactions);
  }

  useEffect(() => {
    load().catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [pharmacyId, token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/batches/movement`, {
        method: 'POST',
        body: JSON.stringify({
          medicine_id: form.medicine_id,
          batch_id: form.batch_id || null,
          batch_number: form.batch_number || undefined,
          expiry_date: form.expiry_date || undefined,
          transaction_type: form.transaction_type,
          quantity: Number(form.quantity),
          reason: form.reason,
        }),
      }, token);
      setMsg({ type: 'ok', text: 'Stock movement recorded and totals recalculated.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Movement failed.' });
    }
  }

  const relevantBatches = batches.filter((b) => b.medicine_id === form.medicine_id);

  return (
    <div className="space-y-6">
      {canManage && (
        <form onSubmit={handleSubmit} className="ui-card space-y-5 p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2744]">Record Stock Movement (Batch-wise)</h2>
            <p className="mt-0.5 text-xs text-slate-500">Totals recalculate automatically from active batches and log an immutable movement entry.</p>
          </div>
          {msg && (
            <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="ui-label">Medicine</label>
              <select required value={form.medicine_id} onChange={(e) => setForm({ ...form, medicine_id: e.target.value, batch_id: '' })} className="ui-select">
                <option value="">Select Medicine</option>
                {medicines.map((m) => <option key={m.id} value={m.id}>{m.medicine_name} (Bal: {m.total_quantity})</option>)}
              </select>
            </div>
            <div>
              <label className="ui-label">Movement Type</label>
              <select value={form.transaction_type} onChange={(e) => setForm({ ...form, transaction_type: e.target.value as 'stock_in' | 'stock_out' | 'adjustment' })} className="ui-select">
                <option value="stock_in">Stock In</option>
                <option value="stock_out">Stock Out</option>
                <option value="adjustment">Adjustment (Set Exact Qty)</option>
              </select>
            </div>
            <div>
              <label className="ui-label">Batch</label>
              <select value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })} className="ui-select">
                <option value="">{form.transaction_type === 'stock_in' ? 'Create New Batch' : 'Select Existing Batch'}</option>
                {relevantBatches.map((b) => (
                  <option key={b.id} value={b.id}>{b.batch_number} (Exp {b.expiry_date} · Qty {b.quantity_available})</option>
                ))}
              </select>
            </div>
            {!form.batch_id && form.transaction_type === 'stock_in' && (
              <>
                <div><label className="ui-label">New Batch Number</label><input required value={form.batch_number} onChange={(e) => setForm({ ...form, batch_number: e.target.value })} className="ui-input font-data" /></div>
                <div><label className="ui-label">Expiry Date</label><input required type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="ui-input font-data" /></div>
              </>
            )}
            <div>
              <label className="ui-label">
                {form.transaction_type === 'adjustment' ? 'Exact Quantity (0 allowed)' : 'Quantity'}
              </label>
              <input
                required
                type="number"
                min={form.transaction_type === 'adjustment' ? 0 : 1}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                className="ui-input font-data"
              />
            </div>
            <div className={!form.batch_id && form.transaction_type === 'stock_in' ? '' : 'md:col-span-2'}>
              <label className="ui-label">Reason / Reference</label>
              <input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="ui-input" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="ui-btn-primary text-xs">Record Movement</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ui-card overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4">
            <h3 className="font-display text-base font-bold text-[#0F2744]">Active Batches & Expiry</h3>
          </div>
          <div className="max-h-96 overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Medicine</th>
                  <th className="px-4 py-2.5">Batch</th>
                  <th className="px-4 py-2.5">Expiry</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => {
                  const days = Math.ceil((new Date(b.expiry_date).getTime() - Date.now()) / 86400000);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-semibold text-[#0F2744]">{b.medicine_name}</td>
                      <td className="px-4 py-2.5 font-data text-slate-600">{b.batch_number}</td>
                      <td className={`px-4 py-2.5 font-data whitespace-nowrap ${days <= 30 ? 'font-semibold text-[#B91C1C]' : days <= 60 ? 'font-medium text-[#B45309]' : 'text-slate-600'}`}>
                        {formatDate(b.expiry_date)} ({days}d)
                      </td>
                      <td className="px-4 py-2.5 text-right font-data font-semibold text-[#0F2744]">{b.quantity_available}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ui-card overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4">
            <h3 className="font-display text-base font-bold text-[#0F2744]">Stock Movement History</h3>
          </div>
          <div className="max-h-96 divide-y divide-slate-100 overflow-auto px-6">
            {txs.map((t) => (
              <div key={t.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#0F2744]">{t.medicine_name} · <span className="font-data font-normal">{t.batch_number}</span></div>
                  <div className="mt-0.5 text-slate-500">{t.reason} · {t.actor_name}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`font-data font-semibold ${t.quantity_delta >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                    {t.quantity_delta >= 0 ? `+${t.quantity_delta}` : t.quantity_delta} (Bal {t.balance_after})
                  </div>
                  <div className="mt-0.5 font-data text-[11px] text-slate-400">{formatDateTime(t.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminPricingSection({
  pharmacyId,
  pharmacyType,
  token,
  canManage,
}: {
  pharmacyId: string;
  pharmacyType: PharmacyType;
  token: string;
  canManage: boolean;
}) {
  const [medicines, setMedicines] = useState<EnrichedMedicineAdmin[]>([]);
  const [prices, setPrices] = useState<(MedicinePrice & { medicine_name?: string })[]>([]);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({
    medicine_id: '',
    purchase_price: '',
    mrp: '',
    selling_price: '',
    patient_selling_price: '',
    effective_date: new Date().toISOString().slice(0, 10),
  });

  async function load() {
    const [mRes, pRes] = await Promise.all([
      apiRequest<{ medicines: EnrichedMedicineAdmin[] }>(`/api/admin/pharmacy/${pharmacyId}/medicines`, {}, token),
      apiRequest<{ prices: (MedicinePrice & { medicine_name?: string })[] }>(`/api/admin/pharmacy/${pharmacyId}/prices`, {}, token),
    ]);
    setMedicines(mRes.medicines);
    setPrices(pRes.prices);
  }

  useEffect(() => {
    load().catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [pharmacyId, token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const mrp = Number(form.mrp);
    const sp = Number(form.selling_price);
    if (sp > mrp) {
      setMsg({ type: 'err', text: 'Selling price cannot exceed MRP.' });
      return;
    }
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/prices`, {
        method: 'POST',
        body: JSON.stringify({
          medicine_id: form.medicine_id,
          purchase_price: Number(form.purchase_price || 0),
          mrp,
          selling_price: sp,
          patient_selling_price: form.patient_selling_price ? Number(form.patient_selling_price) : sp,
          effective_date: form.effective_date,
        }),
      }, token);
      setMsg({ type: 'ok', text: 'Price revision saved to price history.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save price.' });
    }
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <form onSubmit={handleSubmit} className="ui-card space-y-5 p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2744]">Medicine Price Management</h2>
            <p className="mt-0.5 text-xs text-slate-500">Purchase prices remain private unless explicitly enabled in Website Settings.</p>
          </div>
          {msg && (
            <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="ui-label">Medicine</label>
              <select required value={form.medicine_id} onChange={(e) => setForm({ ...form, medicine_id: e.target.value })} className="ui-select">
                <option value="">Select Medicine</option>
                {medicines.map((m) => <option key={m.id} value={m.id}>{m.medicine_name}</option>)}
              </select>
            </div>
            <div>
              <label className="ui-label">Purchase Price (Private ₹)</label>
              <input required type="number" step="0.01" min="0" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })} className="ui-input font-data" />
            </div>
            <div>
              <label className="ui-label">MRP (₹)</label>
              <input required type="number" step="0.01" min="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="ui-input font-data" />
            </div>
            <div>
              <label className="ui-label">Selling Price (₹)</label>
              <input required type="number" step="0.01" min="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} className="ui-input font-data" />
            </div>
            {pharmacyType === 'hospital' && (
              <div>
                <label className="ui-label">Patient Selling Price (₹)</label>
                <input type="number" step="0.01" min="0.01" value={form.patient_selling_price} onChange={(e) => setForm({ ...form, patient_selling_price: e.target.value })} className="ui-input font-data" />
              </div>
            )}
            <div>
              <label className="ui-label">Effective Date</label>
              <input required type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} className="ui-input font-data" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="ui-btn-primary text-xs">Publish Price Revision</button>
          </div>
        </form>
      )}

      <div className="ui-card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="font-display text-base font-bold text-[#0F2744]">Price History & Current Rates</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-600">
                <th className="ui-th">Medicine</th>
                {canManage && <th className="ui-th text-right">Purchase (Private)</th>}
                <th className="ui-th text-right">MRP</th>
                <th className="ui-th text-right">Selling</th>
                <th className="ui-th text-right">Discount</th>
                <th className="ui-th">Effective</th>
                <th className="ui-th">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prices.map((pr) => (
                <tr key={pr.id} className="hover:bg-slate-50/70">
                  <td className="ui-td font-semibold text-[#0F2744]">{pr.medicine_name}</td>
                  {canManage && (
                    <td className="ui-td text-right font-data text-slate-500">{formatCurrency(pr.purchase_price)}</td>
                  )}
                  <td className="ui-td text-right font-data">{formatCurrency(pr.mrp)}</td>
                  <td className="ui-td text-right font-data font-semibold text-[#0D6E52]">{formatCurrency(pr.selling_price)}</td>
                  <td className="ui-td text-right font-data">{pr.discount_percent.toFixed(1)}%</td>
                  <td className="ui-td font-data text-slate-500 whitespace-nowrap">{formatDate(pr.effective_date)}</td>
                  <td className="ui-td">
                    {pr.is_current ? (
                      <span className="rounded-md bg-[#F0FDF4] px-2 py-0.5 text-xs font-semibold text-[#15803D]">Current</span>
                    ) : (
                      <span className="text-xs text-slate-400">History</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
