import React, { useState, useMemo, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { IconCalendar, IconSearch, IconFilter, IconDownload, IconEdit, IconTrash, IconClose, IconBuy, IconSell } from '../components/Icons';
import { useOperations, Operation, OperationType } from '../contexts/OperationsContext';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const VIRTUAL_ROW_HEIGHT = 56;

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value || 0);

const parseCurrencyInput = (value: string) => {
  const cleaned = value.replace(/[^0-9,.-]/g, '').replace(/-/g, '').replace(/\./g, '').replace(/,/g, '.');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatCurrencyFromInput = (value: string) => {
  const numeric = parseCurrencyInput(value);
  if (!value.trim()) return '';
  return numeric ? formatCurrency(numeric) : '';
};

const History = () => {
  const { operations, isLoading, updateOperation, deleteOperation } = useOperations();
  const [isEditing, setIsEditing] = useState(false);
  const [editingOperation, setEditingOperation] = useState<Operation | null>(null);
  const [editForm, setEditForm] = useState<{ type: OperationType; amount: string; result: string; resultMode: 'GAIN' | 'LOSS' }>({ type: 'CALL', amount: '', result: '', resultMode: 'GAIN' });
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [operationType, setOperationType] = useState<OperationType | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const parentRef = React.useRef<HTMLDivElement>(null);

  const filteredOperations = useMemo(() => {
    let filtered = operations;
    if (startDate || endDate || operationType !== 'ALL' || searchTerm) {
      filtered = operations.filter(op => {
        const opDate = op.createdAt ? new Date(op.createdAt) : new Date();
        const matchesStartDate = !startDate || opDate >= new Date(startDate);
        const matchesEndDate = !endDate || opDate <= new Date(endDate + 'T23:59:59');
        const matchesType = operationType === 'ALL' || op.type === operationType;
        const matchesSearch = !searchTerm || op.amount.toString().includes(searchTerm) || op.result.toString().includes(searchTerm);
        return matchesStartDate && matchesEndDate && matchesType && matchesSearch;
      });
    }
    return filtered.sort((a, b) => new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime());
  }, [operations, startDate, endDate, operationType, searchTerm]);

  const rowVirtualizer = useVirtualizer({
    count: filteredOperations.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => VIRTUAL_ROW_HEIGHT,
    overscan: 10,
  });

  const summary = useMemo(() => {
    const totalOperations = filteredOperations.length;
    const totalProfit = filteredOperations.reduce((sum, op) => sum + (op.result > 0 ? op.result : 0), 0);
    const totalLoss = Math.abs(filteredOperations.reduce((sum, op) => sum + (op.result < 0 ? op.result : 0), 0));
    return { totalOperations, totalProfit, totalLoss, netResult: totalProfit - totalLoss };
  }, [filteredOperations]);

  const resetFilters = useCallback(() => { setStartDate(''); setEndDate(''); setOperationType('ALL'); setSearchTerm(''); }, []);

  const exportToCsv = useCallback(() => {
    const headers = ['Data', 'Tipo', 'Valor', 'Resultado'];
    const rows = filteredOperations.map(op => [
      op.createdAt ? format(parseISO(op.createdAt), 'dd/MM/yyyy HH:mm:ss', { locale: ptBR }) : 'N/A',
      op.type === 'CALL' ? 'COMPRA' : 'VENDA', op.amount.toFixed(2), op.result.toFixed(2)
    ]);
    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url); link.setAttribute('download', `operacoes_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
  }, [filteredOperations]);

  const openEdit = (op: Operation) => {
    setEditingOperation(op);
    setEditForm({ type: op.type, amount: formatCurrency(op.amount), result: formatCurrency(Math.abs(op.result)), resultMode: op.result >= 0 ? 'GAIN' : 'LOSS' });
    setIsEditing(true);
  };

  const closeEdit = () => { setIsEditing(false); setEditingOperation(null); };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOperation) return;
    const amountValue = parseCurrencyInput(editForm.amount);
    const resultValue = parseCurrencyInput(editForm.result);
    const signedResult = editForm.resultMode === 'LOSS' ? -Math.abs(resultValue) : Math.abs(resultValue);
    await updateOperation(editingOperation.id, { type: editForm.type, amount: amountValue, result: signedResult });
    closeEdit();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.3 }}>Histórico de Operações</h1>
        <button className="btn btn-primary" onClick={exportToCsv} style={{ padding: '10px 20px' }}>
          <IconDownload size={16} /> Exportar CSV
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card content-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 auto' }}>
            <label className="form-label">Período</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: '1 1 140px' }}>
                <IconCalendar size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="form-input" style={{ paddingLeft: 38 }} />
              </div>
              <div style={{ position: 'relative', flex: '1 1 140px' }}>
                <IconCalendar size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="form-input" style={{ paddingLeft: 38 }} />
              </div>
            </div>
          </div>
          <div style={{ minWidth: 140 }}>
            <label className="form-label">Tipo</label>
            <select value={operationType} onChange={(e) => setOperationType(e.target.value as OperationType | 'ALL')} className="form-select">
              <option value="ALL">Todos</option>
              <option value="CALL">COMPRA</option>
              <option value="PUT">VENDA</option>
            </select>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label className="form-label">Pesquisar</label>
            <div style={{ position: 'relative' }}>
              <IconSearch size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
              <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="form-input" style={{ paddingLeft: 38 }} placeholder="Buscar valor..." />
            </div>
          </div>
          <button className="btn btn-ghost" onClick={resetFilters} style={{ padding: '12px 18px' }}>
            <IconFilter size={16} /> Limpar
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid-4">
        <div className="glass-card content-card">
          <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total de Operações</span>
          <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{summary.totalOperations}</p>
        </div>
        <div className="glass-card content-card">
          <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Lucro Total</span>
          <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: 'var(--gold-main)' }}>R$ {summary.totalProfit.toFixed(2)}</p>
        </div>
        <div className="glass-card content-card">
          <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Perda Total</span>
          <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: '#f87171' }}>R$ {summary.totalLoss.toFixed(2)}</p>
        </div>
        <div className="glass-card content-card">
          <span className="text-muted" style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Resultado Líquido</span>
          <p style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: summary.netResult >= 0 ? 'var(--gold-main)' : '#f87171' }}>
            {summary.netResult >= 0 ? '+' : ''}R$ {summary.netResult.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 760 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 120px', gap: 0, padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)' }}>Data/Hora</span>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)' }}>Tipo</span>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)' }}>Valor (R$)</span>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', textAlign: 'right' }}>Resultado</span>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', textAlign: 'right' }}>Ações</span>
            </div>

            <div ref={parentRef} style={{ height: 400, overflowY: 'auto' }}>
              <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, width: '100%', position: 'relative' }}>
                {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                  const op = filteredOperations[virtualRow.index];
                  return (
                    <div key={op.id} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: `${virtualRow.size}px`, transform: `translateY(${virtualRow.start}px)` }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 120px', gap: 0, padding: '14px 20px', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s ease' }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                        <span style={{ fontSize: 14 }} className="text-muted">
                          {op.createdAt ? format(parseISO(op.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR }) : 'N/A'}
                        </span>
                        <span><span className={`op-badge ${op.type === 'CALL' ? 'call' : 'put'}`}>{op.type === 'CALL' ? 'COMPRA' : 'VENDA'}</span></span>
                        <span style={{ fontSize: 14 }}>{op.amount.toFixed(2)}</span>
                        <span style={{ textAlign: 'right', fontWeight: 600, color: op.result >= 0 ? 'var(--gold-main)' : '#f87171' }}>
                          {op.result >= 0 ? '+' : ''}{op.result.toFixed(2)}
                        </span>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                          <button className="icon-btn" onClick={() => openEdit(op)} aria-label="Editar" style={{ width: 32, height: 32, borderRadius: 10 }}>
                            <IconEdit size={14} />
                          </button>
                          <button className="icon-btn danger" onClick={() => deleteOperation(op.id)} aria-label="Remover" style={{ width: 32, height: 32, borderRadius: 10 }}>
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {isLoading && (
              <div style={{ padding: '24px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                <div className="spinner" style={{ width: 24, height: 24 }} />
                <span className="text-muted">Carregando operações...</span>
              </div>
            )}

            {!isLoading && filteredOperations.length === 0 && (
              <div style={{ padding: '40px 20px', textAlign: 'center' }} className="text-muted">
                Nenhuma operação encontrada com os filtros aplicados
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {isEditing && editingOperation && (
        <div className="modal-overlay">
          <div className="modal-backdrop" onClick={closeEdit} />
          <div className="glass-card modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Editar Operação</h3>
              <button className="icon-btn" onClick={closeEdit} style={{ width: 32, height: 32, borderRadius: 10 }}>
                <IconClose size={16} />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="form-label">Tipo</label>
                <div className="grid-2">
                  <button type="button" className={`toggle-btn${editForm.type === 'CALL' ? ' active-gold' : ''}`} onClick={() => setEditForm(p => ({ ...p, type: 'CALL' }))}>
                    <IconBuy size={16} /> COMPRA
                  </button>
                  <button type="button" className={`toggle-btn${editForm.type === 'PUT' ? ' active-red' : ''}`} onClick={() => setEditForm(p => ({ ...p, type: 'PUT' }))}>
                    <IconSell size={16} /> VENDA
                  </button>
                </div>
              </div>
              <div>
                <label className="form-label">Valor (R$)</label>
                <input type="text" inputMode="decimal" value={editForm.amount} onChange={(e) => setEditForm(p => ({ ...p, amount: formatCurrencyFromInput(e.target.value) }))} className="form-input" required />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label className="form-label" style={{ margin: 0 }}>Resultado (R$)</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className={`toggle-btn${editForm.resultMode === 'GAIN' ? ' active-gold' : ''}`} style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => setEditForm(p => ({ ...p, resultMode: 'GAIN' }))}>Ganho</button>
                    <button type="button" className={`toggle-btn${editForm.resultMode === 'LOSS' ? ' active-red' : ''}`} style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => setEditForm(p => ({ ...p, resultMode: 'LOSS' }))}>Perda</button>
                  </div>
                </div>
                <input type="text" inputMode="decimal" value={editForm.result} onChange={(e) => setEditForm(p => ({ ...p, result: formatCurrencyFromInput(e.target.value) }))} className="form-input" required />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={closeEdit}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default History;
