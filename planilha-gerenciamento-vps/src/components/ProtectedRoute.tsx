import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getMembersAppUrl } from '../utils/membersApp';

const ProtectedRoute = () => {
  const { isAuthenticated, isLoading, hasAccess } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-dark-700 text-white">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-gold-400"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Not logged in – redirect to area-de-membros login
    window.location.href = getMembersAppUrl('/login');
    return null;
  }

  if (!hasAccess) {
    return <Navigate to="/acesso-negado" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
