import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { IconBell, IconSettings, IconLogout, IconMenu } from './Icons';
import { Link } from 'react-router-dom';

interface NavbarProps {
  onToggleSidebar?: () => void;
}

const Navbar = ({ onToggleSidebar }: NavbarProps) => {
  const { user, signOut } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);

  const handleSignOut = () => {
    signOut();
  };

  const toggleNotifications = () => {
    setShowNotifications(!showNotifications);
  };

  return (
    <header className="bg-dark-400 shadow-md py-4 px-4 sm:px-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center space-x-3">
          <button
            className="md:hidden p-2 rounded-lg bg-dark-200 text-white hover:bg-dark-100 transition-colors"
            onClick={onToggleSidebar}
            aria-label="Abrir menu"
          >
            <IconMenu size={20} />
          </button>
          <div className="flex flex-col">
            <h2 className="text-lg font-bold text-gold-400">Anti Loss</h2>
            <p className="text-xs text-gray-400">Software de Gerenciamento</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3 sm:space-x-4 flex-wrap justify-end">
          <div className="relative">
            <button 
              onClick={toggleNotifications}
              className="relative p-2 text-gray-400 hover:text-white rounded-full hover:bg-dark-200 transition-colors"
            >
              <IconBell size={20} />
              <span className="absolute top-0 right-0 h-4 w-4 bg-red-500 rounded-full text-xs flex items-center justify-center">
                2
              </span>
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-dark-400 rounded-lg shadow-lg border border-dark-200 z-50">
                <div className="p-4">
                  <h3 className="text-sm font-medium text-white mb-2">Notificações</h3>
                  <div className="space-y-3">
                    <div className="flex items-start space-x-3 p-2 hover:bg-dark-200 rounded-lg transition-colors">
                      <div className="h-8 w-8 rounded-full bg-gold-400/20 flex items-center justify-center">
                        <IconBell size={16} className="text-gold-400" />
                      </div>
                      <div>
                        <p className="text-sm text-white">Meta diária atingida!</p>
                        <p className="text-xs text-gray-400">Há 5 minutos</p>
                      </div>
                    </div>
                    <div className="flex items-start space-x-3 p-2 hover:bg-dark-200 rounded-lg transition-colors">
                      <div className="h-8 w-8 rounded-full bg-red-500/20 flex items-center justify-center">
                        <IconBell size={16} className="text-red-400" />
                      </div>
                      <div>
                        <p className="text-sm text-white">Alerta de Stop Loss</p>
                        <p className="text-xs text-gray-400">Há 15 minutos</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <Link 
            to="/configuracoes" 
            className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-dark-200 transition-colors"
          >
            <IconSettings size={20} />
          </Link>
          
          <div className="hidden md:flex items-center space-x-2 pl-2 sm:pl-4 sm:pr-4 sm:border-r sm:border-dark-200">
            <div className="h-9 w-9 rounded-full bg-gold-400 flex items-center justify-center text-white font-bold">
              {user?.name ? user.name.charAt(0).toUpperCase() : user?.email ? user.email.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="flex flex-col leading-tight max-w-[160px]">
              <span className="text-sm font-medium truncate">{user?.name || user?.email?.split('@')[0] || 'Usuário'}</span>
              <span className="text-xs text-gray-400 truncate">{user?.email || ''}</span>
            </div>
          </div>
          
          <button 
            onClick={handleSignOut}
            className="hidden md:flex items-center text-red-400 hover:text-red-300 transition-colors"
          >
            <IconLogout size={18} className="mr-1" />
            <span className="text-sm">Sair</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;