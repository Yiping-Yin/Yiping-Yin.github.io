'use strict';

const STORE = 'trading-lab.pages.mobile-preview.v1';
const ROUND_MS = 180000;
const QUARTER_MS = ROUND_MS / 4;
const deskNames = { basket: 'Basket', macro: 'Macro' };
const desks = {
  basket: [
    { symbol: 'XETF', mid: 132, gap: 3 },
    { symbol: 'ALFA', mid: 60, gap: 1 },
    { symbol: 'BRIX', mid: 36, gap: 1 }
  ],
  macro: [
    { symbol: 'RATE', mid: 200, gap: 2, moves: [0, 3, -2, 2] },
    { symbol: 'FX', mid: 160, gap: 1, moves: [0, -2, 4, 1] },
    { symbol: 'ENER', mid: 104, gap: 2, moves: [0, 1, 3, -2] }
  ]
};
const macroNews = [
  'The policy committee holds its benchmark rate steady.',
  'The inflation reading comes in below the prior quarter.',
  'Export orders recover as energy demand strengthens.',
  'A narrower trade surplus closes the reporting year.'
];
const panels = ['Book', 'Orders', 'Fills', 'Risk', 'News'];
const $ = id => document.getElementById(id);
const price = ticks => (ticks / 2).toFixed(1);
const signed = n => n === 0 ? '0' : (n > 0 ? '+' : '−') + Math.abs(n);
const money = n => (n < 0 ? '−' : n > 0 ? '+' : '') + (Math.abs(n) / 2).toFixed(2);
const readRoute = () => location.hash === '#macro' ? 'macro' : 'basket';
let desk = readRoute();
let selectedSymbol = desks[desk][0].symbol;
let panel = 'Book';
let chosen = null;
let size = 1;
let spokenQuarter = -1;
let voice = null;
let timer;
let warning = '';
const emptyRound = () => ({ start: 0, phase: 'idle', quarter: 0, nextId: 1, orders: [], fills: [], used: {} });

