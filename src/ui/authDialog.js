import { X, LogOut } from 'lucide';
import { el, icon, mount } from '../core/dom.js';
import { signInWithGoogle, signInWithEmail, registerWithEmail, signOutUser, formatAuthError } from '../firebase.js';
import { showToast } from './toast.js';

export const openAuthDialog = ({ user }) => {
  const dialog = el('dialog', { className: 'av-dialog', 'aria-label': 'Cuenta opcional' });
  const isReal = Boolean(user && !user.isAnonymous);

  const close = () => {
    dialog.close();
    dialog.remove();
  };

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });

  if (isReal) {
    mount(
      dialog,
      el(
        'div',
        { className: 'p-6 space-y-5' },
        el(
          'div',
          { className: 'flex items-center justify-between' },
          el('h2', { className: 'text-xl font-black' }, 'Tu cuenta'),
          el('button', { type: 'button', 'aria-label': 'Cerrar', className: 'p-2 rounded-xl av-muted', onClick: close }, icon(X, { size: 18 }))
        ),
        el(
          'div',
          { className: 'rounded-2xl av-muted p-4 space-y-1' },
          el('p', { className: 'font-black text-base' }, user.displayName || 'Usuario'),
          el('p', { className: 'text-xs av-text-muted' }, user.email || ''),
          el('p', { className: 'text-xs av-text-muted pt-1' }, 'Incluso con cuenta, puedes elegir en cada reporte si aparecer como "Ciudadano anónimo" o con tu nombre.')
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'w-full flex items-center justify-center gap-2 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-black text-red-700 hover:bg-red-100',
            onClick: async () => {
              await signOutUser();
              showToast('Sesión cerrada. Sigues en modo anónimo.', 'info');
              close();
            }
          },
          icon(LogOut, { size: 16 }),
          'Cerrar sesión'
        )
      )
    );
  } else {
    const mode = { value: 'login' };
    const emailInput = el('input', { type: 'email', placeholder: 'tu@correo.es', required: true, className: 'w-full rounded-xl border av-surface px-3.5 py-3 text-sm font-medium outline-none' });
    const passInput = el('input', { type: 'password', placeholder: 'Contraseña (mín. 6 caracteres)', required: true, minLength: 6, className: 'w-full rounded-xl border av-surface px-3.5 py-3 text-sm font-medium outline-none' });
    const nameInput = el('input', { type: 'text', placeholder: 'Nombre o alias (opcional)', className: 'w-full rounded-xl border av-surface px-3.5 py-3 text-sm font-medium outline-none hidden' });
    const submitBtn = el('button', { type: 'submit', className: 'w-full av-btn-primary rounded-2xl py-3 text-sm font-black uppercase tracking-wide' }, 'Entrar');
    const toggleBtn = el('button', {
      type: 'button',
      className: 'w-full text-xs font-bold underline av-text-muted',
      onClick: () => {
        mode.value = mode.value === 'login' ? 'register' : 'login';
        nameInput.classList.toggle('hidden', mode.value === 'login');
        submitBtn.textContent = mode.value === 'login' ? 'Entrar' : 'Crear cuenta';
        toggleBtn.textContent = mode.value === 'login' ? '¿No tienes cuenta? Crear una' : '¿Ya tienes cuenta? Entrar';
      }
    }, '¿No tienes cuenta? Crear una');

    const errorBanner = el('div', {
      role: 'alert',
      className: 'hidden rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-800'
    });
    const clearError = () => {
      errorBanner.textContent = '';
      errorBanner.classList.add('hidden');
    };
    const showError = (err) => {
      const msg = formatAuthError(err);
      errorBanner.textContent = msg;
      errorBanner.classList.remove('hidden');
      showToast(msg, 'error');
    };

    const form = el(
      'form',
      {
        className: 'space-y-3',
        onSubmit: async (e) => {
          e.preventDefault();
          clearError();
          try {
            if (mode.value === 'login') {
              await signInWithEmail(emailInput.value.trim(), passInput.value);
              showToast('Sesión iniciada.', 'success');
            } else {
              await registerWithEmail(emailInput.value.trim(), passInput.value, nameInput.value);
              showToast('Cuenta creada correctamente.', 'success');
            }
            close();
          } catch (err) {
            showError(err);
          }
        }
      },
      nameInput,
      emailInput,
      passInput,
      submitBtn,
      toggleBtn
    );

    const googleBtn = el(
      'button',
      {
        type: 'button',
        className: 'w-full rounded-2xl border av-surface py-3 text-sm font-black hover:opacity-90 disabled:opacity-60',
        onClick: async () => {
          clearError();
          googleBtn.disabled = true;
          try {
            await signInWithGoogle();
            showToast('Sesión iniciada con Google.', 'success');
            close();
          } catch (err) {
            showError(err);
          } finally {
            googleBtn.disabled = false;
          }
        }
      },
      'Continuar con Google'
    );

    mount(
      dialog,
      el(
        'div',
        { className: 'p-6 space-y-4' },
        el(
          'div',
          { className: 'flex items-center justify-between' },
          el('h2', { className: 'text-xl font-black' }, 'Cuenta opcional'),
          el('button', { type: 'button', 'aria-label': 'Cerrar', className: 'p-2 rounded-xl av-muted', onClick: close }, icon(X, { size: 18 }))
        ),
        el('p', { className: 'text-sm av-text-muted' }, 'No necesitas cuenta para alertar vertidos. Si inicias sesión, podrás gestionar tus reportes y dossieres desde cualquier dispositivo.'),
        errorBanner,
        googleBtn,
        el('div', { className: 'text-center text-[11px] font-bold uppercase av-text-muted' }, 'o con correo'),
        form,
        el(
          'button',
          { type: 'button', className: 'w-full rounded-2xl av-muted py-2.5 text-xs font-black uppercase', onClick: close },
          'Seguir reportando sin cuenta (Anónimo)'
        )
      )
    );
  }

  document.body.appendChild(dialog);
  dialog.showModal();
};
