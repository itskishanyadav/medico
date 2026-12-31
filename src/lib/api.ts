import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return payload as T;
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `₹${Number(value).toFixed(2)}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isSafePublicUrl(url: string | null | undefined, kind: 'image' | 'document'): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('\\');
  }
  if (trimmed.toLowerCase().startsWith('data:')) {
    const allowed =
      kind === 'image'
        ? /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i
        : /^data:(application\/pdf|image\/(png|jpeg));base64,[A-Za-z0-9+/=]+$/i;
    return allowed.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeDownloadFilename(name: string | null | undefined, fallback = 'document'): string {
  const cleaned = String(name || '')
    .replace(/[/\\]/g, '_')
    .replace(/[\x00-\x1F\x7F"<>|:*?]/g, '')
    .trim();
  return cleaned.slice(0, 140) || fallback;
}

export function sanitizeSpreadsheetCell(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export async function parseSpreadsheetRows(file: File): Promise<Record<string, unknown>[]> {
  const MAX_BYTES = 2_000_000;
  if (file.size > MAX_BYTES) {
    throw new Error('Spreadsheet file must be under 2 MB.');
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xls') && !lower.endsWith('.xlsx')) {
    throw new Error('Legacy .xls files are not supported for security reasons. Please save as .xlsx or .csv.');
  }
  if (lower.endsWith('.csv')) {
    const text = (await file.text()).replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];
    const headers = parseCsvLine(lines[0]).map((h) => h.trim());
    return lines.slice(1, 301).map((line) => {
      const cells = parseCsvLine(line);
      const row: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        if (h && h !== '__proto__' && h !== 'constructor' && h !== 'prototype') {
          row[h] = cells[idx] ?? '';
        }
      });
      return row;
    });
  }
  if (!lower.endsWith('.xlsx')) {
    throw new Error('Please upload an .xlsx or .csv spreadsheet file.');
  }
  const buf = await file.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? '').trim();
  });
  const rows: Record<string, unknown>[] = [];
  for (let r = 2; r <= Math.min(ws.rowCount, 301); r += 1) {
    const row = ws.getRow(r);
    if (!row.hasValues) continue;
    const obj: Record<string, unknown> = {};
    for (let c = 1; c < headers.length; c += 1) {
      const key = headers[c];
      if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      const val = row.getCell(c).value;
      if (val instanceof Date) {
        obj[key] = val.toISOString().slice(0, 10);
      } else if (val && typeof val === 'object' && 'result' in val) {
        obj[key] = (val as { result?: unknown }).result ?? '';
      } else if (val && typeof val === 'object' && 'text' in val) {
        obj[key] = (val as { text?: unknown }).text ?? '';
      } else {
        obj[key] = val ?? '';
      }
    }
    rows.push(obj);
  }
  return rows;
}

export async function exportRowsToExcel(
  rows: Record<string, unknown>[],
  filename: string,
  sheetName = 'Report'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const safeSheet = sheetName.replace(/[\\/*?:[\]]/g, ' ').slice(0, 31) || 'Report';
  const ws = wb.addWorksheet(safeSheet);
  if (rows.length > 0) {
    const cols = Object.keys(rows[0]);
    ws.columns = cols.map((key) => ({ header: key, key, width: Math.min(36, Math.max(14, key.length + 4)) }));
    rows.forEach((row) => {
      const sanitized: Record<string, string | number | boolean> = {};
      cols.forEach((c) => {
        sanitized[c] = sanitizeSpreadsheetCell(row[c]);
      });
      ws.addRow(sanitized);
    });
    ws.getRow(1).font = { bold: true };
  }
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeDownloadFilename(filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`, 'report.xlsx');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRowsToPdf(
  title: string,
  subtitle: string,
  rows: Record<string, unknown>[],
  filename: string
) {
  const doc = new jsPDF({ orientation: rows.length && Object.keys(rows[0]).length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.setTextColor(15, 39, 68);
  doc.text(title, 14, 16);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 14, 22);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')} · Self-reported operational record`, 14, 27);

  if (rows.length > 0) {
    const columns = Object.keys(rows[0]);
    const body = rows.map((r) => columns.map((c) => String(r[c] ?? '')));
    autoTable(doc, {
      startY: 32,
      head: [columns],
      body,
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [13, 110, 82], textColor: 255 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
  } else {
    doc.text('No records available for this report.', 14, 38);
  }
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportQrPosterPdf(params: {
  pharmacyName: string;
  pharmacyType: string;
  licenseNumber: string;
  address: string;
  phone: string;
  targetUrl: string;
  qrDataUrl: string;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 39, 68);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text(params.pharmacyName, 105, 18, { align: 'center' });
  doc.setFontSize(11);
  doc.text(`${params.pharmacyType} · Public Medicine Stock & Information Portal`, 105, 27, { align: 'center' });

  doc.setDrawColor(13, 110, 82);
  doc.setLineWidth(1);
  doc.rect(50, 56, 110, 110);
  doc.addImage(params.qrDataUrl, 'PNG', 56, 62, 98, 98);

  doc.setTextColor(15, 39, 68);
  doc.setFontSize(15);
  doc.text('Scan to Check Medicine Availability & Prices', 105, 182, { align: 'center' });
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(10);
  doc.text(`Licence Reference (Self-Declared): ${params.licenseNumber}`, 105, 196, { align: 'center' });
  doc.text(params.address, 105, 204, { align: 'center', maxWidth: 160 });
  doc.text(`Phone: ${params.phone}`, 105, 216, { align: 'center' });
  doc.setFontSize(8.5);
  doc.text(params.targetUrl, 105, 232, { align: 'center', maxWidth: 170 });

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(
    'Disclaimer: Information displayed online is maintained by the pharmacy operator for public convenience and is not an official government verification.',
    105,
    274,
    { align: 'center', maxWidth: 175 }
  );

  doc.save(`${params.pharmacyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr-poster.pdf`);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for sandboxed iframes
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

