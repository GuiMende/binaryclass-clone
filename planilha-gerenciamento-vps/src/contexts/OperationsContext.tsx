import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

export type OperationType = 'CALL' | 'PUT';

export interface Operation {
  id: string;
  type: OperationType;
  amount: number;
  result: number;
  createdAt: string;
}

export interface DailyGoal {
  targetProfit: number;
  maxLoss: number;
  currentProfit: number;
  currentLoss: number;
  operationsCount: number;
  maxOperations: number;
}

interface OperationsContextType {
  operations: Operation[];
  dailyGoal: DailyGoal;
  isBlocked: boolean;
  addOperation: (operation: Omit<Operation, 'id' | 'createdAt'>) => Promise<void>;
  updateOperation: (id: string, operation: Omit<Operation, 'id' | 'createdAt'>) => Promise<void>;
  deleteOperation: (id: string) => Promise<void>;
  fetchOperations: () => Promise<void>;
  fetchDailyGoal: () => Promise<void>;
  isLoading: boolean;
}

const defaultDailyGoal: DailyGoal = {
  targetProfit: 0,
  maxLoss: 0,
  currentProfit: 0,
  currentLoss: 0,
  operationsCount: 0,
  maxOperations: 0,
};

const OperationsContext = createContext<OperationsContextType>({
  operations: [],
  dailyGoal: defaultDailyGoal,
  isBlocked: false,
  addOperation: async () => {},
  updateOperation: async () => {},
  deleteOperation: async () => {},
  fetchOperations: async () => {},
  fetchDailyGoal: async () => {},
  isLoading: false,
});

export const useOperations = () => useContext(OperationsContext);

interface OperationsProviderProps {
  children: ReactNode;
}

export const OperationsProvider = ({ children }: OperationsProviderProps) => {
  const [operations, setOperations] = useState<Operation[]>([]);
  const [dailyGoal, setDailyGoal] = useState<DailyGoal>(defaultDailyGoal);
  const [isBlocked, setIsBlocked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { isAuthenticated } = useAuth();

  const fetchOperations = async () => {
    setIsLoading(true);
    try {
      if (!isAuthenticated) return;

      const { data } = await api.get('/operations');
      const validOperations = (data.operations || []).map((op: any) => {
        const created = op.createdAt ? new Date(op.createdAt).toISOString() : new Date().toISOString();
        return {
          ...op,
          amount: Number(op.amount),
          result: Number(op.result),
          createdAt: created,
        } as Operation;
      });

      setOperations(validOperations);
    } catch (error) {
      console.error('Error fetching operations:', error);
      toast.error('Erro ao carregar operações');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDailyGoal = async () => {
    try {
      if (!isAuthenticated) return;

      const { data } = await api.get('/goals/daily');
      const newDailyGoal = data.dailyGoal || defaultDailyGoal;
      setDailyGoal(newDailyGoal);

      const reachedOpLimit = newDailyGoal.maxOperations > 0 && newDailyGoal.operationsCount >= newDailyGoal.maxOperations;
      const reachedLossLimit = newDailyGoal.maxLoss > 0 && newDailyGoal.currentLoss >= newDailyGoal.maxLoss;
      setIsBlocked(reachedOpLimit || reachedLossLimit);
    } catch (error) {
      console.error('Error fetching daily goals:', error);
      toast.error('Erro ao carregar metas diárias');
    }
  };

  const addOperation = async (operation: Omit<Operation, 'id' | 'createdAt'>) => {
    try {
      if (!isAuthenticated) throw new Error('User not authenticated');

      await api.post('/operations', operation);

      await Promise.all([
        fetchOperations(),
        fetchDailyGoal()
      ]);

      toast.success('Operação registrada com sucesso');
    } catch (error) {
      console.error('Error adding operation:', error);
      toast.error('Erro ao registrar operação');
    }
  };

  const updateOperation = async (id: string, operation: Omit<Operation, 'id' | 'createdAt'>) => {
    try {
      if (!isAuthenticated) throw new Error('User not authenticated');

      await api.put(`/operations/${id}`, operation);

      await Promise.all([
        fetchOperations(),
        fetchDailyGoal()
      ]);

      toast.success('Operação atualizada com sucesso');
    } catch (error) {
      console.error('Error updating operation:', error);
      toast.error('Erro ao atualizar operação');
    }
  };

  const deleteOperation = async (id: string) => {
    try {
      if (!isAuthenticated) throw new Error('User not authenticated');

      await api.delete(`/operations/${id}`);

      await Promise.all([
        fetchOperations(),
        fetchDailyGoal()
      ]);

      toast.success('Operação removida');
    } catch (error) {
      console.error('Error deleting operation:', error);
      toast.error('Erro ao remover operação');
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setOperations([]);
      setDailyGoal(defaultDailyGoal);
      setIsBlocked(false);
      return;
    }
    fetchOperations();
    fetchDailyGoal();
  }, [isAuthenticated]);

  return (
    <OperationsContext.Provider
      value={{
        operations,
        dailyGoal,
        isBlocked,
        addOperation,
        updateOperation,
        deleteOperation,
        fetchOperations,
        fetchDailyGoal,
        isLoading,
      }}
    >
      {children}
    </OperationsContext.Provider>
  );
};