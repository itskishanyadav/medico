import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import type { SafeUser } from '../../types/models';

type Mode = 'login' | 'setup' | 'register';

export function AdminLoginPage() {
  const { authToken, authUser, login } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/admin/dashboard';

  const [mode, setMode] = useState<Mode>('login');
  const [setupRequired, setSetupRequired] = useState(false);
  const [setupCodeRequired, setSetupCodeRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [pharmacyName, setPharmacyName] = useState('');
  const [pharmacyType, setPharmacyType] = useState<'retail' | 'hospital'>('retail');
  const [city, setCity] = useState('Lucknow');
  const [district, setDistrict] = useState('Lucknow');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (authToken && authUser) {
      navigate(fromPath, { replace: true });
    }
  }, [authToken, authUser, fromPath, navigate]);

  useEffect(() => {
    apiRequest<{ setupRequired: boolean; setupCodeRequired: boolean }>('/api/auth/status')
      .then((res) => {
        setSetupRequired(res.setupRequired);
        setSetupCodeRequired(res.setupCodeRequired);
        setMode(res.setupRequired ? 'setup' : 'login');
      })
      .catch(() => setMode('login'));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'setup') {
        const res = await apiRequest<{ token: string; user: SafeUser }>('/api/auth/setup', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, setupCode: setupCode || undefined }),
        });
        login(res.token, res.user);
      } else if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: SafeUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            password,
            pharmacyName,
            pharmacyType,
            city,
            district,
            phone,
          }),
        });
        login(res.token, res.user);
      } else {
        const res = await apiRequest<{ token: string; user: SafeUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        login(res.token, res.user);
      }
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F4F6F9] px-4 py-10">
      <div className="mx-auto w-full max-w-lg">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-[#0D6E52]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Public Website</span>
        </Link>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 bg-[#0F2744] px-6 py-6 text-white sm:px-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>AushadhiSetu Admin Console</span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold">
              {mode === 'setup'
                ? 'Initialize Super Admin Account'
                : mode === 'register'
                ? 'Register a New Pharmacy'
                : 'Sign In to Admin Portal'}
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              {mode === 'setup'
                ? 'One-time setup to claim administration for this portal.'
                : mode === 'register'
                ? 'Create an isolated tenant for your retail or hospital pharmacy.'
                : 'Manage profiles, licences, stock, pricing, and compliance logs.'}
            </p>
          </div>

          <div className="px-6 pt-5 sm:px-8">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {setupRequired && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('setup');
                    setError('');
                  }}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    mode === 'setup' ? 'bg-white text-[#0F2744] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  First-Run Setup
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === 'login' ? 'bg-white text-[#0F2744] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === 'register' ? 'bg-white text-[#0F2744] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                New Pharmacy
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 px-6 py-6 sm:px-8">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
                {error}
              </div>
            )}

            {(mode === 'setup' || mode === 'register') && (
              <div>
                <label className="ui-label">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Dr. Ananya Verma"
                  className="ui-input"
                />
              </div>
            )}

            <div>
              <label className="ui-label">Email Address</label>
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@example.com"
                className="ui-input"
              />
            </div>

            <div>
              <label className="ui-label">Password</label>
              <input
                required
                type="password"
                minLength={mode === 'login' ? 1 : 8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Enter your password' : 'Min 8 chars (letter + number)'}
                className="ui-input"
              />
              {mode !== 'login' && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Min 8 chars (include at least one letter and one number).
                </p>
              )}
            </div>

            {mode === 'setup' && setupCodeRequired && (
              <div>
                <label className="ui-label">Server Setup Code</label>
                <input
                  required
                  type="password"
                  value={setupCode}
                  onChange={(e) => setSetupCode(e.target.value)}
                  placeholder="Enter configured ADMIN_SETUP_CODE"
                  className="ui-input font-data"
                />
              </div>
            )}

            {mode === 'register' && (
              <div className="grid grid-cols-1 gap-3.5 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="ui-label">Pharmacy Name</label>
                  <input
                    required
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    placeholder="e.g. Hazratganj Medical Store"
                    className="ui-input"
                  />
                </div>
                <div>
                  <label className="ui-label">Pharmacy Type</label>
                  <select
                    value={pharmacyType}
                    onChange={(e) => setPharmacyType(e.target.value as 'retail' | 'hospital')}
                    className="ui-select"
                  >
                    <option value="retail">Retail Medical Store</option>
                    <option value="hospital">Hospital Pharmacy</option>
                  </select>
                </div>
                <div>
                  <label className="ui-label">Contact Phone</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="ui-input font-data"
                  />
                </div>
                <div>
                  <label className="ui-label">City</label>
                  <input required value={city} onChange={(e) => setCity(e.target.value)} className="ui-input" />
                </div>
                <div>
                  <label className="ui-label">District</label>
                  <input required value={district} onChange={(e) => setDistrict(e.target.value)} className="ui-input" />
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="ui-btn-primary w-full justify-center py-2.5 text-sm">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'setup'
                  ? 'Create Super Admin Account'
                  : mode === 'register'
                  ? 'Create Pharmacy & Sign In'
                  : 'Sign In'}
              </span>
            </button>

            <p className="pt-1 text-center text-[11px] text-slate-500">
              For security, sessions are stored in memory only. Refreshing the browser requires signing in again.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
