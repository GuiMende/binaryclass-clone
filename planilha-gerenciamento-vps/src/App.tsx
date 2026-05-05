import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

// Contexts
import { AuthProvider } from './contexts/AuthContext';
import { OperationsProvider } from './contexts/OperationsContext';

// Pages
import Dashboard from './pages/Dashboard';
import History from './pages/History';
import Settings from './pages/Settings';
import AccessDenied from './pages/AccessDenied';

// Components
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

// Create a client
const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router basename="/acesso/planilha">
        <AuthProvider>
          <OperationsProvider>
            <Routes>
              <Route path="/acesso-negado" element={<AccessDenied />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/historico" element={<History />} />
                  <Route path="/configuracoes" element={<Settings />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 3000,
                style: {
                  background: 'rgba(255,255,255,0.06)',
                  color: '#f5f0e1',
                  border: '1px solid rgba(212,175,55,0.18)',
                  borderRadius: 14,
                  backdropFilter: 'blur(18px)',
                  fontFamily: 'Manrope, system-ui, sans-serif',
                  fontSize: 14,
                  fontWeight: 500,
                  boxShadow: '0 12px 40px -12px rgba(0,0,0,0.5)',
                },
                success: {
                  iconTheme: { primary: '#D4AF37', secondary: '#0e0c06' },
                },
                error: {
                  iconTheme: { primary: '#f87171', secondary: '#0e0c06' },
                },
              }}
            />
          </OperationsProvider>
        </AuthProvider>
      </Router>
    </QueryClientProvider>
  );
}

export default App;