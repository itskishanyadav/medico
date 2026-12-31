import { useEffect, useState } from 'react';
import {
  Boxes,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ExternalLink,
  FileBadge2,
  FileSpreadsheet,
  Globe,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Plus,
  QrCode,
  Settings,
  Shield,
  ShieldPlus,
  Users,
  X,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import type { AdminOverviewData, Language, Pharmacy, SafeUser } from '../../types/models';
import { AdminOverviewSection } from './AdminOverviewSection';
import { AdminLicensesSection, AdminPharmacistsSection, AdminProfileSection } from './AdminProfileAndPeople';
import { AdminInventorySection, AdminMedicinesSection, AdminPricingSection } from './AdminCatalogAndStock';
import {
  AdminComplianceSection,
  AdminQrSection,
  AdminReportsSection,
  AdminSettingsSection,
  AdminUsersAndAuditSection,
  AdminWeeklyUpdateSection,
} from './AdminComplianceAndOps';

interface AdminDashboardProps {
  user: SafeUser;
  token: string;
  lang: Language;
  onToggleLang: () => void;
  onLogout: () => void;
  onViewPublic: (slug: string) => void;
}

export function AdminDashboard({
  user,
  token,
  lang,
  onToggleLang,
  onLogout,
  onViewPublic,
}: AdminDashboardProps) {
  const copy = t(lang);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [activePharmacyId, setActivePharmacyId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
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

  const can = (perm: string) => user.role_id === 'super_admin' || user.permissions.includes(perm);

  useEffect(() => {
    setDashboardError('');
    apiRequest<{ pharmacies: Pharmacy[] }>('/api/admin/pharmacies', {}, token)
      .then((res) => {
        setPharmacies(res.pharmacies);
        if (res.pharmacies.length > 0 && !activePharmacyId) {
          setActivePharmacyId(res.pharmacies[0].id);
        }
      })
      .catch((err) => setDashboardError(err instanceof Error ? err.message : 'Unable to load pharmacies.'));
  }, [token]);

  useEffect(() => {
    if (!activePharmacyId || activeTab !== 'overview') return;
    setLoadingOverview(true);
    setDashboardError('');
    apiRequest<AdminOverviewData>(`/api/admin/overview?pharmacyId=${encodeURIComponent(activePharmacyId)}`, {}, token)
      .then((res) => setOverview(res))
      .catch((err) => {
        setOverview(null);
        setDashboardError(err instanceof Error ? err.message : 'Unable to load overview metrics.');
      })
      .finally(() => setLoadingOverview(false));
  }, [activePharmacyId, activeTab, token]);

  async function handleCreatePharmacy(e: React.FormEvent) {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const res = await apiRequest<{ pharmacy: Pharmacy }>(
        '/api/admin/pharmacies',
        { method: 'POST', body: JSON.stringify(newPharmacy) },
        token
      );
      setPharmacies((prev) => [...prev, res.pharmacy]);
      setActivePharmacyId(res.pharmacy.id);
      setActiveTab('overview');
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
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create pharmacy.');
    } finally {
      setCreating(false);
    }
  }

  const activePharmacy = pharmacies.find((p) => p.id === activePharmacyId) ?? pharmacies[0];

  const navGroups = [
    {
      label: lang === 'hi' ? 'प्रबंधन' : 'Operations',
      items: [
        { id: 'overview', label: copy.overview, icon: LayoutDashboard, show: true },
        { id: 'profile', label: copy.pharmacyProfile, icon: Building2, show: true },
        { id: 'licenses', label: copy.licences, icon: FileBadge2, show: true },
        { id: 'pharmacists', label: copy.pharmacists, icon: Users, show: true },
      ],
    },
    {
      label: lang === 'hi' ? 'दवा एवं स्टॉक' : 'Catalog & Stock',
      items: [
        { id: 'medicines', label: copy.medicines, icon: Pill, show: true },
        { id: 'inventory', label: copy.inventory, icon: Boxes, show: true },
        { id: 'pricing', label: copy.pricing, icon: IndianRupee, show: true },
        { id: 'weekly', label: copy.weeklyUpdate, icon: CalendarClock, show: true },
      ],
    },
    {
      label: lang === 'hi' ? 'अनुपालन एवं सेटिंग्स' : 'Compliance & System',
      items: [
        { id: 'compliance', label: copy.compliance, icon: ClipboardCheck, show: true },
        { id: 'reports', label: copy.reports, icon: FileSpreadsheet, show: can('reports:view') },
        { id: 'qr', label: copy.qrCodes, icon: QrCode, show: true },
        { id: 'users', label: copy.usersRoles, icon: Shield, show: can('users:manage') || can('audit:view') },
        { id: 'settings', label: copy.settings, icon: Settings, show: can('settings:manage') },
      ],
    },
  ].map((g) => ({ ...g, items: g.items.filter((i) => i.show) }));

  const allNavItems = navGroups.flatMap((g) => g.items);
  const activeNavLabel = allNavItems.find((n) => n.id === activeTab)?.label ?? copy.overview;

  const initials = user.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F2744] text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D6E52] text-white">
            <ShieldPlus className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white">
            {copy.brand}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {pharmacies.length > 0 && (
        <div className="space-y-2 border-b border-white/10 px-4 py-3.5">
          <label className="block text-[11px] font-medium text-slate-400">
            {lang === 'hi' ? 'सक्रिय फार्मेसी' : 'Active Pharmacy'}
          </label>
          <select
            value={activePharmacyId}
            onChange={(e) => setActivePharmacyId(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15 focus:border-[#34D399] focus:outline-none"
          >
            {pharmacies.map((p) => (
              <option key={p.id} value={p.id} className="text-slate-900">
                {p.name} ({p.pharmacy_type})
              </option>
            ))}
          </select>
          {can('platform:manage') && (
            <button
              type="button"
              onClick={() => {
                setCreateError('');
                setCreateOpen(true);
                setMobileOpen(false);
              }}
              className="flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/12 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Pharmacy</span>
            </button>
          )}
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[11px] font-medium text-slate-400">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors duration-150 ${
                      active
                        ? 'bg-[#0D6E52] text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-xs font-bold text-white">
            {initials || 'AD'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">{user.full_name}</div>
            <div className="truncate text-[11px] text-slate-400">
              {user.role_id.replace(/_/g, ' ')}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.signOut}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6F9]">
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw] shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-[#0F2744]/50 backdrop-blur-[2px]"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 truncate text-sm">
              <span className="hidden font-semibold text-[#0F2744] sm:inline">
                {activePharmacy?.name ?? 'Admin Dashboard'}
              </span>
              <span className="mx-2 hidden text-slate-300 sm:inline">/</span>
              <span className="font-semibold text-[#0F2744] sm:font-medium sm:text-slate-600">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="ui-btn-secondary min-h-[36px] px-3 py-1.5 text-xs"
            >
              <Globe className="h-3.5 w-3.5 text-[#0D6E52]" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.switchLang}</span>
            </button>
            {activePharmacy && (
              <button
                type="button"
                onClick={() => onViewPublic(activePharmacy.slug)}
                className="ui-btn-navy min-h-[36px] px-3 py-1.5 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{copy.backToPublic}</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {dashboardError && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {dashboardError}
            </div>
          )}
          {!activePharmacy ? (
            <div className="ui-card p-10 text-center text-sm text-slate-500">
              No pharmacy tenant is currently assigned to your account.
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <AdminOverviewSection
                  data={overview}
                  loading={loadingOverview}
                  pharmacyId={activePharmacy.id}
                  token={token}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'profile' && (
                <AdminProfileSection
                  pharmacy={activePharmacy}
                  token={token}
                  canWrite={can('pharmacy:write')}
                  onSaved={(updated) =>
                    setPharmacies((list) => list.map((p) => (p.id === updated.id ? updated : p)))
                  }
                />
              )}
              {activeTab === 'licenses' && (
                <AdminLicensesSection pharmacyId={activePharmacy.id} token={token} canManage={can('license:manage')} />
              )}
              {activeTab === 'pharmacists' && (
                <AdminPharmacistsSection pharmacyId={activePharmacy.id} token={token} canManage={can('pharmacist:manage')} />
              )}
              {activeTab === 'medicines' && (
                <AdminMedicinesSection
                  pharmacyId={activePharmacy.id}
                  pharmacyType={activePharmacy.pharmacy_type}
                  token={token}
                  canManage={can('medicine:manage')}
                />
              )}
              {activeTab === 'inventory' && (
                <AdminInventorySection pharmacyId={activePharmacy.id} token={token} canManage={can('inventory:manage')} />
              )}
              {activeTab === 'pricing' && (
                <AdminPricingSection
                  pharmacyId={activePharmacy.id}
                  pharmacyType={activePharmacy.pharmacy_type}
                  token={token}
                  canManage={can('price:manage')}
                />
              )}
              {activeTab === 'weekly' && (
                <AdminWeeklyUpdateSection pharmacyId={activePharmacy.id} token={token} canPublish={can('weekly:publish')} />
              )}
              {activeTab === 'compliance' && (
                <AdminComplianceSection pharmacyId={activePharmacy.id} token={token} canManage={can('compliance:manage')} />
              )}
              {activeTab === 'reports' && <AdminReportsSection pharmacy={activePharmacy} token={token} />}
              {activeTab === 'qr' && (
                <AdminQrSection pharmacy={activePharmacy} token={token} canManage={can('settings:manage')} />
              )}
              {activeTab === 'users' && (
                <AdminUsersAndAuditSection pharmacy={activePharmacy} currentUser={user} token={token} />
              )}
              {activeTab === 'settings' && (
                <AdminSettingsSection pharmacyId={activePharmacy.id} token={token} canManage={can('settings:manage')} />
              )}
            </>
          )}
        </main>
      </div>

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/60 p-4 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label="Add Pharmacy"
        >
          <form onSubmit={handleCreatePharmacy} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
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
