// On phones the controls live in a sheet at the bottom: the senses always show, the rest slides up. On larger screens this does nothing.
export function makeSheet(canvas, onMove) {
  const $ = (s) => document.querySelector(s), nav = $('nav'), grip = $('#grip'), senses = $('#senses'), tools = $('#tools'), finder = $('#finder'), phone = matchMedia('(max-width:760px)'); let open = false, drag = null, moved = false;
  const hidden = () => nav.offsetHeight - (senses.offsetTop + senses.offsetHeight + (parseFloat(getComputedStyle(nav).paddingBottom) || 0));   // how much is out of sight when closed
  const set = (o) => {
    open = o && phone.matches; nav.classList.remove('drag'); document.body.classList.toggle('open', open); onMove(open ? nav.offsetHeight * 0.4 : 0); grip.setAttribute('aria-expanded', open); grip.setAttribute('aria-label', open ? 'Hide controls' : 'Show all controls');
    const low = phone.matches ? hidden() : 0; nav.style.transform = phone.matches && !open ? `translateY(${low}px)` : ''; document.body.style.setProperty('--sheet', `${nav.offsetHeight - (open ? 0 : low)}px`);
    for (const g of nav.children) if (g !== grip && g !== senses) g.inert = phone.matches && !open;                                            // what you cannot see cannot be tabbed to
  };
  const fit = () => { (phone.matches ? nav : finder).append(tools); tools.inert = false; set(open); };
  grip.onclick = () => set(!open);
  nav.addEventListener('pointerdown', (e) => { moved = false; if (phone.matches && e.isPrimary) drag = { y: e.clientY, from: open ? 0 : hidden(), last: e.clientY, at: e.timeStamp, v: 0 }; });
  addEventListener('pointermove', (e) => {
    if (!drag || !e.isPrimary) return; const d = e.clientY - drag.y; if (!moved && Math.abs(d) < 8) return; if (!moved) { moved = true; nav.classList.add('drag'); }
    drag.v += ((e.clientY - drag.last) / Math.max(1, e.timeStamp - drag.at) - drag.v) * 0.5; drag.last = e.clientY; drag.at = e.timeStamp; drag.now = Math.min(hidden(), Math.max(0, drag.from + d)); nav.style.transform = `translateY(${drag.now}px)`;
  });
  const drop = () => { if (drag && moved) set(Math.abs(drag.v) > 0.25 ? drag.v < 0 : drag.now < hidden() / 2); drag = null; }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  nav.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);                       // the end of a swipe is not a tap
  canvas.addEventListener('pointerdown', () => open && set(false));
  phone.addEventListener('change', fit); new ResizeObserver(() => drag || set(open)).observe(nav); fit();
  return { get open() { return open; }, set };
}
