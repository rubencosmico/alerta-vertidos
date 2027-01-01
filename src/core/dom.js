const SVG_NS = 'http://www.w3.org/2000/svg';

const appendChild = (parent, child) => {
  if (child === null || child === undefined || child === false) return;
  if (Array.isArray(child)) {
    child.forEach((item) => appendChild(parent, item));
    return;
  }
  if (typeof Node !== 'undefined' && child instanceof Node) {
    parent.appendChild(child);
    return;
  }
  parent.appendChild(document.createTextNode(String(child)));
};

export const el = (tag, attrs = null, ...children) => {
  const node = document.createElement(tag);

  if (attrs && typeof attrs === 'object') {
    Object.entries(attrs).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === 'className' || key === 'class') {
        node.className = String(value);
      } else if (key === 'dataset' && typeof value === 'object') {
        Object.entries(value).forEach(([dk, dv]) => {
          if (dv !== null && dv !== undefined) node.dataset[dk] = String(dv);
        });
      } else if (key === 'style' && typeof value === 'object') {
        Object.assign(node.style, value);
      } else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === 'value' && ('value' in node)) {
        node.value = String(value);
      } else if (key === 'checked' && ('checked' in node)) {
        node.checked = Boolean(value);
      } else if (key === 'disabled' && ('disabled' in node)) {
        node.disabled = Boolean(value);
      } else if (value === true) {
        node.setAttribute(key, '');
      } else {
        node.setAttribute(key, String(value));
      }
    });
  }

  appendChild(node, children);
  return node;
};

export const clearEl = (node) => {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
};

export const mount = (container, ...children) => {
  clearEl(container);
  appendChild(container, children);
  return container;
};

export const icon = (lucideIconDef, { size = 18, strokeWidth = 2, className = '' } = {}) => {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  const children =
    Array.isArray(lucideIconDef) && typeof lucideIconDef[0] === 'string'
      ? (Array.isArray(lucideIconDef[2]) ? lucideIconDef[2] : [])
      : (Array.isArray(lucideIconDef) ? lucideIconDef : []);

  children.forEach((entry) => {
    if (!Array.isArray(entry) || entry.length < 2) return;
    const [tag, attrs] = entry;
    const child = document.createElementNS(SVG_NS, tag);
    if (attrs && typeof attrs === 'object') {
      Object.entries(attrs).forEach(([k, v]) => {
        child.setAttribute(k, String(v));
      });
    }
    svg.appendChild(child);
  });

  return svg;
};
