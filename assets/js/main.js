'use strict';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const all = (selector, from = document) => [...from.querySelectorAll(selector)];
root.classList.add('js');

/* Theme button, with a circular reveal where the browser supports it. */
{
  const button = document.getElementById('theme');
  button.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch { /* private mode */ }
    };
    if (!document.startViewTransition || calm) return apply();
    const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    document.startViewTransition(apply).ready.then(() => {
      root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`] },
        { duration: 600, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
  });
}

/* Reveal on scroll, and number count-up. */
{
  const count = (el) => {
    const end = Number(el.dataset.n), start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 1400);
      el.textContent = Math.round(end * (1 - (1 - t) ** 4)).toLocaleString('en-US');
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const seen = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      seen.unobserve(e.target);
      e.target.style.setProperty('--d', `${i * 90}ms`);
      e.target.classList.add('in');
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  all('[data-r]').forEach((el) => seen.observe(el));
  if (!calm) all('.facts [data-n]').forEach(count);
  // Looping illustrations run only while they are on screen.
  const live = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('live', e.isIntersecting)));
  all('.tile').forEach((el) => live.observe(el));
}

/* Header, current section and stacking project cards. */
{
  const top = document.querySelector('.top');
  const links = all('.top nav a'), sections = links.map((a) => document.querySelector(a.hash));
  const cards = all('.card'), stacked = matchMedia('(min-width: 961px) and (min-height: 640px)');
  let before = scrollY, queued = false, current = null;
  const update = () => {
    queued = false;
    const y = scrollY;
    top.classList.toggle('solid', y > 40);
    if (Math.abs(y - before) > 6) { top.classList.toggle('away', y > before && y > innerHeight * 0.6); before = y; }
    let now = null;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) now = links[i]; });
    if (now !== current) {
      current?.removeAttribute('aria-current');
      current = now;
      current?.setAttribute('aria-current', 'true');
    }
    cards.forEach((card, i) => {
      const next = cards[i + 1];
      const t = next && stacked.matches && !calm ? 1 - Math.min(1, Math.max(0, (next.getBoundingClientRect().top - 90) / (innerHeight - 90))) : 0;
      card.style.transform = t ? `scale(${1 - t * 0.06})` : '';
      card.style.setProperty('--dim', t * 0.45);
    });
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  top.addEventListener('focusin', () => top.classList.remove('away'));
  update();
}

/* Pointer effects, for a mouse only. */
if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  for (const tile of all('.tile')) {
    tile.addEventListener('pointermove', (e) => {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty('--x', `${e.clientX - r.left}px`);
      tile.style.setProperty('--y', `${e.clientY - r.top}px`);
    });
  }
  for (const card of all('.card')) {
    const show = card.querySelector('.show');
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      show.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
      show.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 7}deg`);
    });
    card.addEventListener('pointerleave', () => { show.style.removeProperty('--ry'); show.style.removeProperty('--rx'); });
  }
  for (const btn of all('.btn')) {
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.16}px ${(e.clientY - r.top - r.height / 2) * 0.24}px`;
    });
    btn.addEventListener('pointerleave', () => { btn.style.translate = ''; });
  }
}

/* Project screens: switch pictures, or load the real app in the phone. */
{
  for (const group of all('.swap')) {
    const img = group.parentElement.querySelector('img'), buttons = all('button', group);
    for (const b of buttons) b.addEventListener('click', () => {
      buttons.forEach((x) => x.setAttribute('aria-pressed', x === b));
      img.src = b.dataset.src; img.alt = b.dataset.alt;
      if (!calm) img.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 350 });
    });
  }
  const live = document.getElementById('live'), phones = document.getElementById('phones'), stills = phones.innerHTML;
  live.addEventListener('click', () => {
    const on = phones.classList.toggle('live');
    live.textContent = on ? 'Close the app' : 'Use it right here';
    if (!on) { phones.innerHTML = stills; return; }
    const frame = Object.assign(document.createElement('iframe'), { src: live.dataset.url, title: 'Thrive app, running live' });
    phones.replaceChildren(frame);
    if (innerWidth < 961) phones.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  });
}

/* Copy email. */
{
  const copy = document.getElementById('copy');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.mail); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy failed'; }
    setTimeout(() => { copy.textContent = 'Copy email'; }, 1800);
  });
}

/* Contact form: sends in place, and still works as a plain POST without JavaScript. */
{
  const form = document.getElementById('form'), status = document.getElementById('status');
  const button = form.querySelector('button');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const response = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message);
      form.reset();
      status.textContent = 'Message sent. Thank you, I will reply by email.';
    } catch {
      status.textContent = 'The message was not sent. Please email me directly instead.';
    } finally {
      button.disabled = false;
    }
  });
}
