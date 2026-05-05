import React, { useState, useEffect, useCallback } from 'react';
import { IconSave, IconShieldStop, IconCrosshair, IconCoinPlus, IconCalendar, IconPulse, IconHourglass } from '../components/Icons';
import { useOperations } from '../contexts/OperationsContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';

interface UserSettings {
  dailyTargetProfit: number;
  dailyMaxLoss: number;
  dailyMaxOperations: number;
  weeklyTargetProfit: number;
  weeklyMaxLoss: number;
  weeklyMaxOperations: number;
  monthlyTargetProfit: number;
  monthlyMaxLoss: number;
  monthlyMaxOperations: number;
  defaultEntryAmount: number;
  enableMartingale: boolean;
  martingaleMultiplier: number;
  maxMartingaleLevel: number;
}

const defaultSettings: UserSettings = {
  dailyTargetProfit: 0,
  dailyMaxLoss: 0,
  dailyMaxOperations: 0,
  weeklyTargetProfit: 0,
  weeklyMaxLoss: 0,
  weeklyMaxOperations: 0,
  monthlyTargetProfit: 0,
  monthlyMaxLoss: 0,
  monthlyMaxOperations: 0,
  defaultEntryAmount: 0,
  enableMartingale: false,
  martingaleMultiplier: 2,
  maxMartingaleLevel: 3,
};

const DAYS_IN_WEEK = 7;
const getDaysInMonth = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
};
const getWeeksInMonth = () => getDaysInMonth() / DAYS_IN_WEEK;

type TabKey = 'daily' | 'weekly' | 'monthly' | 'operation';

const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'daily', label: 'Metas Diárias', icon: <IconCalendar size={16} /> },
  { key: 'weekly', label: 'Metas Semanais', icon: <IconCalendar size={16} /> },
  { key: 'monthly', label: 'Metas Mensais', icon: <IconCalendar size={16} /> },
  { key: 'operation', label: 'Operação', icon: <IconCrosshair size={16} /> },
];

/* ─── Currency format helpers ─── */
const centsToDisplay = (cents: number): string => {
  if (cents === 0) return '';
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });
};

const valueToCents = (v: number): number => Math.round(v * 100);

/* ─── Reusable field (defined OUTSIDE the component to avoid remounting) ─── */
const CurrencyField = React.memo(({ name, value, label, desc, icon, iconColor, onChange }: {
  name: string; value: number; label: string; desc: string;
  icon: React.ReactNode; iconColor: string;
  onChange: (name: string, value: number) => void;
}) => {
  const [cents, setCents] = useState(() => valueToCents(value));

  // Sync from parent when value changes externally (e.g. period sync)
  useEffect(() => { setCents(valueToCents(value)); }, [value]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Extract only digits from input
    const digits = e.target.value.replace(/\D/g, '');
    const newCents = parseInt(digits || '0', 10);
    setCents(newCents);
    onChange(name, newCents / 100);
  };

  return (
    <div className="glass-card content-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center',
          background: iconColor, border: '1px solid var(--border)',
        }}>{icon}</div>
        <span style={{ fontWeight: 700, fontSize: 15 }}>{label}</span>
      </div>
      <p className="text-muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 14 }}>{desc}</p>
      <input
        type="text" inputMode="numeric" name={name}
        value={centsToDisplay(cents)} onChange={handleInput}
        placeholder="R$ 0,00"
        className="form-input"
        style={{ paddingLeft: 16 }}
      />
    </div>
  );
});

const IntegerField = React.memo(({ name, value, label, desc, icon, iconColor, onChange }: {
  name: string; value: number; label: string; desc: string;
  icon: React.ReactNode; iconColor: string;
  onChange: (name: string, value: number) => void;
}) => {
  const [text, setText] = useState(value > 0 ? String(value) : '');

  useEffect(() => { setText(value > 0 ? String(Math.round(value)) : ''); }, [value]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setText(raw);
    onChange(name, parseInt(raw || '0', 10));
  };

  return (
    <div className="glass-card content-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center',
          background: iconColor, border: '1px solid var(--border)',
        }}>{icon}</div>
        <span style={{ fontWeight: 700, fontSize: 15 }}>{label}</span>
      </div>
      <p className="text-muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 14 }}>{desc}</p>
      <input
        type="text" inputMode="numeric" name={name}
        value={text} onChange={handleInput}
        placeholder="0"
        className="form-input"
        style={{ paddingLeft: 16 }}
      />
    </div>
  );
});

