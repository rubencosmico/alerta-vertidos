import { Map as MapIcon, List, FileText, Sun, Moon, WifiOff, User, AlertTriangle } from 'lucide';
import { el, icon } from '../core/dom.js';

export const renderHeader = ({ state, onTabChange, onToggleTheme, onOpenAuth }) => {
  const user = state.user;
  const isReal = Boolean(user && !user.isAnonymous);

  const navBtn = (id, label, iconDef) => {
    const active = state.activeTab === id;
    return el(
      'button',
      {
        type: 'button',
        'aria-pressed': active ? 'true' : 'false',
        className: `flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black uppercase tracking-wide transition-colors ${
          active ? 'av-btn-primary shadow-sm' : 'av-text-muted hover:opacity-100'
        }`,
        onClick: () => onTabChange(id)
      },
      icon(iconDef, { size: 15 }),
      el('span', { className: 'hidden sm:inline' }, label)
    );
  };

  return el(
    'header',
    { className: 'sticky top-0 z-[1000] av-surface border-b pt-safe px-3 sm:px-5 py-2.5 shadow-sm' },
    el(
      'div',
      { className: 'mx-auto flex max-w-7xl items-center justify-between gap-2' },
      el(
        'button',
        {
          type: 'button',
          className: 'flex items-center gap-2 text-left min-w-0',
          onClick: () => onTabChange('map')
        },
        el(
          'div',
          { className: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-amber-300 shadow' },
          icon(AlertTriangle, { size: 20 })
        ),
        el(
          'div',
          { className: 'min-w-0 leading-tight' },
          el('div', { className: 'text-sm sm:text-base font-black tracking-tight truncate' }, 'Alerta Vertidos'),
          el('div', { className: 'text-[10px] font-bold uppercase tracking-wider av-text-muted truncate' }, 'Piloto Elche')
        )
      ),
      el(
        'nav',
        { 'aria-label': 'Navegación principal', className: 'flex items-center gap-1 av-muted p-1 rounded-2xl' },
        navBtn('map', 'Mapa', MapIcon),
        navBtn('list', 'Lista', List),
        navBtn('dossiers', 'Dossieres', FileText)
      ),
      el(
        'div',
        { className: 'flex items-center gap-1.5 shrink-0' },
        !state.isOnline
          ? el(
              'span',
              {
                className: 'inline-flex items-center gap-1 rounded-xl bg-amber-100 border border-amber-300 px-2 py-1.5 text-[10px] font-black text-amber-950',
                title: 'Modo sin conexión'
              },
              icon(WifiOff, { size: 14 }),
              state.pendingOfflineCount > 0 ? String(state.pendingOfflineCount) : 'Offline'
            )
          : (state.pendingOfflineCount > 0
              ? el(
                  'span',
                  { className: 'rounded-xl bg-amber-100 border border-amber-300 px-2 py-1.5 text-[10px] font-black text-amber-950' },
                  `${state.pendingOfflineCount} pend.`
                )
              : null),
        el(
          'button',
          {
            type: 'button',
            'aria-label': state.theme === 'dark' ? 'Cambiar a modo campo claro' : 'Cambiar a modo oscuro',
            className: 'flex h-10 w-10 items-center justify-center rounded-xl border av-surface',
            onClick: onToggleTheme
          },
          icon(state.theme === 'dark' ? Sun : Moon, { size: 17 })
        ),
        el(
          'button',
          {
            type: 'button',
            'aria-label': isReal ? 'Cuenta de usuario' : 'Entrar o modo anónimo',
            className: 'flex h-10 items-center gap-1.5 rounded-xl border av-surface px-2.5 text-xs font-bold',
            onClick: onOpenAuth
          },
          icon(User, { size: 16 }),
          el('span', { className: 'hidden md:inline max-w-[110px] truncate' }, isReal ? (user.displayName || user.email?.split('@')[0] || 'Cuenta') : 'Anónimo')
        )
      )
    )
  );
};
