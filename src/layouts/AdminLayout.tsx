import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Boxes,
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FileBadge2,
  FileSpreadsheet,
  Globe,
  IndianRupee,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Plus,
  QrCode,
  Settings,
  ShieldPlus,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest, formatDateTime } from '../lib/api';
import type { NotificationRecord, Pharmacy } from '../types/models';

const SIDEBAR_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/pharmacy-profile', label: 'Pharmacy Profile', icon: Building2 },
  { to: '/admin/licence-management', label: 'Licence Management', icon: FileBadge2 },
  { to: '/admin/pharmacists', label: 'Pharmacists', icon: UserCheck },
  { to: '/admin/medicines', label: 'Medicine Management', icon: Pill },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/batches', label: 'Batch Management', icon: Layers },
  { to: '/admin/pricing', label: 'Price Management', icon: IndianRupee },
  { to: '/admin/weekly-stock', label: 'Weekly Stock Update', icon: CalendarClock },
  { to: '/admin/compliance', label: 'Compliance', icon: ClipboardCheck },
  { to: '/admin/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/admin/qr-code', label: 'QR Code', icon: QrCode },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: Activity },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

const ROUTE_META: Record<string, { title: string; group?: string }> = {
  '/admin/dashboard': { title: 'Dashboard Overview' },
  '/admin/pharmacy-profile': { title: 'Pharmacy Profile', group: 'Organization' },
  '/admin/licence-management': { title: 'Licence Management', group: 'Organization' },
  '/admin/pharmacists': { title: 'Pharmacists', group: 'Organization' },
  '/admin/medicines': { title: 'Medicine Management', group: 'Catalog & Stock' },
  '/admin/medicines/add': { title: 'Add New Medicine', group: 'Medicine Management' },
  '/admin/inventory': { title: 'Inventory Management', group: 'Catalog & Stock' },
  '/admin/batches': { title: 'Batch & Expiry Management', group: 'Catalog & Stock' },
  '/admin/pricing': { title: 'Price Management', group: 'Catalog & Stock' },
  '/admin/weekly-stock': { title: 'Weekly Stock Update', group: 'Transparency' },
  '/admin/compliance': { title: 'Compliance Checklist', group: 'Transparency' },
  '/admin/reports': { title: 'Reports & Analytics', group: 'Transparency' },
  '/admin/qr-code': { title: 'QR Code Generator', group: 'Transparency' },
  '/admin/users': { title: 'User & Role Management', group: 'Administration' },
  '/admin/audit-logs': { title: 'Activity & Audit Logs', group: 'Administration' },
  '/admin/settings': { title: 'Website Settings', group: 'Administration' },
};

