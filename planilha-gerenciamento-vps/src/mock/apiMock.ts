import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { api } from '../services/api';

// Cria um adaptador mock para o axios
const mock = new MockAdapter(api);

// Mock para a rota de validação de autenticação
mock.onGet('/auth/validate').reply(() => {
  const mockUser = JSON.parse(localStorage.getItem('mockUser') || '{}');
  
  if (mockUser.document) {
    return [200, { user: mockUser }];
  } else {
    return [401, { error: 'Não autenticado' }];
  }
});

// Mock para buscar operações
mock.onGet('/operations').reply(() => {
  const mockOperations = JSON.parse(localStorage.getItem('mockOperations') || '[]');
  return [200, mockOperations];
});

// Mock para adicionar uma operação
mock.onPost('/operations').reply((config) => {
  const operation = JSON.parse(config.data);
  const mockOperations = JSON.parse(localStorage.getItem('mockOperations') || '[]');
  
  // Cria nova operação com ID e data
  const newOperation = {
    ...operation,
    id: Date.now().toString(),
    createdAt: new Date().toISOString()
  };
  
  // Adiciona à lista e salva
  mockOperations.unshift(newOperation);
  localStorage.setItem('mockOperations', JSON.stringify(mockOperations));
  
  // Atualiza as metas diárias
  const mockDailyGoal = JSON.parse(localStorage.getItem('mockDailyGoal') || '{}');
  
  if (operation.result > 0) {
    mockDailyGoal.currentProfit += operation.result;
  } else {
    mockDailyGoal.currentLoss += Math.abs(operation.result);
  }
  
  mockDailyGoal.operationsCount += 1;
  localStorage.setItem('mockDailyGoal', JSON.stringify(mockDailyGoal));
  
  return [201, { message: 'Operação registrada com sucesso' }];
});

// Mock para buscar metas diárias
mock.onGet('/goals/daily').reply(() => {
  const mockDailyGoal = JSON.parse(localStorage.getItem('mockDailyGoal') || '{}');
  return [200, mockDailyGoal];
});

// Mock para buscar configurações
mock.onGet('/settings').reply(() => {
  const mockSettings = JSON.parse(localStorage.getItem('mockSettings') || '{}');
  return [200, mockSettings];
});

// Mock para salvar configurações
mock.onPost('/settings').reply((config) => {
  const settings = JSON.parse(config.data);
  localStorage.setItem('mockSettings', JSON.stringify(settings));
  
  // Atualiza metas diárias com base nas novas configurações
  const mockDailyGoal = JSON.parse(localStorage.getItem('mockDailyGoal') || '{}');
  mockDailyGoal.targetProfit = settings.dailyTargetProfit;
  mockDailyGoal.maxLoss = settings.dailyMaxLoss;
  mockDailyGoal.maxOperations = settings.dailyMaxOperations;
  
  localStorage.setItem('mockDailyGoal', JSON.stringify(mockDailyGoal));
  
  return [200, { message: 'Configurações salvas com sucesso' }];
});

export default mock;