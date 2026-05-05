import React, { useState } from 'react';
import { IconPulse, IconMail, IconLock, IconAlert } from '../components/Icons';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signUp } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      await signIn(email, password);
    } catch (error: any) {
      // Feedback já tratado no contexto de autenticação
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (password.length < 6) {
      toast.error('A senha deve ter pelo menos 6 caracteres');
      setIsLoading(false);
      return;
    }

    try {
      await signUp(email, password);
      setEmail('');
      setPassword('');
    } catch (error: any) {
      // Feedback já tratado no contexto de autenticação
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-700 px-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <IconPulse size={40} className="text-gold-400" />
          </div>
          <h2 className="text-3xl font-bold text-white">Anti Loss</h2>
          <p className="text-gray-400 mt-2">Software de Gerenciamento</p>
        </div>

        <div className="bg-dark-400 p-8 rounded-lg shadow-lg border border-dark-200">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-400 mb-1">
                Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <IconMail size={20} className="text-gray-500" />
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-dark-200 rounded-lg bg-dark-200 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold-400 focus:border-transparent"
                  placeholder="seu@email.com"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-400 mb-1">
                Senha
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <IconLock size={20} className="text-gray-500" />
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-dark-200 rounded-lg bg-dark-200 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold-400 focus:border-transparent"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </div>
              <p className="mt-1 text-sm text-gray-400">Mínimo de 6 caracteres</p>
            </div>

            <div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center py-2 px-4 border border-transparent rounded-lg shadow-sm text-white bg-gold-500 hover:bg-gold-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gold-400 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  'Entrar'
                )}
              </button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-dark-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-dark-400 text-gray-400">ou</span>
              </div>
            </div>

            <button
              onClick={handleSignUp}
              disabled={isLoading}
              className="w-full flex items-center justify-center py-2 px-4 border border-dark-100 rounded-lg shadow-sm text-gray-300 bg-transparent hover:bg-dark-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gold-400 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Criar nova conta
            </button>
          </form>

          <div className="mt-6 bg-dark-700/50 rounded-lg p-4">
            <div className="flex items-start">
              <IconAlert size={20} className="text-yellow-500 mt-0.5 mr-3 flex-shrink-0" />
              <p className="text-sm text-gray-400">
                Ao criar uma conta, você concorda com nossos{' '}
                <a href="#" className="text-gold-400 hover:text-gold-400">
                  Termos de Serviço
                </a>{' '}
                e{' '}
                <a href="#" className="text-gold-400 hover:text-gold-400">
                  Política de Privacidade
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;