/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicLayout } from './layouts/PublicLayout';
import { AdminLayout } from './layouts/AdminLayout';

// Public Pages (10 independent routes)
import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { PharmacyDetailsPage } from './pages/public/PharmacyDetailsPage';
import { MedicineProductsPage } from './pages/public/MedicineProductsPage';
import { MedicineDetailPage } from './pages/public/MedicineDetailPage';
import { ContactPage } from './pages/public/ContactPage';
import { PrivacyPolicyPage } from './pages/public/PrivacyPolicyPage';
import { TermsPage } from './pages/public/TermsPage';

// Admin Pages (17 independent routes)
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminPharmacyProfilePage } from './pages/admin/AdminPharmacyProfilePage';
import { AdminLicencePage } from './pages/admin/AdminLicencePage';
import { AdminPharmacistsPage } from './pages/admin/AdminPharmacistsPage';
import { AdminMedicinesPage } from './pages/admin/AdminMedicinesPage';
import { AdminAddMedicinePage } from './pages/admin/AdminAddMedicinePage';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage';
import { AdminBatchesPage } from './pages/admin/AdminBatchesPage';
import { AdminPricingPage } from './pages/admin/AdminPricingPage';
import { AdminWeeklyStockPage } from './pages/admin/AdminWeeklyStockPage';
import { AdminCompliancePage } from './pages/admin/AdminCompliancePage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminQrCodePage } from './pages/admin/AdminQrCodePage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

// 404 Fallback
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Website Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/pharmacy-details" element={<PharmacyDetailsPage />} />
            <Route path="/pharmacist" element={<Navigate to="/pharmacy-details" replace />} />
            <Route path="/medicine-products" element={<MedicineProductsPage />} />
            <Route path="/medicines" element={<Navigate to="/medicine-products" replace />} />
            <Route path="/medicines/:id" element={<MedicineDetailPage />} />
            <Route path="/price-list" element={<Navigate to="/medicine-products" replace />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
          </Route>

          {/* Standalone Admin Login / Setup / Register */}
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Convenience redirect */}
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

          {/* Protected Admin Dashboard Routes */}
          <Route
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/pharmacy-profile" element={<AdminPharmacyProfilePage />} />
            <Route path="/admin/licence-management" element={<AdminLicencePage />} />
            <Route path="/admin/pharmacists" element={<AdminPharmacistsPage />} />
            <Route path="/admin/medicines" element={<AdminMedicinesPage />} />
            <Route path="/admin/medicines/add" element={<AdminAddMedicinePage />} />
            <Route path="/admin/inventory" element={<AdminInventoryPage />} />
            <Route path="/admin/batches" element={<AdminBatchesPage />} />
            <Route path="/admin/pricing" element={<AdminPricingPage />} />
            <Route path="/admin/weekly-stock" element={<AdminWeeklyStockPage />} />
            <Route path="/admin/compliance" element={<AdminCompliancePage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/qr-code" element={<AdminQrCodePage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
          </Route>

          {/* 404 Not Found */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
