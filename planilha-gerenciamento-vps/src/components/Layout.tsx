import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { IconDashboard, IconHistory, IconSettings, IconBack } from './Icons';
import { useAuth } from '../contexts/AuthContext';
import { useOperations } from '../contexts/OperationsContext';
import { api } from '../services/api';

const navItems = [
  { name: 'Dashboard', path: '/', icon: <IconDashboard size={18} /> },
  { name: 'Histórico', path: '/historico', icon: <IconHistory size={18} /> },
  { name: 'Configurações', path: '/configuracoes', icon: <IconSettings size={18} /> },
];

const Layout = () => {
  const { user, signOut } = useAuth();
  const { dailyGoal, operations, isBlocked } = useOperations();
  const [cashBalance, setCashBalance] = useState(0);
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [stage, setStage] = useState<'fade-in' | 'fade-out'>('fade-in');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (location.pathname !== displayLocation.pathname) {
      setStage('fade-out');
    }
  }, [location, displayLocation]);

  const handleAnimationEnd = useCallback(
    (e: React.AnimationEvent<HTMLDivElement>) => {
      if (e.target !== wrapperRef.current) return;
      if (stage === 'fade-out') {
        setDisplayLocation(location);
        setStage('fade-in');
        window.scrollTo(0, 0);
      }
    },
    [stage, location]
  );

  useEffect(() => {
    const loadCashBalance = async () => {
      try {
        const { data } = await api.get('/settings');
        const value = Number(data?.settings?.defaultEntryAmount ?? 0);
        setCashBalance(Number.isFinite(value) ? value : 0);
      } catch {
        /* silent */
      }
    };
    loadCashBalance();
  }, []);

  const currentProfit = dailyGoal?.currentProfit ?? 0;
  const currentLoss = dailyGoal?.currentLoss ?? 0;
  const operationsCount = dailyGoal?.operationsCount ?? 0;
  const maxOperations = dailyGoal?.maxOperations ?? 0;
  const totalResult = useMemo(
    () => operations.reduce((sum, op) => sum + (op.result ?? 0), 0),
    [operations]
  );
  const totalBalance = useMemo(() => cashBalance + totalResult, [cashBalance, totalResult]);

  const rawName = user?.name ? user.name.split(' ')[0] : user?.email?.split('@')[0] || 'Membro';
  const userName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    <div className="layout-shell">
      <div className="dashboard-layout">
        {/* ─── SIDEBAR ─── */}
        <aside className="glass-card sidebar-card">
          <div>
            <div className="badge">Anti Loss</div>
            <h2 style={{ margin: '12px 0 4px', fontSize: 20, fontWeight: 800, letterSpacing: -0.3 }}>
              Gerenciamento
            </h2>
            <p className="text-muted" style={{ margin: 0, lineHeight: 1.5, fontSize: 13 }}>
              Controle de metas, risco e operações em tempo real.
            </p>
          </div>

          {/* Navigation */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              >
                {item.icon}
                <span>{item.name}</span>
              </NavLink>
            ))}

          </nav>

          {/* Stats */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="stat">
              <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Resultado Hoje</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: currentProfit - currentLoss >= 0 ? 'var(--gold-main)' : '#f87171' }}>
                {currentProfit - currentLoss >= 0 ? '+' : ''}R$ {(currentProfit - currentLoss).toFixed(2)}
              </span>
            </div>
            <div className="stat">
              <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Saldo Total</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: totalBalance >= 0 ? 'var(--gold-main)' : '#f87171' }}>
                R$ {totalBalance.toFixed(2)}
              </span>
            </div>
            <div className="stat">
              <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Operações</span>
              <span style={{ fontSize: 20, fontWeight: 800 }}>
                {operationsCount}<span className="text-muted" style={{ fontSize: 14 }}>/{maxOperations}</span>
              </span>
            </div>
          </div>

          {/* Profile + Logout */}
          <div className="sidebar-footer">
            <div className="profile-chip" style={{ width: '100%', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 0, flex: 1, overflow: 'hidden' }}>
                <div
                  style={{
                    width: 34,
                    minWidth: 34,
                    height: 34,
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.06)',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 700,
                    color: 'var(--text)',
                    border: '1px solid var(--border)',
                    fontSize: 14,
                  }}
                >
                  {userInitial}
                </div>
                <div className="profile-chip-info">
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{userName}</div>
                  <div className="text-muted" style={{ fontSize: 12 }}>{user?.email || ''}</div>
                </div>
              </div>
              <a
                href="/dashboard"
                className="icon-btn"
                aria-label="Área de Membros"
                style={{ borderColor: 'rgba(212,175,55,0.65)', background: 'linear-gradient(135deg, rgba(212,175,55,0.18), rgba(8,7,5,0.88))', textDecoration: 'none' }}
              >
                <IconBack size={18} />
              </a>
            </div>
          </div>
        </aside>

        {/* ─── MAIN CONTENT ─── */}
        <div className="main-stack">
          {/* Mobile header */}
          <div className="mobile-sidebar-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
              <div className="profile-chip" style={{ flex: 1, justifyContent: 'space-between', gap: 12, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 0, flex: 1, overflow: 'hidden' }}>
                  <div style={{
                    width: 34, minWidth: 34, height: 34, borderRadius: '50%',
                    background: 'rgba(255,255,255,0.06)', display: 'grid', placeItems: 'center',
                    color: 'var(--text)', border: '1px solid var(--border)', fontWeight: 700, fontSize: 14,
                  }}>{userInitial}</div>
                  <div className="profile-chip-info">
                    <div style={{ fontWeight: 600 }}>{userName}</div>
                    <div className="text-muted" style={{ fontSize: 12 }}>{user?.email || ''}</div>
                  </div>
                </div>
              </div>
              <a href="/dashboard" className="icon-btn" aria-label="Área de Membros"
                style={{ borderColor: 'rgba(212,175,55,0.65)', background: 'linear-gradient(135deg, rgba(212,175,55,0.18), rgba(8,7,5,0.88))', textDecoration: 'none' }}>
                <IconBack size={18} />
              </a>
            </div>
          </div>

          {/* Mobile nav */}
          <div className="mobile-sidebar-footer">
            <div className="header-bar" style={{ padding: '8px 10px', gap: 4 }}>
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => `tab${isActive ? ' active' : ''}`}
                  style={{ flex: 1, textAlign: 'center', padding: '10px 8px', fontSize: 12 }}
                >
                  {item.name}
                </NavLink>
              ))}
            </div>
          </div>

          {/* Blocked alert */}
          {isBlocked && (
            <div className="alert-danger">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 9v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" stroke="#f87171" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <div>
                <strong style={{ fontSize: 14 }}>Operações bloqueadas!</strong>
                <p className="text-muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
                  Você atingiu um dos limites configurados. Aguarde o próximo dia para continuar.
                </p>
              </div>
            </div>
          )}

          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default Layout;
