// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { showToast } from './toast.js';

describe('showToast', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('mounts toast container inside document.body when no dialog is open', () => {
    showToast('Mensaje normal', 'info', 10000);
    const container = document.getElementById('av-toast-container');
    expect(container).not.toBeNull();
    expect(container.parentElement).toBe(document.body);
    expect(container.className).toContain('top-20');
  });

  it('mounts toast container inside the topmost open dialog', () => {
    const dialog1 = document.createElement('dialog');
    dialog1.setAttribute('open', '');
    const dialog2 = document.createElement('dialog');
    dialog2.setAttribute('open', '');
    document.body.appendChild(dialog1);
    document.body.appendChild(dialog2);

    showToast('Mensaje sobre modal', 'error', 10000);
    const container = document.getElementById('av-toast-container');
    expect(container).not.toBeNull();
    expect(container.parentElement).toBe(dialog2);
    expect(container.className).toContain('top-4');
  });
});
