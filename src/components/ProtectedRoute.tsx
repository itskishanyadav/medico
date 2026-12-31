import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { authToken, authUser } = useApp();
  const location = useLocation();

  if (!authToken || !authUser) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}
