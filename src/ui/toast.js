import { el } from '../core/dom.js';

let container = null;

const ensureContainer = () => {
  if (!container) {
    container = el('div', {
      id: 'av-toast-container',
      className: 'fixed top-20 left-1/2 -translate-x-1/2 z-[2000] flex flex-col gap-2 w-[92vw] max-w-md pointer-events-none',
      role: 'status',
      'aria-live': 'polite'
    });
    document.body.appendChild(container);
  }
  return container;
};

export const showToast = (message, type = 'info', durationMs = 3500) => {
  const host = ensureContainer();
  const palette = {
    success: 'bg-emerald-700 text-white border-emerald-500',
    warning: 'bg-amber-500 text-slate-950 border-amber-400',
    error: 'bg-red-600 text-white border-red-400',
    info: 'bg-slate-900 text-white border-slate-700'
  };
  const toastEl = el(
    'div',
    {
      className: `pointer-events-auto rounded-2xl border px-4 py-3 text-sm font-bold shadow-xl transition-all ${palette[type] || palette.info}`
    },
    message
  );
  host.appendChild(toastEl);
  setTimeout(() => {
    toastEl.remove();
  }, durationMs);
};
