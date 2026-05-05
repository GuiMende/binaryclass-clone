import React, { useEffect } from 'react';
import { Server, Database, Play, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const MockBackend = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Mock da API para funcionar no ambiente de desenvolvimento
    const mockApi = () => {
      // Cria dados de usuário fictícios na sessão
      const mockUser = {
        document: '123.456.789-00',
        name: 'Usuário de Teste',
        email: 'usuario@teste.com'
      };

      // Armazena no localStorage (simulando sessão)
      localStorage.setItem('mockUser', JSON.stringify(mockUser));
      
      // Cria operações de exemplo
      const mockOperations = [
        {
          id: '1',
          type: 'CALL',
          amount: 50,
          result: 45,
          createdAt: new Date(new Date().setHours(new Date().getHours() - 2)).toISOString()
        },
        {
          id: '2',
          type: 'PUT',
          amount: 50,
          result: -50,
          createdAt: new Date(new Date().setHours(new Date().getHours() - 3)).toISOString()
        },
        {
          id: '3',
          type: 'CALL',
          amount: 75,
          result: 67.5,
          createdAt: new Date(new Date().setHours(new Date().getHours() - 5)).toISOString()
        },
        {
          id: '4',
          type: 'PUT',
          amount: 100,
          result: 90,
          createdAt: new Date(new Date().setDate(new Date().getDate() - 1)).toISOString()
        },
        {
          id: '5',
          type: 'CALL',
          amount: 50,
          result: -50,
          createdAt: new Date(new Date().setDate(new Date().getDate() - 1)).toISOString()
        }
      ];
      
      localStorage.setItem('mockOperations', JSON.stringify(mockOperations));
      
      // Cria metas diárias de exemplo
      const mockDailyGoal = {
        targetProfit: 200,
        maxLoss: 100,
        currentProfit: 202.5,
        currentLoss: 50,
        operationsCount: 3,
        maxOperations: 15
      };
      
      localStorage.setItem('mockDailyGoal', JSON.stringify(mockDailyGoal));
      
      // Cria configurações de exemplo
      const mockSettings = {
        dailyTargetProfit: 200,
        dailyMaxLoss: 100,
        dailyMaxOperations: 15,
        
        weeklyTargetProfit: 1000,
        weeklyMaxLoss: 500,
        weeklyMaxOperations: 75,
        
        monthlyTargetProfit: 4000,
        monthlyMaxLoss: 2000,
        monthlyMaxOperations: 300,
        
        defaultEntryAmount: 50,
        enableMartingale: true,
        martingaleMultiplier: 2,
        maxMartingaleLevel: 3
      };
      
      localStorage.setItem('mockSettings', JSON.stringify(mockSettings));
      
      // Redireciona para o dashboard após configurar os dados
      navigate('/');
    };
    
    // Check if mock was already initialized
    if (!localStorage.getItem('mockUser')) {
      mockApi();
    }
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-dark-700 p-6">
      <div className="max-w-2xl w-full">
        <div className="bg-dark-400 border border-dark-200 rounded-lg shadow-lg p-6">
          <div className="flex flex-col items-center mb-8">
            <div className="p-3 bg-blue-900/30 rounded-full mb-4">
              <Server size={48} className="text-blue-400" />
            </div>
            <h1 className="text-2xl font-bold text-white text-center">Modo de Demonstração</h1>
            <p className="text-gray-400 text-center mt-2">
              Este é um ambiente de demonstração com dados fictícios para testar o sistema.
            </p>
          </div>
          
          <div className="bg-yellow-900/20 border border-yellow-800/50 rounded-lg p-4 mb-6">
            <div className="flex items-start">
              <AlertCircle size={24} className="text-yellow-500 mr-3 mt-0.5" />
              <div>
                <h2 className="text-lg font-medium text-yellow-400 mb-1">Ambiente de Testes</h2>
                <p className="text-gray-300 text-sm">
                  Neste modo, o sistema está usando dados de exemplo armazenados localmente, sem conexão 
                  com o banco de dados real. Todas as alterações serão mantidas apenas na memória do navegador.
                </p>
              </div>
            </div>
          </div>
          
          <div className="space-y-4 mb-6">
            <div className="bg-dark-200 rounded-lg p-4">
              <div className="flex items-center">
                <Database size={24} className="text-purple-400 mr-3" />
                <div>
                  <h3 className="text-white font-medium">Dados Simulados</h3>
                  <p className="text-gray-400 text-sm mt-1">
                    Usuário, operações, metas e configurações fictícias foram criadas para demonstração.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-dark-200 rounded-lg p-4">
              <div className="flex items-center">
                <Server size={24} className="text-gold-400 mr-3" />
                <div>
                  <h3 className="text-white font-medium">API Mockada</h3>
                  <p className="text-gray-400 text-sm mt-1">
                    As operações de API estão sendo interceptadas e respondidas localmente.
                  </p>
                </div>
              </div>
            </div>
          </div>
          
          <button
            onClick={() => navigate('/')}
            className="w-full flex items-center justify-center py-3 bg-gold-500 hover:bg-gold-600 text-white font-medium rounded-lg transition-colors"
          >
            <Play size={18} className="mr-2" />
            Iniciar Demonstração
          </button>
          
          <p className="text-center text-gray-400 text-xs mt-4">
            Para implementar o sistema com o banco de dados real, configure o backend seguindo as instruções
            fornecidas na documentação.
          </p>
        </div>
      </div>
    </div>
  );
};

export default MockBackend;