// Наклон логотипа заставки и изображений тарифов. Чем меньше перспектива, тем заметнее объём.
const TILT_X_DEG = 6;
const TILT_Y_DEG = 8;
const PERSPECTIVE_PX = 1000;

const tiltEnabled = window.matchMedia(
  '(hover: hover) and (prefers-reduced-motion: no-preference)'
);

document.querySelectorAll('.plan h3, .splash').forEach((area) => {
  area.style.setProperty('--perspective', PERSPECTIVE_PX + 'px');

  // Измеряем неподвижную область, чтобы картинка не дрожала.
  area.addEventListener('pointermove', (event) => {
    if (!tiltEnabled.matches || event.pointerType === 'touch') return;
    const rect = area.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    area.style.setProperty('--tilt-x', -y * TILT_X_DEG + 'deg');
    area.style.setProperty('--tilt-y', x * TILT_Y_DEG + 'deg');
  });

  function resetTilt() {
    area.style.removeProperty('--tilt-x');
    area.style.removeProperty('--tilt-y');
  }

  area.addEventListener('pointerleave', resetTilt);
  area.addEventListener('pointercancel', resetTilt);
});

// Высота зависит от самой длинной карточки в обоих разделах.
function measureTickets() {
  const styles = document.documentElement.style;
  styles.removeProperty('--ticket-height');
  styles.removeProperty('--ticket-fit');
  const tickets = [...document.querySelectorAll('.ticket')];
  const height = Math.max(...tickets.map((ticket) => ticket.offsetHeight));
  styles.setProperty('--ticket-height', height + 'px');
}

// Вертикальная прокрутка управляет обеими каруселями.
function initCarousel(section) {
  const track = section.querySelector('.track');
  const cards = [...track.children];
  const isSteps = section.classList.contains('steps');
  const last = cards.length - 1;
  let active = -1;

  section.style.setProperty('--last', last);
  section.classList.add('is-ready');

  // В альбомной ориентации учитываем часть иллюстрации за краем карточки.
  function resize() {
    track.style.removeProperty('--fit');
    if (isSteps) measureTickets();
    const style = getComputedStyle(track);
    const overhang =
      parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const height =
      Math.max(...cards.map((card) => card.offsetHeight)) + overhang;
    const fit = Math.min(1, (track.clientHeight * 0.94) / height);
    track.style.setProperty('--fit', fit);
    if (isSteps) document.documentElement.style.setProperty('--ticket-fit', fit);
    update();
  }

  function update() {
    const distance = section.offsetHeight - track.offsetHeight;
    const progress = -section.getBoundingClientRect().top / distance;
    const index = Math.max(0, Math.min(last, Math.round(progress * last)));
    if (active === index) return;

    active = index;
    cards.forEach((card, i) => {
      card.style.setProperty('--offset', i - active);
      if (i === active) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });
  }

  // Клавиши и горизонтальный свайп меняют ту же позицию страницы.
  function move(direction) {
    const index = active + direction;
    if (index < 0 || index > last) return;

    const start = window.scrollY + section.getBoundingClientRect().top;
    const step = (section.offsetHeight - track.offsetHeight) / last;
    window.scrollTo({ top: start + index * step });
  }

  section.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });

  let startX;
  track.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    startX = event.clientX;
    track.setPointerCapture(event.pointerId);
  });

  track.addEventListener('pointerup', (event) => {
    if (!track.hasPointerCapture(event.pointerId)) return;
    const delta = startX - event.clientX;
    if (Math.abs(delta) > 40) move(Math.sign(delta));
  });

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', resize);
  document.fonts.ready.then(resize);
  resize();
}

document.querySelectorAll('.strip').forEach(initCarousel);

const kiln = document.querySelector('.kiln button');
kiln.addEventListener('click', () => {
  const expanded = kiln.getAttribute('aria-expanded') === 'true';
  kiln.setAttribute('aria-expanded', String(!expanded));
});