const Settings = () => {
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('daily');
  const { fetchDailyGoal } = useOperations();

  useEffect(() => {
    const loadSettings = async () => {
      setIsLoading(true);
      try {
        const { data } = await api.get('/settings');
        if (data?.settings) setSettings(data.settings);
      } catch {
        toast.error('Erro ao carregar configurações');
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  /* ─── sync helpers ─── */
  const syncValues = (name: string, numericValue: number, prev: UserSettings): UserSettings => {
    const next = { ...prev };

    const profitKeys = { daily: 'dailyTargetProfit', weekly: 'weeklyTargetProfit', monthly: 'monthlyTargetProfit' } as const;
    const lossKeys = { daily: 'dailyMaxLoss', weekly: 'weeklyMaxLoss', monthly: 'monthlyMaxLoss' } as const;
    const opsKeys = { daily: 'dailyMaxOperations', weekly: 'weeklyMaxOperations', monthly: 'monthlyMaxOperations' } as const;

    const DAYS_IN_MONTH = getDaysInMonth();
    const WEEKS_IN_MONTH = getWeeksInMonth();

    const applyProfit = (source: 'daily' | 'weekly' | 'monthly') => {
      if (source === 'daily') { next[profitKeys.weekly] = numericValue * DAYS_IN_WEEK; next[profitKeys.monthly] = numericValue * DAYS_IN_MONTH; }
      else if (source === 'weekly') { next[profitKeys.daily] = numericValue / DAYS_IN_WEEK; next[profitKeys.monthly] = numericValue * WEEKS_IN_MONTH; }
      else { next[profitKeys.weekly] = numericValue / WEEKS_IN_MONTH; next[profitKeys.daily] = numericValue / DAYS_IN_MONTH; }
    };
    const applyLoss = (source: 'daily' | 'weekly' | 'monthly') => {
      if (source === 'daily') { next[lossKeys.weekly] = numericValue * DAYS_IN_WEEK; next[lossKeys.monthly] = numericValue * DAYS_IN_MONTH; }
      else if (source === 'weekly') { next[lossKeys.daily] = numericValue / DAYS_IN_WEEK; next[lossKeys.monthly] = numericValue * WEEKS_IN_MONTH; }
      else { next[lossKeys.weekly] = numericValue / WEEKS_IN_MONTH; next[lossKeys.daily] = numericValue / DAYS_IN_MONTH; }
    };
    const applyOps = (source: 'daily' | 'weekly' | 'monthly') => {
      if (source === 'daily') { next[opsKeys.weekly] = numericValue * DAYS_IN_WEEK; next[opsKeys.monthly] = numericValue * DAYS_IN_MONTH; }
      else if (source === 'weekly') { next[opsKeys.daily] = numericValue / DAYS_IN_WEEK; next[opsKeys.monthly] = numericValue * WEEKS_IN_MONTH; }
      else { next[opsKeys.weekly] = numericValue / WEEKS_IN_MONTH; next[opsKeys.daily] = numericValue / DAYS_IN_MONTH; }
    };

    switch (name) {
      case profitKeys.daily: next[profitKeys.daily] = numericValue; applyProfit('daily'); break;
      case profitKeys.weekly: next[profitKeys.weekly] = numericValue; applyProfit('weekly'); break;
      case profitKeys.monthly: next[profitKeys.monthly] = numericValue; applyProfit('monthly'); break;
      case lossKeys.daily: next[lossKeys.daily] = numericValue; applyLoss('daily'); break;
      case lossKeys.weekly: next[lossKeys.weekly] = numericValue; applyLoss('weekly'); break;
      case lossKeys.monthly: next[lossKeys.monthly] = numericValue; applyLoss('monthly'); break;
      case opsKeys.daily: next[opsKeys.daily] = numericValue; applyOps('daily'); break;
      case opsKeys.weekly: next[opsKeys.weekly] = numericValue; applyOps('weekly'); break;
      case opsKeys.monthly: next[opsKeys.monthly] = numericValue; applyOps('monthly'); break;
      case 'defaultEntryAmount': next.defaultEntryAmount = numericValue; break;
      case 'martingaleMultiplier': next.martingaleMultiplier = numericValue; break;
      case 'maxMartingaleLevel': next.maxMartingaleLevel = numericValue; break;
    }
    return next;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, type, checked } = e.target;
    setSettings(prev => {
      if (type === 'checkbox') return { ...prev, [name]: checked } as UserSettings;
      return prev;
    });
  };

  const handleFieldChange = useCallback((name: string, numericValue: number) => {
    setSettings(prev => syncValues(name, numericValue, prev));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await api.post('/settings', settings);
      await fetchDailyGoal();
      toast.success('Configurações salvas com sucesso!');
    } catch {
      toast.error('Erro ao salvar configurações');
    } finally {
      setIsLoading(false);
    }
  };

  const resetToDefault = () => {
    if (window.confirm('Tem certeza que deseja restaurar as configurações padrão?')) {
      setSettings(defaultSettings);
      toast.success('Configurações restauradas para o padrão');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.3 }}>Configurações</h1>
        <button type="button" onClick={resetToDefault} className="btn btn-ghost" style={{ fontSize: 13, padding: '10px 16px' }}>
          Restaurar padrões
        </button>
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ flexWrap: 'wrap' }}>
        {tabs.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`tab${activeTab === t.key ? ' active' : ''}`}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Daily */}
        {activeTab === 'daily' && (
          <div className="grid-3">
            <CurrencyField name="dailyTargetProfit" value={settings.dailyTargetProfit} label="Meta de Lucro Diário" desc="Ao atingir, o sistema sugere parar de operar." icon={<IconCrosshair size={20} style={{ color: 'var(--gold-main)' }} />} iconColor="rgba(212,175,55,0.12)" onChange={handleFieldChange} />
            <CurrencyField name="dailyMaxLoss" value={settings.dailyMaxLoss} label="Stop Loss Diário" desc="Ao atingir, o sistema bloqueia operações." icon={<IconShieldStop size={20} style={{ color: '#f87171' }} />} iconColor="rgba(239,68,68,0.1)" onChange={handleFieldChange} />
            <IntegerField name="dailyMaxOperations" value={settings.dailyMaxOperations} label="Operações Diário" desc="Máximo de operações por dia para evitar overtrading." icon={<IconHourglass size={20} style={{ color: '#a78bfa' }} />} iconColor="rgba(139,92,246,0.1)" onChange={handleFieldChange} />
          </div>
        )}

        {/* Weekly */}
        {activeTab === 'weekly' && (
          <div className="grid-3">
            <CurrencyField name="weeklyTargetProfit" value={settings.weeklyTargetProfit} label="Meta de Lucro Semanal" desc="Meta de lucro semanal para acompanhamento." icon={<IconCrosshair size={20} style={{ color: 'var(--gold-main)' }} />} iconColor="rgba(212,175,55,0.12)" onChange={handleFieldChange} />
            <CurrencyField name="weeklyMaxLoss" value={settings.weeklyMaxLoss} label="Stop Loss Semanal" desc="Limite máximo de perda semanal." icon={<IconShieldStop size={20} style={{ color: '#f87171' }} />} iconColor="rgba(239,68,68,0.1)" onChange={handleFieldChange} />
            <IntegerField name="weeklyMaxOperations" value={settings.weeklyMaxOperations} label="Operações Semanal" desc="Máximo de operações semanal." icon={<IconHourglass size={20} style={{ color: '#a78bfa' }} />} iconColor="rgba(139,92,246,0.1)" onChange={handleFieldChange} />
          </div>
        )}

        {/* Monthly */}
        {activeTab === 'monthly' && (
          <div className="grid-3">
            <CurrencyField name="monthlyTargetProfit" value={settings.monthlyTargetProfit} label="Meta de Lucro Mensal" desc="Meta de lucro mensal para acompanhamento." icon={<IconCrosshair size={20} style={{ color: 'var(--gold-main)' }} />} iconColor="rgba(212,175,55,0.12)" onChange={handleFieldChange} />
            <CurrencyField name="monthlyMaxLoss" value={settings.monthlyMaxLoss} label="Stop Loss Mensal" desc="Limite máximo de perda mensal." icon={<IconShieldStop size={20} style={{ color: '#f87171' }} />} iconColor="rgba(239,68,68,0.1)" onChange={handleFieldChange} />
            <IntegerField name="monthlyMaxOperations" value={settings.monthlyMaxOperations} label="Operações Mensal" desc="Máximo de operações mensal." icon={<IconHourglass size={20} style={{ color: '#a78bfa' }} />} iconColor="rgba(139,92,246,0.1)" onChange={handleFieldChange} />
          </div>
        )}

        {/* Operation */}
        {activeTab === 'operation' && (
          <div className="grid-2">
            <CurrencyField name="defaultEntryAmount" value={settings.defaultEntryAmount} label="Saldo em Caixa" desc="Suas operações serão aplicadas sobre esse valor para calcular o saldo total." icon={<IconCoinPlus size={20} style={{ color: '#60a5fa' }} />} iconColor="rgba(96,165,250,0.1)" onChange={handleFieldChange} />

            <div className="glass-card content-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center',
                  background: 'rgba(251,146,60,0.1)', border: '1px solid var(--border)',
                }}>
                  <IconPulse size={20} style={{ color: '#fb923c' }} />
                </div>
                <span style={{ fontWeight: 700, fontSize: 15 }}>Gerenciamento de Martingale</span>
              </div>
              <p className="text-muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 16 }}>
                Configure o sistema de martingale para recuperação de perdas.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Toggle */}
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    name="enableMartingale"
                    checked={settings.enableMartingale}
                    onChange={handleChange}
                    className="custom-checkbox"
                  />
                  <span style={{ fontWeight: 600, fontSize: 14 }}>Habilitar Martingale</span>
                </label>

                {/* Multiplier */}
                <div>
                  <label className="form-label">Multiplicador</label>
                  <input
                    type="text" inputMode="decimal" name="martingaleMultiplier"
                    value={settings.martingaleMultiplier}
                    onChange={(e) => handleFieldChange('martingaleMultiplier', parseFloat(e.target.value) || 0)} min="1" step="0.1"
                    disabled={!settings.enableMartingale}
                    className="form-input"
                  />
                  <p className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>
                    Valor pelo qual a entrada será multiplicada após uma perda
                  </p>
                </div>

                {/* Max Level */}
                <div>
                  <label className="form-label">Nível Máximo</label>
                  <input
                    type="text" inputMode="numeric" name="maxMartingaleLevel"
                    value={settings.maxMartingaleLevel}
                    onChange={(e) => handleFieldChange('maxMartingaleLevel', parseInt(e.target.value) || 0)} min="1" step="1"
                    disabled={!settings.enableMartingale}
                    className="form-input"
                  />
                  <p className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>
                    Número máximo de martingales consecutivos
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Save button */}
        <div style={{
          display: 'flex', justifyContent: 'flex-end',
          paddingTop: 16, borderTop: '1px solid var(--border)',
          position: 'sticky', bottom: 16,
        }}>
          <button type="submit" disabled={isLoading} className="btn btn-primary" style={{ padding: '14px 28px' }}>
            {isLoading ? (
              <span style={{ width: 16, height: 16, border: '2px solid rgba(14,12,6,0.3)', borderTopColor: '#0e0c06', borderRadius: '50%', animation: 'spin 0.8s linear infinite', display: 'inline-block' }} />
            ) : (
              <IconSave size={18} />
            )}
            Salvar Configurações
          </button>
        </div>
      </form>
    </div>
  );
};

export default Settings;
