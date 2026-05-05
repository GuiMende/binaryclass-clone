import React, { useEffect, useMemo, useState } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, registerables } from 'chart.js';
import { useNavigate } from 'react-router-dom';
import { IconBuy, IconSell } from '../components/Icons';
import { useOperations } from '../contexts/OperationsContext';
import { api } from '../services/api';

ChartJS.register(...registerables);

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value || 0);

const parseCurrencyInput = (value: string) => {
  const cleaned = value.replace(/[^0-9,.-]/g, '').replace(/-/g, '').replace(/\./g, '').replace(/,/g, '.');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const Dashboard = () => {
  const { dailyGoal, operations, addOperation, isBlocked } = useOperations();
  const [amountInput, setAmountInput] = useState('');
  const [operationType, setOperationType] = useState<'CALL' | 'PUT' | null>(null);
  const [resultInput, setResultInput] = useState('');
  const [resultMode, setResultMode] = useState<'GAIN' | 'LOSS' | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [cashBalance, setCashBalance] = useState(0);
  const [showConfigPopup, setShowConfigPopup] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const loadCashBalance = async () => {
      try {
        const { data } = await api.get('/settings');
        const s = data?.settings;
        const value = Number(s?.defaultEntryAmount ?? 0);
        setCashBalance(Number.isFinite(value) ? value : 0);
        // If all key settings are 0 (not configured), show the config popup
        if (
          Number(s?.dailyTargetProfit ?? 0) === 0 &&
          Number(s?.dailyMaxLoss ?? 0) === 0 &&
          Number(s?.dailyMaxOperations ?? 0) === 0 &&
          Number(s?.defaultEntryAmount ?? 0) === 0
        ) {
          setShowConfigPopup(true);
        }
      } catch { /* silent */ }
    };
    loadCashBalance();
  }, []);

  const handleAmountBlur = () => {
    const numeric = parseCurrencyInput(amountInput);
    setAmountInput(numeric ? formatCurrency(numeric) : '');
  };

  const handleResultBlur = () => {
    const numeric = parseCurrencyInput(resultInput);
    setResultInput(numeric ? formatCurrency(numeric) : '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!operationType) { setValidationError('Selecione o tipo de operação (Compra ou Venda).'); return; }
    if (!resultMode) { setValidationError('Selecione se o resultado foi Ganho ou Perda.'); return; }
    if (!amountInput.trim()) { setValidationError('Preencha o valor da entrada.'); return; }
    if (!resultInput.trim()) { setValidationError('Preencha o resultado da operação.'); return; }
    const amountValue = parseCurrencyInput(amountInput);
    const resultValue = parseCurrencyInput(resultInput);
    if (!amountValue || !resultValue) { setValidationError('Informe valores válidos para entrada e resultado.'); return; }
    const signedResult = resultMode === 'LOSS' ? -Math.abs(resultValue) : Math.abs(resultValue);
    addOperation({ type: operationType, amount: amountValue, result: signedResult });
    setAmountInput(''); setResultInput(''); setResultMode(null); setOperationType(null); setValidationError(null);
  };

  const currentProfit = dailyGoal?.currentProfit ?? 0;
  const currentLoss = dailyGoal?.currentLoss ?? 0;
  const targetProfit = dailyGoal?.targetProfit ?? 0;
  const maxLoss = dailyGoal?.maxLoss ?? 0;
  const operationsCount = dailyGoal?.operationsCount ?? 0;
  const maxOperations = dailyGoal?.maxOperations ?? 0;
  const totalResult = useMemo(() => operations.reduce((sum, op) => sum + (op.result ?? 0), 0), [operations]);
  const totalBalance = useMemo(() => cashBalance + totalResult, [cashBalance, totalResult]);
  const todayProfit = useMemo(() => {
    const todayKey = new Date().toDateString();
    return operations.reduce((sum, op) => new Date(op.createdAt).toDateString() === todayKey ? sum + (op.result ?? 0) : sum, 0);
  }, [operations]);
  const profitPercentage = targetProfit > 0 ? Math.min((currentProfit / targetProfit) * 100, 100) : 0;
  const lossPercentage = maxLoss > 0 ? Math.min((currentLoss / maxLoss) * 100, 100) : 0;
  const operationsPercentage = maxOperations > 0 ? Math.min((operationsCount / maxOperations) * 100, 100) : 0;

  const today = new Date();
  const last7Days = Array.from({ length: 7 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - (6 - i)); return d; });
  const weeklyData = last7Days.map(date => operations.filter(op => new Date(op.createdAt).toDateString() === date.toDateString()).reduce((s, op) => s + op.result, 0));
  const weekLabels = last7Days.map(date => date.toLocaleDateString('pt-BR', { weekday: 'short' }));

  const dailyData = {
    labels: weekLabels,
    datasets: [{
      label: 'Lucro Diário (R$)', data: weeklyData,
      backgroundColor: 'rgba(212, 175, 55, 0.12)', borderColor: 'rgba(212, 175, 55, 0.8)',
      borderWidth: 2, tension: 0.4, fill: true,
      pointBackgroundColor: 'rgba(212, 175, 55, 1)', pointBorderColor: '#06050a', pointBorderWidth: 2,
    }],
  };

  const operationsByType = {
    labels: ['COMPRA', 'VENDA'],
    datasets: [{
      data: [operations.filter(op => op.type === 'CALL').length, operations.filter(op => op.type === 'PUT').length],
      backgroundColor: ['rgba(212, 175, 55, 0.5)', 'rgba(239, 68, 68, 0.5)'],
      borderColor: ['rgba(212, 175, 55, 0.8)', 'rgba(239, 68, 68, 0.8)'],
      borderWidth: 1, borderRadius: 8,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { grid: { color: 'rgba(212,175,55,0.06)' }, ticks: { color: 'rgba(255,255,255,0.35)', font: { family: 'Manrope', size: 11 } } },
      x: { grid: { display: false }, ticks: { color: 'rgba(255,255,255,0.35)', font: { family: 'Manrope', size: 11 } } },
    },
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* ─── STAT CARDS ─── */}
      <div className="grid-4">
        {/* Balance */}
        <div className="glass-card content-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Saldo Total</span>
              <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: totalBalance >= 0 ? 'var(--gold-main)' : '#f87171' }}>{formatCurrency(totalBalance)}</p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 12 }}>
            <span className="text-muted">Lucro de Hoje</span>
            <span style={{ fontWeight: 600, color: todayProfit >= 0 ? 'var(--gold-main)' : '#f87171' }}>{formatCurrency(todayProfit)}</span>
          </div>
        </div>

        {/* Daily Target */}
        <div className="glass-card content-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Meta Diária</span>
              <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>R$ {targetProfit.toFixed(2)}</p>
            </div>
          </div>
          <div className="progress-track"><div className="progress-fill blue" style={{ width: `${profitPercentage}%` }} /></div>
          <span className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>{Math.round(profitPercentage)}% atingido</span>
        </div>

        {/* Stop Loss */}
        <div className="glass-card content-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Stop Loss</span>
              <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: '#f87171' }}>R$ {maxLoss.toFixed(2)}</p>
            </div>
          </div>
          <div className="progress-track"><div className="progress-fill red" style={{ width: `${lossPercentage}%` }} /></div>
          <span className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>{Math.round(lossPercentage)}% do limite</span>
        </div>

        {/* Operations */}
        <div className="glass-card content-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Operações</span>
              <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{operationsCount}<span className="text-muted" style={{ fontSize: 16 }}>/{maxOperations}</span></p>
            </div>
          </div>
          <div className="progress-track"><div className="progress-fill purple" style={{ width: `${operationsPercentage}%` }} /></div>
          <span className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>Restantes: {maxOperations - operationsCount}</span>
        </div>
      </div>

      {/* ─── CHARTS + FORM ─── */}
      <div className="dashboard-content-grid">
        {/* Left: Charts + Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
          <div className="glass-card content-card">
            <h2>Desempenho da Semana</h2>
            <div style={{ height: 260 }}>
              <Line data={dailyData} options={chartOptions as any} />
            </div>
          </div>

          <div className="glass-card content-card">
            <h2>Histórico Recente</h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Valor</th>
                    <th>Resultado</th>
                    <th>Data/Hora</th>
                  </tr>
                </thead>
                <tbody>
                  {operations.slice(0, 5).map((op, index) => (
                    <tr key={op.id || index}>
                      <td><span className={`op-badge ${op.type === 'CALL' ? 'call' : 'put'}`}>{op.type === 'CALL' ? 'COMPRA' : 'VENDA'}</span></td>
                      <td>R$ {op.amount.toFixed(2)}</td>
                      <td style={{ color: op.result >= 0 ? 'var(--gold-main)' : '#f87171', fontWeight: 600 }}>{op.result >= 0 ? '+' : ''}R$ {op.result.toFixed(2)}</td>
                      <td className="text-muted">{new Date(op.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                    </tr>
                  ))}
                  {operations.length === 0 && (
                    <tr><td colSpan={4} style={{ textAlign: 'center', padding: '24px 16px' }} className="text-muted">Nenhuma operação registrada hoje</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Form + Bar + Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="glass-card content-card">
            <h2>Registrar Operação</h2>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="form-label">Tipo de Operação</label>
                <div className="grid-2">
                  <button type="button" className={`toggle-btn${operationType === 'CALL' ? ' active-gold' : ''}`} onClick={() => setOperationType('CALL')}>
                    <IconBuy size={16} /> COMPRA
                  </button>
                  <button type="button" className={`toggle-btn${operationType === 'PUT' ? ' active-red' : ''}`} onClick={() => setOperationType('PUT')}>
                    <IconSell size={16} /> VENDA
                  </button>
                </div>
              </div>
              <div>
                <label className="form-label">Valor da Entrada (R$)</label>
                <input type="text" inputMode="decimal" value={amountInput} onChange={(e) => setAmountInput(e.target.value)} onBlur={handleAmountBlur} placeholder="R$ 0,00" className="form-input" disabled={isBlocked} required />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label className="form-label" style={{ margin: 0 }}>Resultado (R$)</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className={`toggle-btn${resultMode === 'GAIN' ? ' active-gold' : ''}`} style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => setResultMode('GAIN')} disabled={isBlocked}>Ganho</button>
                    <button type="button" className={`toggle-btn${resultMode === 'LOSS' ? ' active-red' : ''}`} style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => setResultMode('LOSS')} disabled={isBlocked}>Perda</button>
                  </div>
                </div>
                <input type="text" inputMode="decimal" value={resultInput} onChange={(e) => setResultInput(e.target.value)} onBlur={handleResultBlur} placeholder="R$ 0,00" className="form-input" disabled={isBlocked} required />
              </div>
              <button type="submit" className="btn btn-primary" disabled={isBlocked} style={{ width: '100%', padding: '14px 18px' }}>Registrar Operação</button>
              {isBlocked && <p style={{ textAlign: 'center', fontSize: 13, color: '#f87171' }}>Operações bloqueadas por hoje. Limite atingido.</p>}
            </form>
          </div>

          <div className="glass-card content-card">
            <h2>Tipos de Operações</h2>
            <div style={{ height: 180 }}>
              <Bar data={operationsByType} options={{ ...chartOptions, indexAxis: 'y' as const } as any} />
            </div>
          </div>

          <div className="glass-card content-card">
            <h2>Resumo</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {[
                { label: 'Operações Totais', value: operations.length, color: 'var(--text)' },
                { label: 'Vencedoras', value: operations.filter(op => op.result > 0).length, color: 'var(--gold-main)' },
                { label: 'Perdedoras', value: operations.filter(op => op.result < 0).length, color: '#f87171' },
                { label: 'Taxa de Acerto', value: operations.length > 0 ? `${Math.round((operations.filter(op => op.result > 0).length / operations.length) * 100)}%` : '0%', color: 'var(--text)' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <span className="text-muted" style={{ fontSize: 13 }}>{item.label}</span>
                  <span style={{ fontWeight: 700, color: item.color, fontSize: 14 }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Validation Modal */}
      {validationError && (
        <div className="modal-overlay">
          <div className="modal-backdrop" onClick={() => setValidationError(null)} />
          <div className="glass-card modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Atenção</h3>
              <button className="icon-btn" onClick={() => setValidationError(null)} style={{ width: 32, height: 32, borderRadius: 10 }}>×</button>
            </div>
            <p className="text-muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{validationError}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn btn-primary" onClick={() => setValidationError(null)} style={{ padding: '10px 24px' }}>Entendi</button>
            </div>
          </div>
        </div>
      )}

      {/* First-time config popup */}
      {showConfigPopup && (
        <div className="modal-overlay">
          <div className="modal-backdrop" />
          <div className="glass-card modal-content" style={{ maxWidth: 420, textAlign: 'center' }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Bem-vindo ao Anti Loss!</h3>
            <p className="text-muted" style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
              Para começar a usar o sistema, você precisa configurar suas metas de operação: <strong style={{ color: 'var(--gold-main)' }}>Saldo Total</strong>, <strong style={{ color: 'var(--gold-main)' }}>Meta Diária</strong>, <strong style={{ color: 'var(--gold-main)' }}>Stop Loss</strong> e <strong style={{ color: 'var(--gold-main)' }}>Operações</strong>.
            </p>
            <button
              className="btn btn-primary"
              onClick={() => { setShowConfigPopup(false); navigate('/configuracoes'); }}
              style={{ padding: '12px 32px', fontSize: 15, width: '100%' }}
            >
              Configurar Agora
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
