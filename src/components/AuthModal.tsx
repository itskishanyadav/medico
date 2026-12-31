import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { SafeUser } from '../types/models';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, user: SafeUser) => void;
}

type Mode = 'login' | 'setup' | 'register';

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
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
    if (!open) return;
    setError('');
    apiRequest<{ setupRequired: boolean; setupCodeRequired: boolean }>('/api/auth/status')
      .then((res) => {
        setSetupRequired(res.setupRequired);
        setSetupCodeRequired(res.setupCodeRequired);
        setMode(res.setupRequired ? 'setup' : 'login');
      })
      .catch(() => setMode('login'));
  }, [open]);

  if (!open) return null;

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
        onAuthenticated(res.token, res.user);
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
        onAuthenticated(res.token, res.user);
      } else {
        const res = await apiRequest<{ token: string; user: SafeUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2744]/60 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Portal Authentication"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5 sm:px-7">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#0D6E52]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Protected Admin Access</span>
            </div>
            <h2 className="mt-1.5 font-display text-xl font-bold text-[#0F2744]">
              {mode === 'setup'
                ? 'Initialize Super Admin Account'
                : mode === 'register'
                ? 'Register a New Pharmacy'
                : 'Sign In to Admin Portal'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {mode === 'setup'
                ? 'One-time setup to claim administration for this portal.'
                : mode === 'register'
                ? 'Create an isolated tenant for your retail or hospital pharmacy.'
                : 'Manage profiles, licences, stock, pricing, and compliance logs.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#0D6E52]"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 pt-5 sm:px-7">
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

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 sm:px-7 sm:pb-6">
          {mode === 'setup' && (
            <div className="rounded-xl border border-[#0D6E52]/20 bg-[#EBF5F2] px-4 py-3 text-xs leading-relaxed text-[#0F2744]">
              No administrator account has been claimed yet. Create your Super Admin credentials below to manage both sample pharmacies and add additional stores.
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {(mode === 'setup' || mode === 'register') && (
            <div>
              <label className="ui-label">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Rajesh Kumar Verma"
                className="ui-input"
              />
            </div>
          )}

          <div>
            <label className="ui-label">Email Address</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@pharmacy.in"
              className="ui-input"
            />
          </div>

          <div>
            <label className="ui-label">Password</label>
            <input
              type="password"
              required
              minLength={mode === 'login' ? 1 : 8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? 'Enter your password' : 'Min 8 chars (letter + number)'}
              className="ui-input"
            />
          </div>

          {mode === 'setup' && setupCodeRequired && (
            <div>
              <label className="ui-label">Setup Code</label>
              <input
                type="password"
                required
                value={setupCode}
                onChange={(e) => setSetupCode(e.target.value)}
                placeholder="Configured ADMIN_SETUP_CODE"
                className="ui-input"
              />
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-4 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="ui-label">Pharmacy Name</label>
                  <input
                    type="text"
                    required
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    placeholder="City Medical Store"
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
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="ui-label">City</label>
                  <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} className="ui-input" />
                </div>
                <div>
                  <label className="ui-label">District</label>
                  <input type="text" required value={district} onChange={(e) => setDistrict(e.target.value)} className="ui-input" />
                </div>
                <div>
                  <label className="ui-label">Phone</label>
                  <input type="text" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className="ui-input font-data" />
                </div>
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className="ui-btn-primary w-full py-2.5">
            {loading
              ? 'Please wait...'
              : mode === 'setup'
              ? 'Claim Super Admin & Open Dashboard'
              : mode === 'register'
              ? 'Create Pharmacy Account'
              : 'Sign In to Dashboard'}
          </button>

          <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[11px] text-slate-500">
            <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>In-memory session tokens · Salted scrypt password hashing</span>
          </p>
        </form>
      </div>
    </div>
  );
}
