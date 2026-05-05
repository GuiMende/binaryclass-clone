import React from 'react';
import { IconShieldBlock, IconClose, IconBack } from '../components/Icons';
import { getMembersAppUrl } from '../utils/membersApp';

const AccessDenied = () => {
  const handleGoBack = () => {
    window.location.href = getMembersAppUrl('/home');
  };

  return (
    <div className="page-transition" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="glass-card" style={{ maxWidth: 440, width: '100%', padding: 32, textAlign: 'center' }}>
        {/* Icon */}
        <div style={{
          width: 72, height: 72, borderRadius: '50%', margin: '0 auto 20px',
          background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
          display: 'grid', placeItems: 'center',
        }}>
          <IconShieldBlock size={36} style={{ color: '#f87171' }} />
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Acesso Negado</h1>
        <p className="text-muted" style={{ fontSize: 14, marginBottom: 24 }}>
          Você não tem permissão para acessar a Planilha de Gerenciamento.
        </p>

        {/* Reasons */}
        <div className="alert-danger" style={{ textAlign: 'left', marginBottom: 24 }}>
          <IconClose size={18} style={{ color: '#f87171', flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>Possíveis motivos:</div>
            <ul className="text-muted" style={{ fontSize: 13, paddingLeft: 16, margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <li>Você não adquiriu este produto</li>
              <li>Sua licença não está ativa</li>
              <li>Seu acesso expirou</li>
            </ul>
          </div>
        </div>

        <button onClick={handleGoBack} className="btn btn-primary" style={{ width: '100%', padding: '14px 24px' }}>
          <IconBack size={18} />
          Voltar à Área de Membros
        </button>

        {/* Footer brand */}
        <div style={{
          marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--gold-main), var(--gold-deep))',
            display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 12, color: '#0e0c06',
          }}>A</div>
          <span style={{ fontWeight: 700, fontSize: 16 }}>Anti Loss</span>
        </div>
      </div>
    </div>
  );
};

export default AccessDenied;