export function AdminLayout() {
  const {
    authToken,
    authUser,
    logout,
    lang,
    toggleLang,
    isSuperAdmin,
    adminPharmacies,
    loadingAdminPharmacies,
    adminPharmaciesError,
    activeAdminPharmacyId,
    setActiveAdminPharmacyId,
    activeAdminPharmacy,
    appendAdminPharmacy,
    setActiveSlug,
  } = useApp();
  const copy = t(lang);
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  const [newPharmacy, setNewPharmacy] = useState({
    name: '',
    business_name: '',
    pharmacy_type: 'retail' as 'retail' | 'hospital',
    address_line: '',
    city: 'Lucknow',
    district: 'Lucknow',
    pincode: '226001',
    phone: '',
    email: '',
    license_holder_name: '',
    opening_hours: 'Mon–Sun: 9:00 AM – 9:00 PM',
  });

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!activeAdminPharmacy?.id || !authToken) {
      setNotifications([]);
      return;
    }
    apiRequest<{ notifications: NotificationRecord[] }>(
      `/api/admin/pharmacy/${activeAdminPharmacy.id}/notifications`,
      {},
      authToken
    )
      .then((res) => setNotifications(res.notifications))
      .catch(() => setNotifications([]));
  }, [activeAdminPharmacy?.id, authToken, location.pathname]);

  async function markRead(id: string) {
    if (!activeAdminPharmacy?.id || !authToken) return;
    try {
      await apiRequest(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/notifications/${id}/read`,
        { method: 'PUT' },
        authToken
      );
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // Ignore silently in popover
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/admin/login', { replace: true });
  }

  async function handleCreatePharmacy(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setCreateError('');
    setCreating(true);
    try {
      const res = await apiRequest<{ pharmacy: Pharmacy }>(
        '/api/admin/pharmacies',
        { method: 'POST', body: JSON.stringify(newPharmacy) },
        authToken
      );
      appendAdminPharmacy(res.pharmacy);
      setCreateOpen(false);
      setNewPharmacy({
        name: '',
        business_name: '',
        pharmacy_type: 'retail',
        address_line: '',
        city: 'Lucknow',
        district: 'Lucknow',
        pincode: '226001',
        phone: '',
        email: '',
        license_holder_name: '',
        opening_hours: 'Mon–Sun: 9:00 AM – 9:00 PM',
      });
      navigate('/admin/dashboard');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create pharmacy.');
    } finally {
      setCreating(false);
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const meta = ROUTE_META[location.pathname] || { title: 'Admin Console' };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F2744] text-slate-200">
      {/* Sidebar Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <Link to="/admin/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D6E52] text-white">
            <ShieldPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-bold text-white">{copy.brand}</p>
            <p className="text-[10px] font-medium text-emerald-300">Admin Console</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tenant Switcher */}
      <div className="border-b border-white/10 p-3">
        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Active Pharmacy
        </label>
        {adminPharmacies.length > 0 ? (
          <select
            value={activeAdminPharmacyId}
            onChange={(e) => setActiveAdminPharmacyId(e.target.value)}
            aria-label="Select active pharmacy"
            className="w-full rounded-lg border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-medium text-white outline-none focus:border-emerald-400"
          >
            {adminPharmacies.map((p) => (
              <option key={p.id} value={p.id} className="text-slate-900">
                {p.name} ({p.pharmacy_type})
              </option>
            ))}
          </select>
        ) : (
          <p className="rounded-lg bg-white/5 px-2.5 py-2 text-xs text-slate-400">No pharmacy loaded</p>
        )}
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Pharmacy Tenant</span>
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav aria-label="Admin Navigation" className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isMedicinesSub = item.to === '/admin/medicines' && location.pathname === '/admin/medicines/add';
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  isActive || isMedicinesSub
                    ? 'bg-[#0D6E52] text-white shadow-xs'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Logout */}
      <div className="shrink-0 border-t border-white/10 p-3 space-y-1.5">
        {activeAdminPharmacy && (
          <Link
            to="/"
            onClick={() => setActiveSlug(activeAdminPharmacy.slug)}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.backToPublic}</span>
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/20 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden items-center gap-1 text-[11px] text-slate-500 sm:flex">
                <Link to="/admin/dashboard" className="hover:text-[#0D6E52]">
                  Admin
                </Link>
                {meta.group && (
                  <>
                    <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    <span>{meta.group}</span>
                  </>
                )}
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                <span className="font-semibold text-[#0D6E52]">{meta.title}</span>
              </div>
              <p className="truncate font-display text-sm font-bold text-[#0F2744] sm:text-base">
                {meta.title}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Language Switch */}
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.switchLang}</span>
            </button>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-data text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <p className="text-xs font-bold text-[#0F2744]">Operational Alerts</p>
                    <span className="font-data text-[11px] text-slate-500">{unreadCount} unread</span>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">No alerts right now.</p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <div key={n.id} className={`px-4 py-3 text-xs ${n.is_read ? 'opacity-60' : ''}`}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-[#0F2744]">{n.title}</p>
                            {!n.is_read && (
                              <button
                                type="button"
                                onClick={() => markRead(n.id)}
                                className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-[#0D6E52] hover:underline"
                              >
                                <Check className="h-3 w-3" /> Read
                              </button>
                            )}
                          </div>
                          <p className="mt-0.5 text-slate-600">{n.message}</p>
                          <p className="mt-1 font-data text-[10px] text-slate-400">{formatDateTime(n.created_at)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Chip */}
            {authUser && (
              <div className="hidden items-center gap-2 border-l border-slate-200 pl-3 md:flex">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF5F2] font-display text-xs font-bold text-[#0D6E52]">
                  {authUser.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="max-w-[140px] truncate text-xs font-semibold text-[#0F2744]">
                    {authUser.full_name}
                  </p>
                  <p className="text-[10px] capitalize text-slate-500">
                    {authUser.role_id.replace(/_/g, ' ')}
                  </p>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {adminPharmaciesError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {adminPharmaciesError}
            </div>
          )}
          {loadingAdminPharmacies && !activeAdminPharmacy ? (
            <div className="space-y-4">
              <div className="h-10 w-56 animate-pulse rounded-lg bg-slate-200/70" />
              <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
            </div>
          ) : !activeAdminPharmacy ? (
            <div className="ui-card p-10 text-center">
              <p className="font-display text-base font-bold text-[#0F2744]">No pharmacy assigned to this account</p>
              <p className="mt-1 text-xs text-slate-500">
                Contact your administrator or create a pharmacy tenant if you hold super admin access.
              </p>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      {/* Add Pharmacy Modal (Super Admin) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/60 p-4 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label="Add Pharmacy"
        >
          <form
            onSubmit={handleCreatePharmacy}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="font-display text-lg font-bold text-[#0F2744]">Add New Pharmacy Tenant</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              {createError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
                  {createError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="ui-label">Pharmacy Name</label>
                  <input required value={newPharmacy.name} onChange={(e) => setNewPharmacy({ ...newPharmacy, name: e.target.value })} className="ui-input" />
                </div>
                <div>
                  <label className="ui-label">Registered Business Name</label>
                  <input required value={newPharmacy.business_name} onChange={(e) => setNewPharmacy({ ...newPharmacy, business_name: e.target.value })} className="ui-input" />
                </div>
                <div>
                  <label className="ui-label">Pharmacy Type</label>
                  <select value={newPharmacy.pharmacy_type} onChange={(e) => setNewPharmacy({ ...newPharmacy, pharmacy_type: e.target.value as 'retail' | 'hospital' })} className="ui-select">
                    <option value="retail">Retail Medical Store</option>
                    <option value="hospital">Hospital Pharmacy</option>
                  </select>
                </div>
                <div>
                  <label className="ui-label">Licence Holder Name</label>
                  <input required value={newPharmacy.license_holder_name} onChange={(e) => setNewPharmacy({ ...newPharmacy, license_holder_name: e.target.value })} className="ui-input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="ui-label">Street Address</label>
                  <input required value={newPharmacy.address_line} onChange={(e) => setNewPharmacy({ ...newPharmacy, address_line: e.target.value })} className="ui-input" />
                </div>
                <div>
                  <label className="ui-label">City</label>
                  <input required value={newPharmacy.city} onChange={(e) => setNewPharmacy({ ...newPharmacy, city: e.target.value })} className="ui-input" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="ui-label">District</label>
                    <input required value={newPharmacy.district} onChange={(e) => setNewPharmacy({ ...newPharmacy, district: e.target.value })} className="ui-input" />
                  </div>
                  <div>
                    <label className="ui-label">PIN Code</label>
                    <input required value={newPharmacy.pincode} onChange={(e) => setNewPharmacy({ ...newPharmacy, pincode: e.target.value })} className="ui-input font-data" />
                  </div>
                </div>
                <div>
                  <label className="ui-label">Contact Phone</label>
                  <input required value={newPharmacy.phone} onChange={(e) => setNewPharmacy({ ...newPharmacy, phone: e.target.value })} className="ui-input font-data" />
                </div>
                <div>
                  <label className="ui-label">Public Email (Optional)</label>
                  <input type="email" value={newPharmacy.email} onChange={(e) => setNewPharmacy({ ...newPharmacy, email: e.target.value })} className="ui-input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="ui-label">Opening Hours</label>
                  <input required value={newPharmacy.opening_hours} onChange={(e) => setNewPharmacy({ ...newPharmacy, opening_hours: e.target.value })} className="ui-input" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setCreateOpen(false)} className="ui-btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={creating} className="ui-btn-primary text-xs">
                  {creating ? 'Creating...' : 'Create Pharmacy'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
