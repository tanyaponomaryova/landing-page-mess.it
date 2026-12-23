// Наклон логотипа заставки. Чем меньше перспектива, тем заметнее объём.
const TILT_X_DEG = 15;
const TILT_Y_DEG = 15;
const PERSPECTIVE_PX = 500;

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
const SIGN_SHIFT = 10; // Максимальное смещение в процентах
const SIGN_RETURN_MS = 1100;

document.querySelectorAll('.tile-sign').forEach((sign) => {
  const columns = Number(getComputedStyle(sign).getPropertyValue('--columns'));
  const tiles = [...sign.children].map((image, index) => ({
    image,
    col: index % columns,
    row: Math.floor(index / columns),
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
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
    const x = ((event.clientX - rect.left) * columns) / rect.width;
    const y =
      ((event.clientY - rect.top) * (tiles.length / columns)) / rect.height;
    for (const tile of tiles) {
      const dx = tile.col + 0.5 - x;
      const dy = tile.row + 0.5 - y;
      const distance = Math.hypot(dx, dy);
      const strength = SIGN_SHIFT * Math.max(0, 1 - distance / SIGN_RADIUS);
      tile.dx = (strength * dx) / Math.max(distance, 0.35);
      tile.dy = (strength * dy) / Math.max(distance, 0.35);
    }

    // Соседние плитки уступают место друг другу, сохраняя швы.
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      if (tile.col && tile.dx >= 0)
        tile.dx = Math.max(tile.dx, tiles[i - 1].dx);
      if (tile.row && tile.dy >= 0)
        tile.dy = Math.max(tile.dy, tiles[i - columns].dy);
    }
    for (let i = tiles.length - 1; i >= 0; i--) {
      const tile = tiles[i];
      if (tile.col && tile.dx < 0)
        tiles[i - 1].dx = Math.min(tiles[i - 1].dx, tile.dx);
      if (tile.row && tile.dy < 0)
        tiles[i - columns].dy = Math.min(tiles[i - columns].dy, tile.dy);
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

// Колесо и перетаскивание дополняют нативные горизонтальные жесты.
document.querySelectorAll('.strip .track').forEach((track) => {
  const cards = [...track.children];
  let startX;
  let startScroll;
  let startIndex;

  // Позиция прокрутки, при которой карточка стоит по центру.
  const center = (card) =>
    card.offsetLeft +
    card.offsetWidth / 2 -
    track.offsetLeft -
    track.clientWidth / 2;
  const nearest = () =>
    cards.reduce(
      (best, card, i) =>
        Math.abs(center(card) - track.scrollLeft) <
        Math.abs(center(cards[best]) - track.scrollLeft)
          ? i
          : best,
      0
    );

  // Пока карточка движется, не передаём инерцию колеса странице.
  let wheelTarget = null;
  track.closest('.strip').addEventListener(
    'wheel',
    (event) => {
      if (
        event.ctrlKey ||
        event.shiftKey ||
        !event.cancelable ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
        track.scrollWidth <= track.clientWidth
      )
        return;

      const direction = Math.sign(event.deltaY);
      if (
        wheelTarget !== null &&
        event.timeStamp < wheelTarget.until &&
        direction === wheelTarget.direction
      ) {
        event.preventDefault();
        return;
      }

      const index =
        wheelTarget && event.timeStamp < wheelTarget.until
          ? wheelTarget.index
          : nearest();
      const next = index + direction;
      // За пределами ленты продолжаем обычную прокрутку страницы.
      if (!cards[next]) return;

      event.preventDefault();
      wheelTarget = { index: next, direction, until: event.timeStamp + 450 };
      track.scrollTo({
        left: center(cards[next]),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    },
    { passive: false }
  );

  track.addEventListener('pointerdown', (event) => {
    // Телефоны и планшеты используют обычную прокрутку браузера.
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (track.scrollWidth <= track.clientWidth) return;
    wheelTarget = null;
    startX = event.clientX;
    startScroll = track.scrollLeft;
    startIndex = nearest();
    track.classList.add('dragging');
    track.setPointerCapture(event.pointerId);
  });

  track.addEventListener('pointermove', (event) => {
    if (!track.hasPointerCapture(event.pointerId)) return;
    track.scrollLeft = startScroll - (event.clientX - startX);
  });

  function release(event) {
    if (!track.classList.contains('dragging')) return;
    const delta = startX - event.clientX;
    let index = nearest();
    // Даже короткое движение переводит к соседней карточке.
    if (index === startIndex && Math.abs(delta) > 40) index += Math.sign(delta);
    index = Math.max(0, Math.min(cards.length - 1, index));
    track.scrollTo({ left: center(cards[index]), behavior: 'smooth' });
    setTimeout(() => track.classList.remove('dragging'), 500);
  }
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
});

// Замкнутый контур плашки с четырьмя полукруглыми выемками.
const planFrames = new ResizeObserver((entries) => {
  for (const { target, borderBoxSize } of entries) {
    const svg = target.querySelector('svg');
    const { inlineSize, blockSize } = borderBoxSize[0];
    if (!inlineSize || !blockSize) continue;

    const scale = 117 / (1.55 * parseFloat(getComputedStyle(target).fontSize));
    const w = inlineSize * scale - 4;
    const h = blockSize * scale - 4;
    const x = w / 2;
    const y = h / 2;
    svg.setAttribute('viewBox', `-2 -2 ${w + 4} ${h + 4}`);
    svg.querySelector('path').setAttribute('d', `
      M19 0 H${x - 10} a10 10 0 0 0 20 0
      H${w - 19} Q${w} 0 ${w} 19
      V${y - 10} a10 10 0 0 0 0 20
      V${h - 19} Q${w} ${h} ${w - 19} ${h}
      H${x + 10} a10 10 0 0 0 -20 0
      H19 Q0 ${h} 0 ${h - 19}
      V${y + 10} a10 10 0 0 0 0 -20
      V19 Q0 0 19 0 Z
    `);
  }
});

document.querySelectorAll('.plan-key').forEach((label) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(document.createElementNS(svg.namespaceURI, 'path'));
  label.prepend(svg);
  planFrames.observe(label, { box: 'border-box' });
});

// Линия выемок следует за высотой заголовка или описания тарифа.
const seams = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const card = target.parentElement;
    // При изменении высоты плиток выемки остаются под описанием.
    const seam = card.querySelector(':scope > p.ticket-copy') ?? target;
    card.style.setProperty('--seam', seam.offsetTop + seam.offsetHeight + 'px');
  }
});
document
  .querySelectorAll('.ticket h3, .plan p, .plan h3')
  .forEach((element) => {
    seams.observe(element, { box: 'border-box' });
  });

// Карта мастерской: одновременно открыта только одна плашка.
// На каком расстоянии от центра кружочка (в пикселях) открывается плашка.
const DOT_RADIUS_PX = 90;

const workshop = document.querySelector('.workshop');
const callouts = [...document.querySelectorAll('.callout')];
const desktop = matchMedia('(min-width: 961px)');

function showStation(active) {
  // Если точка в правой части карты, плашка открывается влево.
  if (active) {
    const map = workshop.getBoundingClientRect();
    const point = active.getBoundingClientRect();
    active.classList.toggle('flip', point.left - map.left > map.width * 0.65);
  }
  for (const item of callouts) {
    const open = item === active;
    item.classList.toggle('is-open', open);
    item.querySelector('.dot').setAttribute('aria-expanded', String(open));
  }
}

// Курсор над плашкой или на линии к ней: не закрываем, чтобы можно было читать.
function overCard(item, x, y) {
  const point = item.getBoundingClientRect();
  const card = item.querySelector('.card').getBoundingClientRect();
  return (
    x >= Math.min(card.left, point.left) &&
    x <= Math.max(card.right, point.left) &&
    y >= card.top &&
    y <= card.bottom
  );
}

if (workshop) {
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !desktop.matches) return;
    const { clientX: x, clientY: y } = event;
    const current = callouts.find((item) => item.classList.contains('is-open'));
    if (current && overCard(current, x, y)) return;

    let nearest = null;
    let best = DOT_RADIUS_PX;
    for (const item of callouts) {
      const point = item.getBoundingClientRect();
      const distance = Math.hypot(x - point.left, y - point.top);
      if (distance <= best) {
        nearest = item;
        best = distance;
      }
    }
    if (nearest !== (current || null)) showStation(nearest);
  });
}

