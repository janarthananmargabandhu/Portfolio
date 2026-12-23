'use strict';
/* Find-the-errors table. The chart is always computed from whatever the table says right now. */
(() => {
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLS = ['id', 'event', 'date', 'seats', 'fee', 'total'];
  const money = (n) => `₹${n.toLocaleString('en-IN')}`;
  const start = () => [
    { id: '101', event: 'Workshop A', date: '04 Mar 26', seats: 4, fee: 1500, total: 6000 },
    { id: '102', event: 'Workshop B', date: '05 Mar 26', seats: 2, fee: 2500, total: 5000 },
    { id: '103', event: 'Workshp A', date: '05 Mar 26', seats: 3, fee: 1500, total: 4500, bad: 'event', good: 'Workshop A', why: 'A misspelt name was being counted as a separate event.' },
    { id: '104', event: 'Retreat', date: '06 Mar 26', seats: 2, fee: 6000, total: 21000, bad: 'total', good: 12000, why: '2 seats at ₹6,000 is ₹12,000. Two digits were swapped.' },
    { id: '105', event: 'Workshop B', date: '3-7-26', seats: 3, fee: 2500, total: 7500, bad: 'date', good: '07 Mar 26', why: 'One date was in a different format, so it could be read as 3 July.' },
    { id: '106', event: 'Retreat', date: '08 Mar 26', seats: 1, fee: 6000, total: 6000 },
    { id: '106', event: 'Retreat', date: '08 Mar 26', seats: 1, fee: 6000, total: 6000, bad: 'id', why: 'ID 106 was entered twice, so its payment was counted twice.' },
    { id: '107', event: 'Workshop A', date: '09 Mar 26', seats: 2, fee: 1500, total: '3000 rs', bad: 'total', good: 3000, why: 'This total was typed as text, so the report left it out.' },
  ];
  let rows = start(), found = 0;

  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const show = (row, col) => (typeof row[col] === 'number' && col !== 'seats' ? money(row[col]) : String(row[col]));

  const chart = () => {
    const sums = new Map();
    for (const r of rows) sums.set(r.event, (sums.get(r.event) || 0) + (typeof r.total === 'number' ? r.total : 0));
    const max = 33000, box = $('chart'), all = [...sums.values()].reduce((a, b) => a + b, 0);
    for (const bar of [...box.children]) if (!sums.has(bar.dataset.k)) bar.remove();
    for (const [name, value] of sums) {
      let bar = [...box.children].find((b) => b.dataset.k === name);
      if (!bar) { bar = el('div', { className: 'bar' }, el('span'), el('div', {}, el('i')), el('b')); bar.dataset.k = name; box.append(bar); bar.offsetWidth; }
      bar.children[0].textContent = name;
      bar.querySelector('i').style.width = `${(value / max) * 100}%`;
      bar.children[2].textContent = money(value);
      bar.classList.toggle('odd', name === 'Workshp A');
    }
    $('sum').textContent = money(all);
    $('found').textContent = found;
    [...$('pips').children].forEach((pip, i) => pip.classList.toggle('on', i < found));
  };

  const fix = (row, tr) => {
    const { bad, good, why } = row;
    found++;
    if (bad === 'id') {
      rows = rows.filter((r) => r !== row);
      const next = tr.nextElementSibling || tr.previousElementSibling;
      const gone = () => tr.remove();
      if (calm) gone(); else tr.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(40px)' }], { duration: 350, easing: 'ease-in' }).onfinish = gone;
      if (tr.contains(document.activeElement)) next?.querySelector('button').focus({ preventScroll: true });
    } else {
      row[bad] = good;
      const cell = tr.querySelector(`[data-c="${bad}"]`);
      cell.textContent = show(row, bad);
      cell.classList.remove('hint'); cell.classList.add('fixed');
    }
    delete row.bad;
    chart();
    $('say').textContent = found === 5 ? `${why} That was the last one: the report is now right.` : why;
    const done = found === 5;
    $('hintbtn').disabled = $('fixall').disabled = done;
    document.querySelector('.result').classList.toggle('done', done);
  };

  const build = () => {
    $('rows').replaceChildren(...rows.map((row) => {
      const tr = el('tr');
      for (const col of COLS) {
        const b = el('button', { type: 'button', textContent: show(row, col) });
        b.dataset.c = col;
        b.addEventListener('click', () => {
          if (row.bad === col) return fix(row, tr);
          if (b.classList.contains('fixed')) return;
          $('say').textContent = `${b.textContent} is fine. Keep looking.`;
          if (!calm) b.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220 });
        });
        tr.append(el('td', {}, b));
      }
      row.tr = tr;
      return tr;
    }));
    chart();
  };

  $('hintbtn').addEventListener('click', () => {
    const row = rows.find((r) => r.bad);
    if (!row) return;
    row.tr.querySelector(`[data-c="${row.bad}"]`).classList.add('hint');
    $('say').textContent = 'Look at the highlighted cell, then click it to fix it.';
  });
  let job = 0;
  $('fixall').addEventListener('click', () => {
    clearInterval(job);
    const next = () => { const row = rows.find((r) => r.bad); if (row) fix(row, row.tr); else clearInterval(job); };
    next();
    job = setInterval(next, calm ? 0 : 650);
  });
  $('reset').addEventListener('click', () => {
    clearInterval(job);
    rows = start(); found = 0;
    $('hintbtn').disabled = $('fixall').disabled = false;
    document.querySelector('.result').classList.remove('done');
    $('say').textContent = 'Total collected by event, straight from the table.';
    build();
  });
  build();
})();
