import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileText, Pencil, Printer, RefreshCw, Trash2, X } from 'lucide-react';
import {
  apiRequest,
  copyTextToClipboard,
  exportQrPosterPdf,
  exportRowsToExcel,
  exportRowsToPdf,
  formatDate,
  formatDateTime,
} from '../../lib/api';
import type {
  AuditLog,
  ComplianceChecklistItem,
  ComplianceStatus,
  EnrichedMedicineAdmin,
  Pharmacy,
  PharmacySettings,
  QrCodeRecord,
  Role,
  RoleId,
  SafeUser,
  WeeklyStockUpdate,
} from '../../types/models';

export function AdminWeeklyUpdateSection({
  pharmacyId,
  token,
  canPublish,
}: {
  pharmacyId: string;
  token: string;
  canPublish: boolean;
}) {
  const [updates, setUpdates] = useState<WeeklyStockUpdate[]>([]);
  const [lastPub, setLastPub] = useState<string | null>(null);
  const [nextSched, setNextSched] = useState<string | null>(null);
  const [reminderDay, setReminderDay] = useState('Monday');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewItems, setPreviewItems] = useState<EnrichedMedicineAdmin[]>([]);
  const [summary, setSummary] = useState({ total: 0, available: 0, low_stock: 0, out_of_stock: 0 });
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function load() {
    const res = await apiRequest<{
      updates: WeeklyStockUpdate[];
      next_scheduled_update_at: string | null;
      last_stock_published_at: string | null;
      reminder_day: string;
      preview_summary: {
        total: number;
        available: number;
        low_stock: number;
        out_of_stock: number;
        items: EnrichedMedicineAdmin[];
      };
    }>(`/api/admin/pharmacy/${pharmacyId}/weekly-updates`, {}, token);
    setUpdates(res.updates);
    setLastPub(res.last_stock_published_at);
    setNextSched(res.next_scheduled_update_at);
    setReminderDay(res.reminder_day);
    setPreviewItems(res.preview_summary.items);
    setSummary({
      total: res.preview_summary.total,
      available: res.preview_summary.available,
      low_stock: res.preview_summary.low_stock,
      out_of_stock: res.preview_summary.out_of_stock,
    });
  }

  useEffect(() => {
    load().catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [pharmacyId, token]);

  async function handlePublish() {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/weekly-updates/publish`, {
        method: 'POST',
        body: JSON.stringify({ summary_note: note }),
      }, token);
      setNote('');
      setPreviewOpen(false);
      setMsg({
        type: 'ok',
        text: 'Weekly stock snapshot published to the public website. Publication alone does not certify legal compliance.',
      });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Publish failed.' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="ui-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2744]">Weekly Stock Update Management</h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-600">
              Review and preview your published catalog before refreshing the public site timestamp. Publishing stock does not automatically certify legal compliance.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-right text-xs text-slate-500">
            <div>Reminder day: <span className="font-semibold text-[#0F2744]">{reminderDay}</span></div>
            <div className="mt-0.5 font-data">Last: {formatDateTime(lastPub)}</div>
            <div className="font-data">Next: {formatDateTime(nextSched)}</div>
          </div>
        </div>

        {msg && (
          <div className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
            {msg.text}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-xl bg-slate-50/80 p-4">
            <p className="text-xs font-medium text-slate-500">Published Total</p>
            <p className="mt-1 font-data text-2xl font-semibold text-[#0F2744]">{summary.total}</p>
          </div>
          <div className="rounded-xl bg-[#F0FDF4] p-4">
            <p className="text-xs font-medium text-[#15803D]">Available</p>
            <p className="mt-1 font-data text-2xl font-semibold text-[#15803D]">{summary.available}</p>
          </div>
          <div className="rounded-xl bg-[#FFFBEB] p-4">
            <p className="text-xs font-medium text-[#B45309]">Low Stock</p>
            <p className="mt-1 font-data text-2xl font-semibold text-[#B45309]">{summary.low_stock}</p>
          </div>
          <div className="rounded-xl bg-[#FEF2F2] p-4">
            <p className="text-xs font-medium text-[#B91C1C]">Out of Stock</p>
            <p className="mt-1 font-data text-2xl font-semibold text-[#B91C1C]">{summary.out_of_stock}</p>
          </div>
        </div>

        {canPublish && (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              placeholder="Optional publication note (e.g., Restocked antibiotics & diabetes care)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="ui-input flex-1"
            />
            <button type="button" onClick={() => setPreviewOpen((v) => !v)} className="ui-btn-secondary text-xs">
              {previewOpen ? 'Hide Preview' : 'Preview Snapshot'}
            </button>
            <button type="button" onClick={handlePublish} className="ui-btn-primary text-xs">
              Publish Stock Update
            </button>
          </div>
        )}

        {previewOpen && (
          <div className="mt-5 max-h-64 overflow-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Medicine</th>
                  <th className="px-4 py-2.5">Brand</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewItems.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2 font-medium text-[#0F2744]">{m.medicine_name}</td>
                    <td className="px-4 py-2 text-slate-600">{m.brand_name}</td>
                    <td className="px-4 py-2 text-right font-data font-semibold">{m.total_quantity}</td>
                    <td className="px-4 py-2 capitalize">{m.stock_status.replace('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="ui-card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="font-display text-base font-bold text-[#0F2744]">Previous Weekly Publication History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-600">
                <th className="ui-th">Published Timestamp</th>
                <th className="ui-th">Actor</th>
                <th className="ui-th text-right">Total</th>
                <th className="ui-th text-right">Avail / Low / Out</th>
                <th className="ui-th">Summary Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {updates.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="ui-td font-data text-xs text-[#0F2744] whitespace-nowrap">{formatDateTime(u.published_at)}</td>
                  <td className="ui-td text-xs text-slate-700">{u.actor_name}</td>
                  <td className="ui-td text-right font-data text-xs font-semibold">{u.total_medicines}</td>
                  <td className="ui-td text-right font-data text-xs whitespace-nowrap">
                    {u.available_count} / {u.low_stock_count} / {u.out_of_stock_count}
                  </td>
                  <td className="ui-td text-xs text-slate-600">{u.summary_note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminComplianceSection({
  pharmacyId,
  token,
  canManage,
}: {
  pharmacyId: string;
  token: string;
  canManage: boolean;
}) {
  const [items, setItems] = useState<ComplianceChecklistItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const emptyForm = {
    title: '',
    description: '',
    requirement_kind: 'optional_recommendation' as 'regulatory_reference' | 'optional_recommendation',
    notification_version: 'Custom v1',
    effective_date: '',
    status: 'pending' as ComplianceStatus,
    evidence_note: '',
  };
  const [form, setForm] = useState(emptyForm);

  async function load() {
    const res = await apiRequest<{ items: ComplianceChecklistItem[] }>(`/api/admin/pharmacy/${pharmacyId}/compliance`, {}, token);
    setItems(res.items);
  }

  useEffect(() => {
    setEditingId(null);
    setForm(emptyForm);
    setMsg(null);
    load().catch((err) => setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load checklist.' }));
  }, [pharmacyId, token]);

  function startEdit(item: ComplianceChecklistItem) {
    setEditingId(item.id);
    setMsg(null);
    setForm({
      title: item.title,
      description: item.description,
      requirement_kind: item.requirement_kind,
      notification_version: item.notification_version,
      effective_date: item.effective_date || '',
      status: item.status,
      evidence_note: item.evidence_note || '',
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function updateStatus(item: ComplianceChecklistItem, status: ComplianceStatus) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/compliance/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }, token);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update status.' });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const payload = { ...form, effective_date: form.effective_date || null };
      if (editingId) {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/compliance/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Checklist item updated.' });
      } else {
        await apiRequest(`/api/admin/pharmacy/${pharmacyId}/compliance`, {
          method: 'POST',
          body: JSON.stringify(payload),
        }, token);
        setMsg({ type: 'ok', text: 'Checklist item added.' });
      }
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save checklist item.' });
    }
  }

  async function handleDelete(id: string) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacyId}/compliance/${id}`, { method: 'DELETE' }, token);
      if (editingId === id) cancelEdit();
      setMsg({ type: 'ok', text: 'Checklist item deleted.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to delete checklist item.' });
    }
  }

  const badgeClass = (s: ComplianceStatus) =>
    s === 'complete'
      ? 'bg-[#F0FDF4] text-[#15803D] border-emerald-200'
      : s === 'needs_review'
      ? 'bg-[#FFFBEB] text-[#B45309] border-amber-200'
      : 'bg-[#FEF2F2] text-[#B91C1C] border-red-200';

  return (
    <div className="space-y-6">
      <div className="ui-card overflow-hidden">
        <div className="border-b border-slate-100 p-6">
          <h2 className="font-display text-lg font-bold text-[#0F2744]">Configurable Compliance Checklist</h2>
          <p className="mt-1 text-xs text-slate-600">
            Requirements are configurable by notification version and effective date, separating statutory references from optional practices. Marking an item complete does not certify legal compliance—verify applicable rules and signed UP FSDA circulars directly on <span className="font-medium text-[#0F2744]">fsdaup.gov.in</span> or with legal counsel.
          </p>
          {msg && (
            <div className={`mt-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}
        </div>

        <div className="divide-y divide-slate-100 px-6">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No compliance checklist items configured yet.</p>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex flex-col justify-between gap-4 py-5 md:flex-row md:items-center">
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className={item.requirement_kind === 'regulatory_reference' ? 'font-semibold text-[#0F2744]' : 'font-medium text-slate-500'}>
                      {item.requirement_kind === 'regulatory_reference'
                        ? 'Regulatory Reference (Verify Officially)'
                        : 'Optional Recommendation'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.notification_version}</span>
                    {item.effective_date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-data">Eff. {formatDate(item.effective_date)}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-[#0F2744]">{item.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.description}</p>
                  {item.evidence_note && <p className="mt-1.5 text-xs text-slate-500">Note: {item.evidence_note}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {canManage ? (
                    <>
                      <select
                        value={item.status}
                        onChange={(e) => updateStatus(item, e.target.value as ComplianceStatus)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${badgeClass(item.status)}`}
                      >
                        <option value="complete">Complete</option>
                        <option value="pending">Pending</option>
                        <option value="needs_review">Needs Review</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0F2744]"
                        aria-label="Edit checklist item"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                        aria-label="Delete checklist item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <span className={`inline-block rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize ${badgeClass(item.status)}`}>
                      {item.status.replace('_', ' ')}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {canManage && (
        <form onSubmit={handleSubmit} className="ui-card space-y-5 p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0F2744]">
              {editingId ? 'Edit Configurable Requirement' : 'Add Configurable Requirement'}
            </h3>
            {editingId && (
              <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div><label className="ui-label">Checklist Item Title</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="ui-input" /></div>
            <div><label className="ui-label">Notification Version / Reference Label</label><input required value={form.notification_version} onChange={(e) => setForm({ ...form, notification_version: e.target.value })} className="ui-input" /></div>
            <div>
              <label className="ui-label">Requirement Kind</label>
              <select value={form.requirement_kind} onChange={(e) => setForm({ ...form, requirement_kind: e.target.value as 'regulatory_reference' | 'optional_recommendation' })} className="ui-select">
                <option value="optional_recommendation">Optional Recommendation</option>
                <option value="regulatory_reference">Regulatory Reference (Verify Officially)</option>
              </select>
            </div>
            <div><label className="ui-label">Effective Date (Optional)</label><input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} className="ui-input font-data" /></div>
            <div className="md:col-span-2"><label className="ui-label">Description</label><input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="ui-input" /></div>
            <div className="md:col-span-2"><label className="ui-label">Evidence / Review Note (Optional)</label><input value={form.evidence_note} onChange={(e) => setForm({ ...form, evidence_note: e.target.value })} className="ui-input" /></div>
          </div>
          <div className="flex justify-end gap-2">
            {editingId && (
              <button type="button" onClick={cancelEdit} className="ui-btn-secondary text-xs">Cancel</button>
            )}
            <button type="submit" className="ui-btn-primary text-xs">
              {editingId ? 'Update Requirement' : 'Add Requirement'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

const REPORT_TYPES = [
  { id: 'stock', label: 'Medicine Stock' },
  { id: 'weekly', label: 'Weekly Stock' },
  { id: 'expiry', label: 'Batch Expiry' },
  { id: 'price', label: 'Price List (Internal)' },
  { id: 'pharmacist', label: 'Pharmacists' },
  { id: 'licence', label: 'Drug Licences' },
  { id: 'compliance', label: 'Compliance' },
  { id: 'movement', label: 'Stock Movements' },
];

export function AdminReportsSection({
  pharmacy,
  token,
}: {
  pharmacy: Pharmacy;
  token: string;
}) {
  const [selected, setSelected] = useState('stock');
  const [report, setReport] = useState<{ title: string; rows: Record<string, unknown>[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    apiRequest<{ title: string; rows: Record<string, unknown>[] }>(
      `/api/admin/pharmacy/${pharmacy.id}/reports/${selected}`,
      {},
      token
    )
      .then(setReport)
      .catch((err) => {
        setReport(null);
        setError(err instanceof Error ? err.message : 'Unable to generate report.');
      })
      .finally(() => setLoading(false));
  }, [pharmacy.id, selected, token]);

  const cols = report && report.rows.length > 0 ? Object.keys(report.rows[0]) : [];

  return (
    <div className="ui-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2744]">Reports & Export Center</h2>
          <p className="mt-0.5 text-xs text-slate-500">Generate operational PDF and Excel reports computed live from pharmacy records.</p>
        </div>
        {report && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => exportRowsToExcel(report.rows, `${pharmacy.slug}-${selected}-report.xlsx`, report.title)}
              className="ui-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5 text-[#0D6E52]" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportRowsToPdf(
                  report.title,
                  `${pharmacy.name} · ${pharmacy.city}, ${pharmacy.state}`,
                  report.rows,
                  `${pharmacy.slug}-${selected}-report.pdf`
                )
              }
              className="ui-btn-primary min-h-[38px] px-3.5 py-1.5 text-xs"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-6 py-3">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            type="button"
            onClick={() => setSelected(rt.id)}
            className={`min-h-[34px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selected === rt.id ? 'bg-[#0F2744] text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        {error ? (
          <div className="m-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {error}
          </div>
        ) : loading ? (
          <p className="py-12 text-center text-sm text-slate-500">Generating report...</p>
        ) : !report || report.rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No records available for this report.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                {cols.map((c) => <th key={c} className="ui-th">{c}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {cols.map((c) => (
                    <td key={c} className="ui-td font-data text-xs whitespace-nowrap text-slate-700">
                      {String(row[c] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AdminQrSection({
  pharmacy,
  token,
  canManage,
}: {
  pharmacy: Pharmacy;
  token: string;
  canManage: boolean;
}) {
  const [qr, setQr] = useState<QrCodeRecord | null>(null);
  const [dataUrl, setDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function load() {
    const res = await apiRequest<{ qr: QrCodeRecord; dataUrl: string }>(`/api/admin/pharmacy/${pharmacy.id}/qr`, {}, token);
    setQr(res.qr);
    setDataUrl(res.dataUrl);
  }

  useEffect(() => {
    setMsg(null);
    load().catch((err) => setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load QR code.' }));
  }, [pharmacy.id, token]);

  async function regenerate() {
    setMsg(null);
    try {
      const res = await apiRequest<{ qr: QrCodeRecord; dataUrl: string }>(
        `/api/admin/pharmacy/${pharmacy.id}/qr/regenerate`,
        { method: 'POST' },
        token
      );
      setQr(res.qr);
      setDataUrl(res.dataUrl);
      setMsg({ type: 'ok', text: 'QR code regenerated with a fresh token.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to regenerate QR code.' });
    }
  }

  async function copyUrl() {
    if (!qr) return;
    const ok = await copyTextToClipboard(qr.target_url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } else {
      setMsg({ type: 'err', text: 'Could not copy automatically. Please select and copy the target URL.' });
    }
  }

  function downloadPng() {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${pharmacy.slug}-qr.png`;
    a.click();
  }

  function downloadPdf() {
    if (!dataUrl || !qr) return;
    exportQrPosterPdf({
      pharmacyName: pharmacy.name,
      pharmacyType: pharmacy.pharmacy_type === 'hospital' ? 'Hospital Pharmacy' : 'Retail Medical Store',
      licenseNumber: 'See public portal',
      address: `${pharmacy.address_line}, ${pharmacy.city}, ${pharmacy.state} - ${pharmacy.pincode}`,
      phone: pharmacy.phone,
      targetUrl: qr.target_url,
      qrDataUrl: dataUrl,
    });
  }

  return (
    <div className="ui-card p-6 sm:p-8">
      <div className="flex flex-col items-center gap-8 md:flex-row md:items-start">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {dataUrl ? (
            <img src={dataUrl} alt="Pharmacy QR Code" className="h-52 w-52" />
          ) : (
            <div className="h-52 w-52 animate-pulse rounded-xl bg-slate-100" />
          )}
        </div>
        <div className="flex-1 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F2744]">Dynamic QR Code Center</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Print and display this counter poster so visitors can instantly open {pharmacy.name}’s live public stock and pharmacist transparency portal.
            </p>
          </div>
          {msg && (
            <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}
          {qr && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs">
              <div className="font-medium text-slate-500">Target URL</div>
              <div className="mt-1 break-all font-data font-semibold text-[#0F2744]">{qr.target_url}</div>
              <div className="mt-1.5 text-slate-400">Last generated: {formatDateTime(qr.regenerated_at)}</div>
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={downloadPng} className="ui-btn-secondary text-xs">
              <Download className="h-4 w-4 text-[#0D6E52]" /> Download PNG
            </button>
            <button type="button" onClick={downloadPdf} className="ui-btn-primary text-xs">
              <FileText className="h-4 w-4" /> Download PDF Poster
            </button>
            <button type="button" onClick={() => window.print()} className="ui-btn-secondary text-xs">
              <Printer className="h-4 w-4" /> Print QR
            </button>
            <button type="button" onClick={copyUrl} className="ui-btn-secondary text-xs">
              {copied ? <Check className="h-4 w-4 text-[#15803D]" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy URL'}
            </button>
            {canManage && (
              <button type="button" onClick={regenerate} className="ui-btn-secondary text-xs">
                <RefreshCw className="h-4 w-4" /> Regenerate QR
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsSection({
  pharmacyId,
  token,
  canManage,
}: {
  pharmacyId: string;
  token: string;
  canManage: boolean;
}) {
  const [settings, setSettings] = useState<PharmacySettings | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setMsg(null);
    apiRequest<{ settings: PharmacySettings }>(`/api/admin/pharmacy/${pharmacyId}/settings`, {}, token)
      .then((res) => setSettings(res.settings))
      .catch((err) => setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load settings.' }));
  }, [pharmacyId, token]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setMsg(null);
    try {
      const res = await apiRequest<{ settings: PharmacySettings }>(
        `/api/admin/pharmacy/${pharmacyId}/settings`,
        { method: 'PUT', body: JSON.stringify(settings) },
        token
      );
      setSettings(res.settings);
      setMsg({ type: 'ok', text: 'Website settings and public visibility controls saved.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save settings.' });
    }
  }

  if (!settings) {
    return msg?.type === 'err' ? (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">{msg.text}</div>
    ) : (
      <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
    );
  }

  return (
    <form onSubmit={handleSave} className="ui-card space-y-6 p-6 sm:p-8">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="font-display text-lg font-bold text-[#0F2744]">Website Settings & Public Visibility</h2>
        <p className="mt-1 text-xs text-slate-500">Sensitive batch, expiry, licence documents, and purchase cost remain hidden publicly unless explicitly enabled here.</p>
      </div>
      {msg && (
        <div className={`rounded-xl border px-4 py-3 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
          {msg.text}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="ui-label">Website Title</label>
          <input disabled={!canManage} value={settings.website_title} onChange={(e) => setSettings({ ...settings, website_title: e.target.value })} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">Weekly Reminder Day</label>
          <select disabled={!canManage} value={settings.weekly_reminder_day} onChange={(e) => setSettings({ ...settings, weekly_reminder_day: e.target.value })} className="ui-select">
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="ui-label">Hero Subtitle</label>
          <textarea rows={2} disabled={!canManage} value={settings.hero_subtitle} onChange={(e) => setSettings({ ...settings, hero_subtitle: e.target.value })} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">SEO Title</label>
          <input disabled={!canManage} value={settings.seo_title} onChange={(e) => setSettings({ ...settings, seo_title: e.target.value })} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">SEO Meta Description</label>
          <input disabled={!canManage} value={settings.seo_description} onChange={(e) => setSettings({ ...settings, seo_description: e.target.value })} className="ui-input" />
        </div>
        <div className="md:col-span-2">
          <label className="ui-label">Footer Notice</label>
          <textarea rows={2} disabled={!canManage} value={settings.footer_text} onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })} className="ui-input" />
        </div>
        <div className="md:col-span-2">
          <label className="ui-label">Privacy Policy</label>
          <textarea rows={3} disabled={!canManage} value={settings.privacy_policy} onChange={(e) => setSettings({ ...settings, privacy_policy: e.target.value })} className="ui-input" />
        </div>
        <div className="md:col-span-2">
          <label className="ui-label">Terms & Conditions</label>
          <textarea rows={3} disabled={!canManage} value={settings.terms_conditions} onChange={(e) => setSettings({ ...settings, terms_conditions: e.target.value })} className="ui-input" />
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-5">
        <p className="text-xs font-semibold text-[#0F2744]">Public Disclosure Controls</p>
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <label className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-3 font-medium text-slate-700">
            <input type="checkbox" disabled={!canManage} checked={settings.show_batch_publicly} onChange={(e) => setSettings({ ...settings, show_batch_publicly: e.target.checked })} className="h-4 w-4 rounded accent-[#0D6E52]" />
            <span>Disclose batch numbers publicly</span>
          </label>
          <label className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-3 font-medium text-slate-700">
            <input type="checkbox" disabled={!canManage} checked={settings.show_expiry_publicly} onChange={(e) => setSettings({ ...settings, show_expiry_publicly: e.target.checked })} className="h-4 w-4 rounded accent-[#0D6E52]" />
            <span>Disclose expiry dates publicly</span>
          </label>
          <label className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-3 font-medium text-slate-700">
            <input type="checkbox" disabled={!canManage} checked={settings.show_licence_docs_publicly} onChange={(e) => setSettings({ ...settings, show_licence_docs_publicly: e.target.checked })} className="h-4 w-4 rounded accent-[#0D6E52]" />
            <span>Display approved licence documents publicly</span>
          </label>
          <label className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-3 font-medium text-slate-700">
            <input type="checkbox" disabled={!canManage} checked={settings.show_purchase_price_publicly} onChange={(e) => setSettings({ ...settings, show_purchase_price_publicly: e.target.checked })} className="h-4 w-4 rounded accent-[#0D6E52]" />
            <span>Disclose purchase price (hospital only, if required)</span>
          </label>
        </div>
      </div>

      {canManage && (
        <div className="flex justify-end border-t border-slate-100 pt-5">
          <button type="submit" className="ui-btn-primary px-6 text-xs">Save Website Settings</button>
        </div>
      )}
    </form>
  );
}

export function AdminUsersAndAuditSection({
  pharmacy,
  currentUser,
  token,
}: {
  pharmacy: Pharmacy;
  currentUser: SafeUser;
  token: string;
}) {
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role_id: 'pharmacist' as RoleId,
  });

  const canManageUsers = currentUser.role_id === 'super_admin' || currentUser.permissions.includes('users:manage');
  const canAudit = currentUser.role_id === 'super_admin' || currentUser.permissions.includes('audit:view');

  async function load() {
    if (canManageUsers) {
      const uRes = await apiRequest<{ users: SafeUser[]; roles: Role[] }>(`/api/admin/pharmacy/${pharmacy.id}/users`, {}, token);
      setUsers(uRes.users);
      setRoles(uRes.roles);
    }
    if (canAudit) {
      const lRes = await apiRequest<{ logs: AuditLog[] }>(`/api/admin/pharmacy/${pharmacy.id}/audit-logs`, {}, token);
      setLogs(lRes.logs);
    }
  }

  useEffect(() => {
    setMsg(null);
    load().catch((err) => setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load users or audit logs.' }));
  }, [pharmacy.id, token]);

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacy.id}/users`, { method: 'POST', body: JSON.stringify(form) }, token);
      setForm({ full_name: '', email: '', password: '', role_id: 'pharmacist' });
      setMsg({ type: 'ok', text: 'Staff account created with hashed password and role permissions.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to create user.' });
    }
  }

  async function handleUpdateUser(userId: string, patch: { role_id?: RoleId; is_active?: boolean }) {
    setMsg(null);
    try {
      await apiRequest(`/api/admin/pharmacy/${pharmacy.id}/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      }, token);
      setMsg({ type: 'ok', text: 'User account updated.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update user.' });
    }
  }

  async function exportBackup() {
    setMsg(null);
    try {
      const payload = await apiRequest<Record<string, unknown>>(`/api/admin/pharmacy/${pharmacy.id}/backup`, {}, token);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pharmacy.slug}-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg({ type: 'ok', text: 'Backup snapshot exported successfully.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to export backup.' });
    }
  }

  return (
    <div className="space-y-6">
      {canManageUsers && (
        <div className="ui-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F2744]">Role-Based Access Control (Users)</h2>
              <p className="mt-0.5 text-xs text-slate-500">Create accounts scoped strictly to this pharmacy tenant.</p>
            </div>
            <button type="button" onClick={exportBackup} className="ui-btn-secondary min-h-[38px] px-3.5 text-xs">
              <Download className="h-3.5 w-3.5 text-[#0D6E52]" /> Export JSON Backup
            </button>
          </div>

          {msg && (
            <div className={`mx-6 mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleAddUser} className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/60 px-6 py-4 md:grid-cols-5">
            <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="ui-input py-2 text-xs" />
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="ui-input py-2 text-xs" />
            <input required type="password" minLength={8} placeholder="Temp Password (8+)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="ui-input py-2 text-xs" />
            <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value as RoleId })} className="ui-select py-2 text-xs">
              {roles
                .filter((r) => currentUser.role_id === 'super_admin' || r.id !== 'super_admin')
                .map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <button type="submit" className="ui-btn-primary min-h-[38px] text-xs">Add User</button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50">
                  <th className="ui-th">Name</th>
                  <th className="ui-th">Email</th>
                  <th className="ui-th">Role</th>
                  <th className="ui-th">Status</th>
                  <th className="ui-th">Last Login</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const canEditTarget = currentUser.role_id === 'super_admin' || u.role_id !== 'super_admin';
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="ui-td font-semibold text-[#0F2744]">
                        {u.full_name}
                        {isSelf && <span className="ml-1.5 text-[11px] font-normal text-slate-400">(You)</span>}
                      </td>
                      <td className="ui-td text-xs text-slate-600">{u.email}</td>
                      <td className="ui-td text-xs">
                        {canEditTarget && !isSelf ? (
                          <select
                            value={u.role_id}
                            onChange={(e) => handleUpdateUser(u.id, { role_id: e.target.value as RoleId })}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-[#0D6E52]"
                          >
                            {roles
                              .filter((r) => currentUser.role_id === 'super_admin' || r.id !== 'super_admin')
                              .map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                          </select>
                        ) : (
                          <span className="font-semibold text-[#0D6E52] capitalize">{u.role_id.replace(/_/g, ' ')}</span>
                        )}
                      </td>
                      <td className="ui-td text-xs">
                        <button
                          type="button"
                          disabled={isSelf || !canEditTarget}
                          onClick={() => handleUpdateUser(u.id, { is_active: !u.is_active })}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                            u.is_active ? 'bg-[#F0FDF4] text-[#15803D] hover:bg-emerald-100' : 'bg-red-50 text-[#B91C1C] hover:bg-red-100'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="ui-td font-data text-xs text-slate-500 whitespace-nowrap">{formatDateTime(u.last_login_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {canAudit && (
        <div className="ui-card overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4">
            <h3 className="font-display text-base font-bold text-[#0F2744]">Audit Log</h3>
          </div>
          <div className="max-h-96 divide-y divide-slate-100 overflow-auto px-6">
            {logs.map((l) => (
              <div key={l.id} className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-start sm:gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-[#0F2744]">{l.details}</div>
                  <div className="mt-0.5 text-slate-500">
                    {l.actor_name} ({l.actor_role}) · <span className="font-data text-[11px]">{l.action}</span>
                  </div>
                </div>
                <span className="shrink-0 font-data text-[11px] text-slate-400">{formatDateTime(l.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
