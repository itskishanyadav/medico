import React, { useEffect, useState } from 'react';
import { Download, Search, Users } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useApp } from '../../context/AppContext';
import { apiRequest, formatDateTime, sanitizeDownloadFilename } from '../../lib/api';
import type { Role, RoleId, SafeUser } from '../../types/models';

export function AdminUsersPage() {
  const { activeAdminPharmacy, authUser, authToken, can, isSuperAdmin } = useApp();
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role_id: 'pharmacist' as RoleId,
  });

  const canManageUsers = can('users:manage');

  async function loadUsers() {
    if (!activeAdminPharmacy?.id || !authToken || !canManageUsers) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const uRes = await apiRequest<{ users: SafeUser[]; roles: Role[] }>(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/users`,
        {},
        authToken
      );
      setUsers(uRes.users);
      setRoles(uRes.roles);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load users.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setMsg(null);
    loadUsers();
  }, [activeAdminPharmacy?.id, authToken, canManageUsers]);

  if (!activeAdminPharmacy || !authUser || !authToken) return null;

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAdminPharmacy) return;
    setMsg(null);
    try {
      await apiRequest(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/users`,
        { method: 'POST', body: JSON.stringify(form) },
        authToken
      );
      setForm({ full_name: '', email: '', password: '', role_id: 'pharmacist' });
      setMsg({ type: 'ok', text: 'Staff account created with hashed password and role permissions.' });
      await loadUsers();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to create user.' });
    }
  }

  async function handleUpdateUser(userId: string, patch: { role_id?: RoleId; is_active?: boolean }) {
    if (!activeAdminPharmacy) return;
    setMsg(null);
    try {
      await apiRequest(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/users/${userId}`,
        { method: 'PUT', body: JSON.stringify(patch) },
        authToken
      );
      setMsg({ type: 'ok', text: 'User account updated.' });
      await loadUsers();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update user.' });
    }
  }

  async function exportBackup() {
    if (!activeAdminPharmacy) return;
    setMsg(null);
    try {
      const payload = await apiRequest<Record<string, unknown>>(
        `/api/admin/pharmacy/${activeAdminPharmacy.id}/backup`,
        {},
        authToken
      );
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sanitizeDownloadFilename(
        `${activeAdminPharmacy.slug}-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'backup.json'
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg({ type: 'ok', text: 'Backup snapshot exported successfully.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to export backup.' });
    }
  }

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role_id.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        title="User & Role Management"
        subtitle={`Create and manage role-based staff accounts scoped strictly to ${activeAdminPharmacy.name}.`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'User Management' },
        ]}
        actions={
          canManageUsers ? (
            <button type="button" onClick={exportBackup} className="ui-btn-secondary text-xs">
              <Download className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
              <span>Export JSON Backup</span>
            </button>
          ) : undefined
        }
      />

      {!canManageUsers ? (
        <div className="ui-card p-10 text-center text-sm text-slate-600">
          Your role does not have permission to manage user accounts.
        </div>
      ) : (
        <div className="ui-card overflow-hidden">
          {msg && (
            <div className={`mx-6 mt-5 rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleAddUser} className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/70 p-5 md:grid-cols-5">
            <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="ui-input py-2 text-xs" />
            <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="ui-input py-2 text-xs" />
            <input required type="password" minLength={8} placeholder="Min 8 chars (letter + number)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="ui-input py-2 text-xs" />
            <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value as RoleId })} className="ui-select py-2 text-xs">
              {roles
                .filter((r) => isSuperAdmin || r.id !== 'super_admin')
                .map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
            </select>
            <button type="submit" className="ui-btn-primary min-h-[38px] text-xs">Add User</button>
          </form>

          <div className="border-b border-slate-100 px-5 py-3">
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, or role..."
                className="ui-input py-1.5 pl-9 text-xs"
              />
            </div>
          </div>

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
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-6">
                      <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center">
                      <Users className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                      <p className="mt-2 font-display text-sm font-bold text-[#0F2744]">No matching users</p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((u) => {
                    const isSelf = u.id === authUser.id;
                    const canEditTarget = isSuperAdmin || u.role_id !== 'super_admin';
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="ui-td font-semibold text-[#0F2744]">
                          {u.full_name}
                          {isSelf && <span className="ml-1.5 text-[11px] font-normal text-slate-400">(You)</span>}
                        </td>
                        <td className="ui-td text-slate-600">{u.email}</td>
                        <td className="ui-td">
                          {canEditTarget && !isSelf ? (
                            <select
                              value={u.role_id}
                              onChange={(e) => handleUpdateUser(u.id, { role_id: e.target.value as RoleId })}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-[#0D6E52]"
                            >
                              {roles
                                .filter((r) => isSuperAdmin || r.id !== 'super_admin')
                                .map((r) => (
                                  <option key={r.id} value={r.id}>{r.name}</option>
                                ))}
                            </select>
                          ) : (
                            <span className="font-semibold capitalize text-[#0D6E52]">
                              {u.role_id.replace(/_/g, ' ')}
                            </span>
                          )}
                        </td>
                        <td className="ui-td">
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
                        <td className="ui-td font-data whitespace-nowrap text-slate-500">
                          {formatDateTime(u.last_login_at)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