for (const item of callouts) {
  const dot = item.querySelector('.dot');
  // Нажатие на телефоне и переход клавишей Tab.
  dot.addEventListener('click', (event) => {
    const open = item.classList.contains('is-open');
    showStation(
      open && event.pointerType !== 'mouse' && !desktop.matches ? null : item
    );
  });
  dot.addEventListener('focus', () => {
    if (dot.matches(':focus-visible')) showStation(item);
  });
  dot.addEventListener('blur', () => {
    if (desktop.matches && !item.matches(':hover')) showStation(null);
  });
  item
    .querySelector('.close')
    .addEventListener('click', () => showStation(null));
}
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('.callout')) showStation(null);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') showStation(null);
});
desktop.addEventListener('change', () => showStation(null));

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

document.addEventListener('click', (event) => {
  if (!header.contains(event.target) || event.target.closest('header a'))
    closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (
    event.key === 'Escape' &&
    burger.getAttribute('aria-expanded') === 'true'
  ) {
    closeMenu();
    burger.focus();
  }
});

header.addEventListener('focusout', (event) => {
  if (!header.contains(event.relatedTarget)) closeMenu();
});
matchMedia('(min-width: 961px)').addEventListener('change', closeMenu);

// Меню прячется при листании вниз и возвращается, когда снова нужно.
const MENU_THRESHOLD = 8; // Мелкие подрагивания прокрутки не учитываем
let lastScroll = window.scrollY;

function showMenu(visible) {
  header.classList.toggle('is-hidden', !visible);
}

window.addEventListener(
  'scroll',
  () => {
    const y = Math.max(0, window.scrollY);
    if (Math.abs(y - lastScroll) < MENU_THRESHOLD) return;

    const busy =
      burger.getAttribute('aria-expanded') === 'true' ||
      header.querySelector(':focus-visible');
    // У начала страницы и при прокрутке вверх меню видно.
    showMenu(busy || y < lastScroll || y < header.offsetHeight * 2);
    lastScroll = y;
  },
  { passive: true }
);

// Мышь у верхнего края или переход клавишей Tab тоже открывают меню.
window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' && event.clientY < 40) showMenu(true);
});
header.addEventListener('focusin', () => showMenu(true));
