import React from 'react';

interface IconProps {
  size?: number;
  color?: string;
  style?: React.CSSProperties;
  className?: string;
  strokeWidth?: number;
}

const defaults = (props: IconProps, fallbackSize = 20) => ({
  width: props.size ?? fallbackSize,
  height: props.size ?? fallbackSize,
  style: props.style,
  className: props.className,
  viewBox: '0 0 24 24',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
});

const sw = (props: IconProps) => props.strokeWidth ?? 1.6;

/* ════════════════════════════════════════
   NAVIGATION
   ════════════════════════════════════════ */

/** 4-square grid — Dashboard */
export const IconDashboard = (props: IconProps) => (
  <svg {...defaults(props)}>
    <rect x="3" y="3" width="7.5" height="7.5" rx="2.2" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <rect x="13.5" y="3" width="7.5" height="7.5" rx="2.2" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <rect x="3" y="13.5" width="7.5" height="7.5" rx="2.2" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2.2" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
  </svg>
);

/** Flowing clock with swoosh — Histórico */
export const IconHistory = (props: IconProps) => (
  <svg {...defaults(props)}>
    <circle cx="12" cy="13" r="8.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <polyline points="12,9 12,13 15.5,15" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5.5 4.5C3.2 6.8 2 9.8 2 13" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <polyline points="2,4.5 5.5,4.5 5.5,1" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Gear with inner dot — Configurações */
export const IconSettings = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M10.3 2.3a2 2 0 0 1 3.4 0l.7 1.1a2 2 0 0 0 1.6.9h1.3a2 2 0 0 1 1.7 2.9l-.6 1.2a2 2 0 0 0 0 1.8l.6 1.2a2 2 0 0 1-1.7 2.9H16a2 2 0 0 0-1.6.9l-.7 1.1a2 2 0 0 1-3.4 0l-.7-1.1a2 2 0 0 0-1.6-.9H6.7a2 2 0 0 1-1.7-2.9l.6-1.2a2 2 0 0 0 0-1.8L5 7.2A2 2 0 0 1 6.7 4.3H8a2 2 0 0 0 1.6-.9z"
      stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round"
      transform="translate(0,1.5)" />
    <circle cx="12" cy="13.5" r="2.8" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
  </svg>
);

/** Arrow bending back — Voltar */
export const IconBack = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M9 5L4 10.5L9 16" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4 10.5H15C17.8 10.5 20 12.7 20 15.5V19" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Door with arrow — Sair */
export const IconLogout = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M15 4H18C19.1 4 20 4.9 20 6V18C20 19.1 19.1 20 18 20H15" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <path d="M10 12H4" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <polyline points="7,9 4,12 7,15" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ════════════════════════════════════════
   DASHBOARD STAT CARDS
   ════════════════════════════════════════ */

