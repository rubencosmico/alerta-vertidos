import { describe, it, expect } from 'vitest';
import { el, mount, clearEl, icon } from './dom.js';
import { AlertTriangle } from 'lucide';

describe('core/dom (anti-XSS safe DOM helpers)', () => {
  it('renders user text strictly as textContent without executing or parsing HTML', () => {
    const hostile = '<img src=x onerror="alert(1)"><script>window.pwn=true</script>';
    const node = el('div', { className: 'box', dataset: { role: 'note' } }, hostile);

    expect(node.className).toBe('box');
    expect(node.dataset.role).toBe('note');
    expect(node.querySelector('img')).toBeNull();
    expect(node.querySelector('script')).toBeNull();
    expect(node.textContent).toBe(hostile);
  });

  it('mounts, clears and renders lucide SVG icons cleanly', () => {
    const host = el('div');
    mount(host, el('span', null, 'Uno'), icon(AlertTriangle, { size: 16 }));
    expect(host.children).toHaveLength(2);
    expect(host.querySelector('svg')).not.toBeNull();
    clearEl(host);
    expect(host.children).toHaveLength(0);
  });
});
