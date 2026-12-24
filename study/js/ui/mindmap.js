import { h } from './dom.js';

// Expandable tree. Tap a node with children to open or close it.
export function renderMindmap(root) {
  const build = (n, depth) => {
    const kids = n.children || [];
    const li = h('li', { class: `mm d${Math.min(depth, 3)}` });
    if (!kids.length) { li.append(h('span', { class: 'mm-leaf', text: n.label })); return li; }
    const ul = h('ul', { hidden: depth >= 1 });
    kids.forEach((k) => ul.append(build(k, depth + 1)));
    const btn = h('button', { type: 'button', class: 'mm-node', 'aria-expanded': String(depth < 1), onclick: () => {
      const open = ul.hidden;
      ul.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.classList.toggle('open', open);
    } }, h('span', { class: 'mm-label', text: n.label }), h('span', { class: 'mm-count', text: String(kids.length) }));
    if (depth < 1) btn.classList.add('open');
    li.append(btn, ul);
    return li;
  };
  return h('div', { class: 'mindmap' }, h('p', { class: 'hint', text: 'اضغط أي فرع لتفتحه وترى تفاصيله.' }), h('ul', { class: 'mm-root' }, build(root, 0)));
}