/** Stacked coins — Saldo */
export const IconCoins = (props: IconProps) => (
  <svg {...defaults(props)}>
    <ellipse cx="10" cy="8" rx="7" ry="3.2" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <path d="M3 8v3.5c0 1.8 3.1 3.2 7 3.2s7-1.4 7-3.2V8" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <path d="M3 11.5V15c0 1.8 3.1 3.2 7 3.2" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <path d="M17 11.5V15c0 1.8-3.1 3.2-7 3.2" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Crosshair circle — Meta */
export const IconCrosshair = (props: IconProps) => (
  <svg {...defaults(props)}>
    <circle cx="12" cy="12" r="9" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <circle cx="12" cy="12" r="4.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <circle cx="12" cy="12" r="1.2" fill={props.color ?? 'currentColor'} />
    <line x1="12" y1="1.5" x2="12" y2="5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="12" y1="19" x2="12" y2="22.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="1.5" y1="12" x2="5" y2="12" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="19" y1="12" x2="22.5" y2="12" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Shield with X — Stop Loss */
export const IconShieldStop = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M12 2.5L4 6V11.5C4 16.5 7.4 20.6 12 21.8C16.6 20.6 20 16.5 20 11.5V6L12 2.5Z"
      stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
    <line x1="9.5" y1="9.5" x2="14.5" y2="14.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="14.5" y1="9.5" x2="9.5" y2="14.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Layered rectangles — Operações */
export const IconLayers = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M12 3L2.5 8.5L12 14L21.5 8.5L12 3Z" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
    <path d="M2.5 12.5L12 18L21.5 12.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ════════════════════════════════════════
   TRADING ACTIONS
   ════════════════════════════════════════ */

/** Arrow breaking up — Compra */
export const IconBuy = (props: IconProps) => (
  <svg {...defaults(props)}>
    <polyline points="4,16 10,8 14,12 20,4" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
    <polyline points="15,4 20,4 20,9" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Arrow diving down — Venda */
export const IconSell = (props: IconProps) => (
  <svg {...defaults(props)}>
    <polyline points="4,4 10,12 14,8 20,16" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
    <polyline points="15,16 20,16 20,11" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ════════════════════════════════════════
   FORMS & ACTIONS
   ════════════════════════════════════════ */

/** Magnifying glass — Busca */
export const IconSearch = (props: IconProps) => (
  <svg {...defaults(props)}>
    <circle cx="10.5" cy="10.5" r="6.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <line x1="15.5" y1="15.5" x2="21" y2="21" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Funnel — Filtro */
export const IconFilter = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M3 4.5H21L14 12.5V18L10 20.5V12.5L3 4.5Z" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
  </svg>
);

/** Arrow-down into tray — Download */
export const IconDownload = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M12 3V15" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <polyline points="7.5,11 12,15.5 16.5,11" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4 17V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Calendar page — Calendário */
export const IconCalendar = (props: IconProps) => (
  <svg {...defaults(props)}>
    <rect x="3" y="4.5" width="18" height="17" rx="2.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <line x1="8" y1="2" x2="8" y2="7" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="16" y1="2" x2="16" y2="7" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="3" y1="10" x2="21" y2="10" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <circle cx="8" cy="15" r="1" fill={props.color ?? 'currentColor'} />
    <circle cx="12" cy="15" r="1" fill={props.color ?? 'currentColor'} />
    <circle cx="16" cy="15" r="1" fill={props.color ?? 'currentColor'} />
  </svg>
);

/** Pencil nib — Editar */
export const IconEdit = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M15.5 4.5L19.5 8.5L8.5 19.5L3.5 20.5L4.5 15.5L15.5 4.5Z" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
    <line x1="13" y1="7" x2="17" y2="11" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
  </svg>
);

/** Trash can — Excluir */
export const IconTrash = (props: IconProps) => (
  <svg {...defaults(props)}>
    <polyline points="5,7 19,7" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <path d="M8 7V5C8 3.9 8.9 3 10 3H14C15.1 3 16 3.9 16 5V7" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <path d="M6.5 7L7.5 19.5C7.6 20.3 8.2 21 9 21H15C15.8 21 16.5 20.3 16.5 19.5L17.5 7" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <line x1="10" y1="11" x2="10" y2="17" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="14" y1="11" x2="14" y2="17" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Floppy disk — Salvar */
export const IconSave = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M5 3H16L21 8V19C21 20.1 20.1 21 19 21H5C3.9 21 3 20.1 3 19V5C3 3.9 3.9 3 5 3Z"
      stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
    <rect x="7" y="13" width="10" height="8" rx="1" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <rect x="8" y="3" width="6" height="5" rx="0.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
  </svg>
);

/** × in circle — Fechar / Cancelar */
export const IconClose = (props: IconProps) => (
  <svg {...defaults(props)}>
    <line x1="7" y1="7" x2="17" y2="17" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="17" y1="7" x2="7" y2="17" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/* ════════════════════════════════════════
   LOGIN / AUTH
   ════════════════════════════════════════ */

/** Pulse/chart line — Logo mark */
export const IconPulse = (props: IconProps) => (
  <svg {...defaults(props)}>
    <polyline points="2,13 6,13 9,6 12,18 15,10 18,13 22,13"
      stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Envelope — Email */
export const IconMail = (props: IconProps) => (
  <svg {...defaults(props)}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <polyline points="3,5 12,13 21,5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Padlock — Senha */
export const IconLock = (props: IconProps) => (
  <svg {...defaults(props)}>
    <rect x="5" y="11" width="14" height="10" rx="2.5" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <path d="M8 11V7.5C8 5 9.8 3 12 3C14.2 3 16 5 16 7.5V11" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <circle cx="12" cy="16" r="1.5" fill={props.color ?? 'currentColor'} />
  </svg>
);

/** Warning diamond — Alerta */
export const IconAlert = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M12 3L22 20H2L12 3Z" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
    <line x1="12" y1="10" x2="12" y2="14" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <circle cx="12" cy="17" r="0.8" fill={props.color ?? 'currentColor'} />
  </svg>
);

/** Shield with bolt — Acesso Negado */
export const IconShieldBlock = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M12 2.5L4 6V11.5C4 16.5 7.4 20.6 12 21.8C16.6 20.6 20 16.5 20 11.5V6L12 2.5Z"
      stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
    <circle cx="12" cy="11.5" r="1.2" fill={props.color ?? 'currentColor'} />
    <line x1="12" y1="12.7" x2="12" y2="16" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/* ════════════════════════════════════════
   MISC
   ════════════════════════════════════════ */

/** Bell — Notificações */
export const IconBell = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M12 3C9 3 6.5 5.5 6.5 8.5V13L4 16.5H20L17.5 13V8.5C17.5 5.5 15 3 12 3Z"
      stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinejoin="round" />
    <path d="M9.5 16.5C9.5 17.9 10.6 19.5 12 19.5C13.4 19.5 14.5 17.9 14.5 16.5"
      stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Hamburger menu */
export const IconMenu = (props: IconProps) => (
  <svg {...defaults(props)}>
    <line x1="4" y1="6" x2="20" y2="6" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="4" y1="12" x2="20" y2="12" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="4" y1="18" x2="16" y2="18" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Coin with plus — DollarSign replacement for Settings */
export const IconCoinPlus = (props: IconProps) => (
  <svg {...defaults(props)}>
    <circle cx="12" cy="12" r="9" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <line x1="12" y1="8" x2="12" y2="16" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <line x1="8" y1="12" x2="16" y2="12" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
  </svg>
);

/** Hourglass — Clock replacement */
export const IconHourglass = (props: IconProps) => (
  <svg {...defaults(props)}>
    <path d="M6 2H18" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <path d="M6 22H18" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} strokeLinecap="round" />
    <path d="M7 2V7.5C7 9 8 10.5 12 12C8 13.5 7 15 7 16.5V22" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
    <path d="M17 2V7.5C17 9 16 10.5 12 12C16 13.5 17 15 17 16.5V22" stroke={props.color ?? 'currentColor'} strokeWidth={sw(props)} />
  </svg>
);
