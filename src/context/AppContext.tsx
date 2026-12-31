import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type {
  Language,
  Pharmacy,
  PublicPharmacyDetail,
  PublicPharmacySummary,
  SafeUser,
} from '../types/models';

interface AppContextValue {
  // Public directory & active pharmacy
  pharmacies: PublicPharmacySummary[];
  loadingDirectory: boolean;
  directoryError: string;
  activeSlug: string;
  setActiveSlug: (slug: string) => void;
  publicDetail: PublicPharmacyDetail | null;
  loadingDetail: boolean;
  detailError: string;
  refreshDirectory: () => Promise<void>;
  refreshPublicDetail: () => Promise<void>;

  // Language
  lang: Language;
  toggleLang: () => void;

  // Auth (strictly in-memory; never stored in localStorage/sessionStorage)
  authToken: string | null;
  authUser: SafeUser | null;
  login: (token: string, user: SafeUser) => void;
  logout: () => Promise<void>;
  can: (permission: string) => boolean;
  isSuperAdmin: boolean;

  // Admin tenant list
  adminPharmacies: Pharmacy[];
  loadingAdminPharmacies: boolean;
  adminPharmaciesError: string;
  activeAdminPharmacyId: string;
  setActiveAdminPharmacyId: (id: string) => void;
  activeAdminPharmacy: Pharmacy | null;
  refreshAdminPharmacies: () => Promise<void>;
  updateAdminPharmacyInState: (updated: Pharmacy) => void;
  appendAdminPharmacy: (created: Pharmacy) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [pharmacies, setPharmacies] = useState<PublicPharmacySummary[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [directoryError, setDirectoryError] = useState('');
  const [activeSlug, setActiveSlugState] = useState<string>('');
  const [publicDetail, setPublicDetail] = useState<PublicPharmacyDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [lang, setLang] = useState<Language>('en');

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<SafeUser | null>(null);

  const [adminPharmacies, setAdminPharmacies] = useState<Pharmacy[]>([]);
  const [loadingAdminPharmacies, setLoadingAdminPharmacies] = useState(false);
  const [adminPharmaciesError, setAdminPharmaciesError] = useState('');
  const [activeAdminPharmacyId, setActiveAdminPharmacyId] = useState<string>('');

  const refreshDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    setDirectoryError('');
    try {
      const res = await apiRequest<{ pharmacies: PublicPharmacySummary[] }>('/api/public/pharmacies');
      setPharmacies(res.pharmacies);
      setActiveSlugState((prev) => {
        const params = new URLSearchParams(window.location.search);
        const querySlug = params.get('pharmacy');
        if (querySlug && res.pharmacies.some((p) => p.slug === querySlug)) {
          return querySlug;
        }
        if (prev && res.pharmacies.some((p) => p.slug === prev)) {
          return prev;
        }
        return res.pharmacies[0]?.slug || '';
      });
    } catch (err) {
      setDirectoryError(err instanceof Error ? err.message : 'Unable to load pharmacy directory.');
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    refreshDirectory();
  }, [refreshDirectory]);

  const setActiveSlug = useCallback((slug: string) => {
    setActiveSlugState(slug);
  }, []);

  const refreshPublicDetail = useCallback(async () => {
    if (!activeSlug) return;
    setLoadingDetail(true);
    setDetailError('');
    try {
      const data = await apiRequest<PublicPharmacyDetail>(
        `/api/public/pharmacies/${encodeURIComponent(activeSlug)}`
      );
      setPublicDetail(data);
    } catch (err) {
      setPublicDetail(null);
      setDetailError(err instanceof Error ? err.message : 'Unable to load pharmacy details.');
    } finally {
      setLoadingDetail(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    if (!activeSlug) return;
    let cancelled = false;
    setLoadingDetail(true);
    setDetailError('');
    apiRequest<PublicPharmacyDetail>(`/api/public/pharmacies/${encodeURIComponent(activeSlug)}`)
      .then((data) => {
        if (!cancelled) setPublicDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setPublicDetail(null);
          setDetailError(err instanceof Error ? err.message : 'Unable to load pharmacy details.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSlug]);

  const refreshAdminPharmacies = useCallback(async () => {
    if (!authToken) {
      setAdminPharmacies([]);
      setActiveAdminPharmacyId('');
      return;
    }
    setLoadingAdminPharmacies(true);
    setAdminPharmaciesError('');
    try {
      const res = await apiRequest<{ pharmacies: Pharmacy[] }>('/api/admin/pharmacies', {}, authToken);
      setAdminPharmacies(res.pharmacies);
      setActiveAdminPharmacyId((prev) => {
        if (prev && res.pharmacies.some((p) => p.id === prev)) return prev;
        return res.pharmacies[0]?.id || '';
      });
    } catch (err) {
      setAdminPharmaciesError(err instanceof Error ? err.message : 'Unable to load managed pharmacies.');
    } finally {
      setLoadingAdminPharmacies(false);
    }
  }, [authToken]);

  useEffect(() => {
    refreshAdminPharmacies();
  }, [refreshAdminPharmacies]);

  const login = useCallback((token: string, user: SafeUser) => {
    setAuthToken(token);
    setAuthUser(user);
  }, []);

  const logout = useCallback(async () => {
    const tok = authToken;
    setAuthToken(null);
    setAuthUser(null);
    setAdminPharmacies([]);
    setActiveAdminPharmacyId('');
    if (tok) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' }, tok);
      } catch {
        // Ignore network errors on logout; in-memory session is already cleared.
      }
    }
    await refreshDirectory();
  }, [authToken, refreshDirectory]);

  const isSuperAdmin = authUser?.role_id === 'super_admin';

  const can = useCallback(
    (permission: string) => {
      if (!authUser) return false;
      return authUser.role_id === 'super_admin' || authUser.permissions.includes(permission);
    },
    [authUser]
  );

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'en' ? 'hi' : 'en'));
  }, []);

  const updateAdminPharmacyInState = useCallback((updated: Pharmacy) => {
    setAdminPharmacies((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (publicDetail && publicDetail.pharmacy.id === updated.id) {
      refreshPublicDetail();
    }
  }, [publicDetail, refreshPublicDetail]);

  const appendAdminPharmacy = useCallback((created: Pharmacy) => {
    setAdminPharmacies((prev) => [...prev, created]);
    setActiveAdminPharmacyId(created.id);
  }, []);

  const activeAdminPharmacy =
    adminPharmacies.find((p) => p.id === activeAdminPharmacyId) || adminPharmacies[0] || null;

  return (
    <AppContext.Provider
      value={{
        pharmacies,
        loadingDirectory,
        directoryError,
        activeSlug,
        setActiveSlug,
        publicDetail,
        loadingDetail,
        detailError,
        refreshDirectory,
        refreshPublicDetail,
        lang,
        toggleLang,
        authToken,
        authUser,
        login,
        logout,
        can,
        isSuperAdmin,
        adminPharmacies,
        loadingAdminPharmacies,
        adminPharmaciesError,
        activeAdminPharmacyId,
        setActiveAdminPharmacyId,
        activeAdminPharmacy,
        refreshAdminPharmacies,
        updateAdminPharmacyInState,
        appendAdminPharmacy,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider.');
  }
  return ctx;
}
