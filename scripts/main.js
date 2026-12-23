// Наклон логотипа заставки. Чем меньше перспектива, тем заметнее объём.
const TILT_X_DEG = 6;
const TILT_Y_DEG = 8;
const PERSPECTIVE_PX = 1000;

const tiltEnabled = window.matchMedia(
  '(hover: hover) and (prefers-reduced-motion: no-preference)'
);

document.querySelectorAll('.splash').forEach((area) => {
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

// Лёгкое отталкивание в тарифах и финальной надписи.
const SIGN_RADIUS = 1.8; // В ширинах плитки
const SIGN_SHIFT = 4; // Максимальное смещение в процентах
const SIGN_RETURN_MS = 1100;

document.querySelectorAll('.tile-sign').forEach((sign) => {
  const columns = Number(getComputedStyle(sign).getPropertyValue('--columns'));
  const tiles = [...sign.children].map((image, index) => ({
    image, col: index % columns, row: Math.floor(index / columns),
    x: 0, y: 0, dx: 0, dy: 0,
  }));
  let lastMove = 0;
  let frame = 0;
  let previousTime = 0;

  function animate(now) {
    const elapsed = Math.max(0, now - lastMove);
    const force = Math.max(0, 1 - elapsed / SIGN_RETURN_MS) ** 2;
    const dt = previousTime ? now - previousTime : 16;
    const blend = 1 - Math.exp(-dt / 90);
    previousTime = now;
    for (const tile of tiles) {
      tile.x += (tile.dx * force - tile.x) * blend;
      tile.y += (tile.dy * force - tile.y) * blend;
      tile.image.style.transform = `translate(${tile.x}%, ${tile.y}%)`;
    }
    if (elapsed < SIGN_RETURN_MS + 300) {
      frame = requestAnimationFrame(animate);
    } else {
      frame = previousTime = 0;
      for (const tile of tiles) {
        tile.x = tile.y = 0;
        tile.image.style.removeProperty('transform');
      }
    }
  }

  function repel(event) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = sign.getBoundingClientRect();
    const x = (event.clientX - rect.left) * columns / rect.width;
    const y = (event.clientY - rect.top) * (tiles.length / columns) / rect.height;
    for (const tile of tiles) {
      const dx = tile.col + .5 - x;
      const dy = tile.row + .5 - y;
      const distance = Math.hypot(dx, dy);
      const strength = SIGN_SHIFT * Math.max(0, 1 - distance / SIGN_RADIUS);
      tile.dx = strength * dx / Math.max(distance, .35);
      tile.dy = strength * dy / Math.max(distance, .35);
    }

    // Соседние плитки уступают место друг другу, сохраняя швы.
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      if (tile.col && tile.dx >= 0) tile.dx = Math.max(tile.dx, tiles[i - 1].dx);
      if (tile.row && tile.dy >= 0) tile.dy = Math.max(tile.dy, tiles[i - columns].dy);
    }
    for (let i = tiles.length - 1; i >= 0; i--) {
      const tile = tiles[i];
      if (tile.col && tile.dx < 0) tiles[i - 1].dx = Math.min(tiles[i - 1].dx, tile.dx);
      if (tile.row && tile.dy < 0) tiles[i - columns].dy = Math.min(tiles[i - columns].dy, tile.dy);
    }
    lastMove = performance.now();
    if (!frame) frame = requestAnimationFrame(animate);
  }
  sign.addEventListener('pointermove', repel);
  sign.addEventListener('pointerdown', repel);
});

// Смещение в процентах от размера плитки и наклон в градусах.
const HEADING_SLIDE = 10;
const HEADING_TURN = 2;

document.querySelectorAll('h2 img').forEach((image) => {
  // Область наведения остаётся на месте, пока картинка выскальзывает.
  const area = document.createElement('span');
  area.className = 'heading-tile';
  image.replaceWith(area);
  area.append(image);

  area.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    const box = area.getBoundingClientRect();
    const x = box.left + box.width / 2 - event.clientX;
    const y = box.top + box.height / 2 - event.clientY;
    const angle = Math.atan2(y, x);
    area.style.setProperty('--slide-x', Math.cos(angle) * HEADING_SLIDE + '%');
    area.style.setProperty('--slide-y', Math.sin(angle) * HEADING_SLIDE + '%');
    area.style.setProperty('--turn', (x < 0 ? -1 : 1) * HEADING_TURN + 'deg');
  });
});

// Только карточки сообщества сохраняют общую высоту.
function measureTickets() {
  const styles = document.documentElement.style;
  styles.removeProperty('--ticket-height');
  styles.removeProperty('--ticket-fit');
  const tickets = [...document.querySelectorAll('.features .ticket')];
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
    // Меню не масштабируется вместе с карточками сценария.
    const menu = Math.min(parseFloat(style.paddingTop), track.clientHeight * .42);
    const overhang =
      parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) - menu;
    const height =
      Math.max(...cards.map((card) => card.offsetHeight)) + overhang;
    const fit = Math.min(1, ((track.clientHeight - menu) * 0.94) / height);
    track.style.setProperty('--fit', fit);
    if (isSteps)
      document.documentElement.style.setProperty('--ticket-fit', fit);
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

// Линия выемок следует за высотой заголовка или описания тарифа.
const seams = new ResizeObserver(entries => {
  for (const { target } of entries) {
    const card = target.parentElement;
    card.style.setProperty('--seam', target.offsetTop + target.offsetHeight + 'px');
  }
});
document.querySelectorAll('.ticket h3, .plan p, .plan h3').forEach(element => {
  seams.observe(element);
});

// На карте одновременно открыта только одна подпись.
const callouts = document.querySelectorAll('.callout');
function showStation(active) {
  for (const item of callouts) {
    const open = item === active;
    item.querySelector('button').setAttribute('aria-expanded', String(open));
    item.querySelector('p').hidden = !open;
  }
}
for (const item of callouts) {
  const button = item.querySelector('button');
  item.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showStation(item);
  });
  item.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') showStation(null);
  });
  button.addEventListener('click', event => {
    if (event.pointerType === 'mouse') return showStation(item);
    showStation(item.querySelector('p').hidden ? item : null);
  });
  button.addEventListener('blur', () => {
    if (!item.matches(':hover')) showStation(null);
  });
}
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.callout')) showStation(null);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') showStation(null);
});

// Мобильное меню закрывается после перехода, по Escape и клику снаружи.
const header = document.querySelector('header');
const burger = header.querySelector('.burger');

function closeMenu() {
  burger.setAttribute('aria-expanded', 'false');
}

burger.addEventListener('click', () => {
  const open = burger.getAttribute('aria-expanded') === 'true';
  burger.setAttribute('aria-expanded', String(!open));
});

document.addEventListener('click', event => {
  if (!header.contains(event.target) || event.target.closest('header a')) closeMenu();
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    burger.focus();
  }
});

header.addEventListener('focusout', event => {
  if (!header.contains(event.relatedTarget)) closeMenu();
});
matchMedia('(min-width: 961px)').addEventListener('change', closeMenu);
