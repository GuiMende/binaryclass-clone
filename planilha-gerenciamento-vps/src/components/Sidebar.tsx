import React, { useEffect, useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { IconDashboard, IconHistory, IconSettings, IconPulse, IconClose, IconLogout, IconBack } from './Icons';
import { useOperations } from '../contexts/OperationsContext';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const navItems = [
  { name: 'Dashboard', path: '/', icon: <IconDashboard size={20} /> },
  { name: 'Histórico', path: '/historico', icon: <IconHistory size={20} /> },
  { name: 'Configurações', path: '/configuracoes', icon: <IconSettings size={20} /> },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const Sidebar = ({ isOpen = false, onClose }: SidebarProps) => {
  const { dailyGoal, operations } = useOperations();
  const { user, signOut } = useAuth();
  const [cashBalance, setCashBalance] = useState(0);

  useEffect(() => {
    const loadCashBalance = async () => {
      try {
        const { data } = await api.get('/settings');
        const value = Number(data?.settings?.defaultEntryAmount ?? 0);
        setCashBalance(Number.isFinite(value) ? value : 0);
      } catch (error) {
        console.error('Error loading cash balance:', error);
      }
    };

    loadCashBalance();
  }, []);

  // Calculate current profit/loss with safe defaults
  const currentProfit = dailyGoal?.currentProfit ?? 0;
  const currentLoss = dailyGoal?.currentLoss ?? 0;
  const operationsCount = dailyGoal?.operationsCount ?? 0;
  const maxOperations = dailyGoal?.maxOperations ?? 0;
  const totalResult = useMemo(
    () => operations.reduce((sum, op) => sum + (op.result ?? 0), 0),
    [operations]
  );
  const totalBalance = useMemo(() => cashBalance + totalResult, [cashBalance, totalResult]);

  return (
    <div
      className={`fixed md:static inset-y-0 left-0 w-64 bg-dark-400 border-r border-dark-200 flex flex-col z-40 transform transition-transform duration-200 md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      {/* Logo and navigation section */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6 flex items-center justify-between md:justify-center">
          <div className="flex items-center space-x-2">
            <IconPulse size={28} className="text-gold-400" />
            <span className="text-2xl font-bold text-white">Anti Loss</span>
          </div>
          <button
            className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-dark-200"
            onClick={onClose}
            aria-label="Fechar menu"
          >
            <IconClose size={18} />
          </button>
        </div>

        {/* Mobile user info between title and menu */}
        <div className="md:hidden px-4 pb-2">
          <div className="bg-dark-200 rounded-lg p-4 flex items-center space-x-3">
            <div className="h-10 w-10 rounded-full bg-gold-400 flex items-center justify-center text-white font-bold">
              {user?.name ? user.name.charAt(0).toUpperCase() : user?.email ? user.email.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="flex flex-col leading-tight max-w-[180px]">
              <span className="text-sm font-medium truncate">{user?.name || user?.email?.split('@')[0] || 'Usuário'}</span>
              <span className="text-xs text-gray-300 truncate">{user?.email || ''}</span>
            </div>
          </div>
        </div>
        
        <div className="mt-10">
          <ul>
            {navItems.map((item) => (
              <li key={item.path} className="mb-2 px-4">
                <NavLink
                  to={item.path}
                  className={({ isActive }) => 
                    `flex items-center py-3 px-4 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-gold-500 text-white'
                        : 'text-gray-400 hover:bg-dark-200 hover:text-white'
                    }`
                  }
                >
                  <span className="mr-3">{item.icon}</span>
                  <span>{item.name}</span>
                </NavLink>
              </li>
            ))}
            {/* Link back to area de membros */}
            <li className="mb-2 px-4">
              <a
                href="/dashboard"
                className="flex items-center py-3 px-4 rounded-lg transition-colors text-yellow-400 hover:bg-dark-200 hover:text-yellow-300"
              >
                <span className="mr-3"><IconBack size={20} /></span>
                <span>Área de Membros</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Status section - Now fixed at bottom */}
      <div className="p-4 border-t border-dark-200 bg-dark-400 space-y-4">
        <div className="bg-dark-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-white">Status de Hoje</h3>
            <span className="text-xs px-2 py-1 rounded-full bg-gold-400 text-white">Ativo</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Resultado:</span>
              <span className={`font-medium ${currentProfit - currentLoss >= 0 ? 'text-gold-400' : 'text-red-400'}`}>
                {currentProfit - currentLoss >= 0 ? '+' : ''}R$ {(currentProfit - currentLoss).toFixed(2)}
              </span>
            </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Saldo Total:</span>
                <span className={totalBalance >= 0 ? 'text-gold-400 font-medium' : 'text-red-400 font-medium'}>
                  R$ {totalBalance.toFixed(2)}
                </span>
              </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Operações:</span>
              <span className="text-white font-medium">{operationsCount}/{maxOperations}</span>
            </div>
          </div>
        </div>

        {/* Mobile logout at bottom */}
        <button
          onClick={signOut}
          className="md:hidden w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-500 transition-colors"
        >
          <IconLogout size={18} />
          <span className="text-sm">Sair</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;