function restore() {
  const fallback = { basket: emptyRound(), macro: emptyRound() };
  try {
    const data = JSON.parse(localStorage.getItem(STORE));
    for (const key of Object.keys(fallback)) {
      const r = data?.[key];
      const known = desks[key].map(i => i.symbol);
      const entry = (s, fill) => s && known.includes(s.symbol) && ['buy', 'sell'].includes(s.side)
        && Number.isSafeInteger(s.ticks) && s.ticks > 0 && s.ticks < 10000
        && Number.isSafeInteger(s.qty) && s.qty > 0 && s.qty <= 10 && Number.isSafeInteger(s.id)
        && (!fill || Number.isFinite(s.at));
      if (r && ['idle', 'live', 'done'].includes(r.phase) && Number.isFinite(r.start)
        && Number.isSafeInteger(r.quarter) && r.quarter >= 0 && r.quarter <= 3
        && Number.isSafeInteger(r.nextId) && r.nextId >= 1
        && Array.isArray(r.orders) && r.orders.every(x => entry(x, false))
        && Array.isArray(r.fills) && r.fills.every(x => entry(x, true))
        && r.used && typeof r.used === 'object' && !Array.isArray(r.used)
        && Object.values(r.used).every(x => Number.isSafeInteger(x) && x >= 0)) fallback[key] = r;
    }
  } catch { /* An empty or unavailable browser store starts a fresh session. */ }
  return fallback;
}
let state = restore();

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  }
  catch {
    if (!warning) warning = 'Browser storage is unavailable. Keep this tab open to keep your round.';
  }
}
function toast(message) {
  $('notice').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => {
    $('notice').textContent = warning;
  }, 4200);
}
function mid(d, symbol, q) {
  const instrument = desks[d].find(s => s.symbol === symbol);
  return instrument.mid + (instrument.moves?.[q] || 0);
}
function depth(d, r, symbol, side) {
  const centre = mid(d, symbol, r.quarter);
  const gap = desks[d].find(s => s.symbol === symbol).gap;
  const dir = side === 'buy' ? -1 : 1;
  const quantities = side === 'buy' ? [12, 8, 17, 11, 25, 14, 21] : [9, 16, 13, 22, 10, 19, 24];
  return quantities.map((v, i) => {
    const ticks = centre + dir * (gap + i);
    const key = [r.quarter, symbol, side, ticks].join('.');
    return { ticks, qty: Math.max(0, v - (r.used[key] || 0)), key };
  }).filter(x => x.qty);
}
function best(d, r, symbol, side) {
  let quote = depth(d, r, symbol, side)[0]?.ticks ?? null;
  for (const order of r.orders) {
    if (order.symbol !== symbol || order.side !== side) continue;
    if (quote === null || (side === 'buy' ? order.ticks > quote : order.ticks < quote)) quote = order.ticks;
  }
  return quote;
}
function holdings(r, symbol) {
  return r.fills.filter(x => x.symbol === symbol).reduce((n, f) => n + (f.side === 'buy' ? f.qty : -f.qty), 0);
}
function profit(d, r) {
  return r.fills.reduce((n, f) => n + (mid(d, f.symbol, r.quarter) - f.ticks) * (f.side === 'buy' ? f.qty : -f.qty), 0);
}
function execute(d, r, order, at) {
  const opposite = order.side === 'buy' ? 'sell' : 'buy';
  for (const level of depth(d, r, order.symbol, opposite)) {
    if (!order.qty || (order.side === 'buy' ? order.ticks < level.ticks : order.ticks > level.ticks)) break;
    const qty = Math.min(level.qty, order.qty);
    r.fills.push({ id: order.id, symbol: order.symbol, side: order.side, ticks: level.ticks, qty, at });
    r.used[level.key] = (r.used[level.key] || 0) + qty;
    order.qty -= qty;
  }
}
function announceRelease(q) {
  if (!voice || q <= spokenQuarter) return;
  spokenQuarter = q;
  const message = new SpeechSynthesisUtterance('Quarter ' + (q + 1) + '. ' + macroNews[q]);
  message.voice = voice;
  speechSynthesis.speak(message);
}
function advance(d) {
  const r = state[d];
  if (r.phase !== 'live') return false;
  const now = Date.now();
  let changed = false;
  const until = d === 'macro' ? Math.max(0, Math.min(3, Math.floor((now - r.start) / QUARTER_MS))) : 0;
  while (r.quarter < until) {
    r.quarter += 1;
    for (const o of r.orders) execute(d, r, o, r.start + r.quarter * QUARTER_MS);
    r.orders = r.orders.filter(o => o.qty > 0);
    changed = true;
  }
  if (now >= r.start + ROUND_MS) {
    r.phase = 'done';
    r.orders = [];
    changed = true;
  } else if (changed && d === 'macro' && desk === d && !document.hidden) announceRelease(r.quarter);
  if (changed) save();
  return changed;
}
function button(label, action, cls) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (cls) b.className = cls;
  b.addEventListener('click', action);
  return b;
}
function colored(el, n) {
  el.classList.toggle('bid', n > 0);
  el.classList.toggle('ask', n < 0);
}
function clock() {
  const r = state[desk];
  const remaining = r.phase === 'idle' ? ROUND_MS : r.phase === 'done' ? 0 : Math.max(0, r.start + ROUND_MS - Date.now());
  const seconds = Math.ceil(remaining / 1000);
  $('clock').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  $('clock').parentElement.dataset.state = seconds <= 15 && r.phase === 'live' ? 'late' : r.phase;
}
function drawHeader() {
  const r = state[desk];
  $('desk-name').textContent = deskNames[desk];
  document.title = 'Trading Lab · ' + deskNames[desk];
  $('phase').textContent = r.phase === 'idle' ? 'Ready' : r.phase === 'done' ? 'Closed' : desk === 'macro' ? 'Q' + (r.quarter + 1) : 'Practice';
  $('start').hidden = r.phase === 'live';
  $('start').textContent = r.phase === 'done' ? 'New practice' : 'Start practice';
  $('pnl-wrap').hidden = r.phase !== 'live';
  const p = profit(desk, r);
  $('pnl').textContent = money(p);
  colored($('pnl'), p);
  $('instruments').replaceChildren(...desks[desk].map(({ symbol }) => {
    const el = button(symbol, () => {
      selectedSymbol = symbol;
      chosen = null;
      render(true);
    });
    el.setAttribute('aria-pressed', symbol === selectedSymbol);
    const n = holdings(r, symbol);
    if (n) {
      const pos = document.createElement('span');
      pos.className = 'pos';
      pos.textContent = signed(n);
      colored(pos, n);
      el.append(pos);
    }
    return el;
  }));
  $('headline').textContent = r.phase === 'idle' ? (desk === 'macro' ? 'Quarterly releases begin with practice' : 'Basket market ready')
    : desk === 'macro' ? 'Q' + (r.quarter + 1) + ' · ' + macroNews[r.quarter] : r.phase === 'done' ? 'Practice closed' : 'Basket market open';
  const bids = best(desk, r, selectedSymbol, 'buy'), asks = best(desk, r, selectedSymbol, 'sell');
  const lastFill = r.fills.filter(f => f.symbol === selectedSymbol).at(-1);
  $('last').textContent = price(lastFill?.ticks ?? mid(desk, selectedSymbol, r.quarter));
  $('best-bid').textContent = bids === null ? '—' : price(bids);
  $('best-ask').textContent = asks === null ? '—' : price(asks);
  $('spread').textContent = bids === null || asks === null ? '—' : price(asks - bids);
  clock();
}
function choose(ticks) {
  chosen = ticks;
  for (const row of $('panel').querySelectorAll('.level')) {
    const selected = Number(row.dataset.ticks) === ticks;
    row.classList.toggle('selected', selected);
    row.querySelector('.price').setAttribute('aria-pressed', selected);
  }
  drawTicket();
}
function drawBook(focusMid) {
  const p = $('panel'), scroll = p.scrollTop;
  const r = state[desk], centre = mid(desk, selectedSymbol, r.quarter);
  const bids = depth(desk, r, selectedSymbol, 'buy'), asks = depth(desk, r, selectedSymbol, 'sell');
  const head = document.createElement('div');
  head.className = 'book-head';
  head.innerHTML = '<span>Bid size</span><span>Price</span><span>Ask size</span>';
  const rows = [head];
  const lastFill = r.fills.filter(f => f.symbol === selectedSymbol).at(-1);
  for (let ticks = centre + 9; ticks >= centre - 9; ticks--) {
    const row = document.createElement('div');
    row.className = 'level';
    row.dataset.ticks = String(ticks);
    row.classList.toggle('last', ticks === (lastFill?.ticks ?? centre));
    row.classList.toggle('selected', ticks === chosen);
    const sideCell = (side, levels) => {
      const external = levels.find(x => x.ticks === ticks)?.qty || 0;
      const own = r.orders.filter(o => o.side === side && o.symbol === selectedSymbol && o.ticks === ticks).reduce((sum, o) => sum + o.qty, 0);
      const qty = own + external;
      const node = document.createElement('div');
      node.className = 'side ' + side;
      node.style.setProperty('--depth', Math.min(90, qty * 3.2) + '%');
      if (own) {
        const mine = document.createElement('span');
        mine.className = 'own ' + (side === 'buy' ? 'bid' : 'ask');
        mine.textContent = 'M ' + own;
        node.append(mine);
      }
      const amount = document.createElement('span');
      amount.className = qty ? 'volume' : 'empty';
      amount.textContent = qty ? String(qty) : '';
      node.append(amount);
      return node;
    };
    const px = button(price(ticks), () => choose(ticks), 'price');
    px.setAttribute('aria-label', 'Select price ' + price(ticks));
    px.setAttribute('aria-pressed', chosen === ticks);
    row.addEventListener('click', e => {
      if (!e.target.closest('.price')) choose(ticks);
    });
    row.append(sideCell('buy', bids), px, sideCell('sell', asks));
    rows.push(row);
  }
  p.replaceChildren(...rows);
  if (focusMid) {
    const reference = p.querySelector('[data-ticks="' + (chosen ?? centre) + '"]');
    const y = reference.getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop;
    p.scrollTop = Math.max(0, y - (p.clientHeight + head.offsetHeight - reference.offsetHeight) / 2);
  } else p.scrollTop = scroll;
}
function drawTicket() {
  const r = state[desk], live = r.phase === 'live';
  $('order-tools').hidden = panel !== 'Book';
  $('lots').replaceChildren(...[1, 2, 3, 5, 10].map(n => {
    const el = button(String(n), () => {
      size = n;
      drawTicket();
    });
    el.setAttribute('aria-pressed', n === size);
    return el;
  }));
  const ticket = (id, label, side) => {
    const ticks = chosen ?? best(desk, r, selectedSymbol, side);
    $(id + '-price').textContent = ticks === null ? '—' : price(ticks);
    $(id).disabled = !live || ticks === null;
    $(id).setAttribute('aria-label', label + ' ' + size + ' ' + selectedSymbol + (ticks === null ? '' : ' at ' + price(ticks)));
  };
  ticket('join', 'Buy limit', 'buy');
  ticket('lift', 'Sell limit', 'sell');
  $('cancel-all').disabled = !live || !r.orders.length;
}
function place(side) {
  if (advance(desk)) {
    render();
    return;
  }
  const r = state[desk];
  if (r.phase !== 'live') return;
  const ticks = chosen ?? best(desk, r, selectedSymbol, side);
  if (ticks === null) return;
  if (r.orders.some(o => o.symbol === selectedSymbol && o.side !== side && (side === 'buy' ? o.ticks <= ticks : o.ticks >= ticks))) {
    toast('Cancel the opposing order before crossing it.');
    return;
  }
  const o = { id: r.nextId++, side, symbol: selectedSymbol, ticks, qty: size };
  execute(desk, r, o, Date.now());
  if (o.qty) r.orders.push(o);
  save();
  render();
  const outcome = o.qty === size ? 'Working' : o.qty === 0 ? 'Filled' : (size - o.qty) + ' filled · ' + o.qty + ' working';
  toast(outcome + ' · ' + (side === 'buy' ? 'Buy' : 'Sell') + ' ' + size + ' ' + selectedSymbol + ' @ ' + price(ticks));
}
function cancel(id) {
  advance(desk);
  const r = state[desk];
  const before = r.orders.length;
  r.orders = id === null ? [] : r.orders.filter(o => o.id !== id);
  save();
  render();
  if (before !== r.orders.length) toast(id === null ? 'All working orders canceled' : 'Order canceled');
}
function paragraph(parent, text, cls) {
  const el = document.createElement('p');
  el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
}
function drawPanel() {
  const r = state[desk], part = document.createElement('div');
  part.className = 'pane-content';
  const head = document.createElement('div');
  head.className = 'pane-title';
  const title = document.createElement('h1');
  title.textContent = panel;
  head.append(title);
  part.append(head);
  if (panel === 'Orders' || panel === 'Fills') {
    const entries = panel === 'Orders' ? r.orders : r.fills;
    if (!entries.length) paragraph(part, panel === 'Orders' ? 'No working orders.' : 'No fills this round.', 'no-items');
    for (const o of entries.slice().reverse()) {
      const row = document.createElement('div');
      row.className = 'record';
      const info = document.createElement('div'), label = document.createElement('div');
      label.className = 'eyebrow ' + (o.side === 'buy' ? 'bid' : 'ask');
      label.textContent = (o.side === 'buy' ? 'Buy' : 'Sell') + ' · ' + o.symbol;
      info.append(label, o.qty + ' @ ' + price(o.ticks));
      row.append(info);
      if (panel === 'Orders') row.append(button('Cancel', () => cancel(o.id)));
      part.append(row);
    }
  } else if (panel === 'Risk') {
    paragraph(part, 'Marked P&L  ' + money(profit(desk, r)), 'pane-caption');
    for (const { symbol } of desks[desk]) {
      const row = document.createElement('div');
      row.className = 'record';
      const n = holdings(r, symbol), qty = document.createElement('span');
      qty.textContent = signed(n);
      colored(qty, n);
      row.append(symbol, qty);
      part.append(row);
    }
  } else {
    if (desk === 'macro' && r.phase !== 'idle' && window.speechSynthesis) {
      const voices = speechSynthesis.getVoices().filter(v => v.localService && /^en(?:[-_]|$)/i.test(v.lang));
      const talk = button(voice ? 'Mute audio' : 'Enable audio', () => {
        if (voice) {
          speechSynthesis.cancel();
          voice = null;
        } else {
          voice = voices[0];
          spokenQuarter = -1;
          announceRelease(r.quarter);
        }
        render();
      }, 'listen');
      talk.disabled = !voices.length;
      if (!voices.length) talk.textContent = 'Local voice unavailable';
      head.append(talk);
    }
    if (r.phase === 'idle') paragraph(part, 'News opens when practice starts.', 'no-items');
    else if (desk === 'macro') {
      for (let i = r.quarter; i >= 0; i--) {
        const event = document.createElement('div');
        event.className = 'event';
        const time = document.createElement('span');
        time.className = 'eyebrow';
        time.textContent = 'Quarter ' + (i + 1);
        event.append(time);
        paragraph(event, macroNews[i], '');
        part.append(event);
      }
    } else {
      const event = document.createElement('div');
      event.className = 'event';
      paragraph(event, 'Market open', 'eyebrow');
      paragraph(event, 'Trading opened in XETF, ALFA and BRIX.', '');
      part.append(event);
    }
  }
  $('panel').replaceChildren(part);
}
function render(focusMid = false) {
  drawHeader();
  $('panel').setAttribute('aria-label', panel);
  const r = state[desk];
  $('panes').replaceChildren(...panels.map(label => {
    const el = button(label, () => openPanel(label));
    if (label === panel) el.setAttribute('aria-current', 'page');
    const n = label === 'Orders' ? r.orders.length : label === 'Fills' ? r.fills.length : 0;
    if (n) {
      const count = document.createElement('span');
      count.className = 'count';
      count.textContent = String(n);
      el.append(count);
    }
    return el;
  }));
  drawTicket();
  if (panel === 'Book') drawBook(focusMid); else drawPanel();
}
function openPanel(label) {
  panel = label;
  $('panel').scrollTop = 0;
  render(true);
}
function changeDesk() {
  if ($('menu').open) $('menu').close();
  if (window.speechSynthesis && voice) speechSynthesis.cancel();
  voice = null;
  chosen = null;
  spokenQuarter = -1;
  desk = readRoute();
  selectedSymbol = desks[desk][0].symbol;
  panel = 'Book';
  size = 1;
  $('notice').textContent = warning;
  advance(desk);
  render(true);
}
$('menu-key').addEventListener('click', () => {
  for (const btn of document.querySelectorAll('[data-desk]')) {
    if (btn.dataset.desk === desk) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
  }
  $('lab-home').href = './?from=' + desk;
  $('menu').showModal();
});
$('close').addEventListener('click', () => $('menu').close());
for (const el of document.querySelectorAll('[data-desk]')) el.addEventListener('click', () => {
  $('menu').close();
  if (el.dataset.desk !== desk) {
    location.hash = el.dataset.desk;
    changeDesk();
  }
});
$('start').addEventListener('click', () => {
  if (state[desk].phase === 'live') return;
  const r = emptyRound();
  r.phase = 'live';
  r.start = Date.now();
  state[desk] = r;
  spokenQuarter = -1;
  save();
  $('notice').textContent = warning;
  render(true);
});
$('join').addEventListener('click', () => place('buy'));
$('lift').addEventListener('click', () => place('sell'));
$('cancel-all').addEventListener('click', () => cancel(null));
$('bulletin').addEventListener('click', () => openPanel('News'));
window.addEventListener('hashchange', () => {
  if (readRoute() !== desk) changeDesk();
});
window.addEventListener('pageshow', e => {
  if (e.persisted) {
    state = restore();
    changeDesk();
  }
});
window.addEventListener('storage', e => {
  if (e.key === STORE) {
    state = restore();
    advance(desk);
    render(false);
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    advance(desk);
    render();
  }
});
if (window.speechSynthesis) speechSynthesis.addEventListener('voiceschanged', () => {
  if (panel === 'News') drawPanel();
});
window.addEventListener('orientationchange', () => setTimeout(() => {
  if (panel === 'Book') drawBook(true);
}, 300));
setInterval(() => {
  if (advance(desk)) render(); else clock();
}, 300);
advance(desk);
render(true);
