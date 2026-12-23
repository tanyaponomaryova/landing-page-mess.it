// Расстояния — в ширинах плитки, время — в миллисекундах.
const HERO = {
  radius: 10,
  distance: 10,
  rotation: 12,
  pushMs: 150,
  // Возврат начинается сразу после импульса, без паузы.
  returnMs: 30000,
  fadeMs: 350,
  colors: ['pink'],
};

// Схема Mess.it. Каждая буква A–X соответствует рисунку 01–24.
const logoLayout = [
  '.........................................MJLC........',
  '.........................................UFNW........',
  '.........................................GDAS........',
  '.........................................BPVT........',
  '........ORQ....................IEHK.........XM.......',
  '........PAE...................ROUFNJ.......HVI.QL....',
  '.......CBXT..................WEC.IJQG.....ANKP.SW.OVL',
  '......MBURD.............XFHE.UF..HPJO...LTIMSRAWBNV..',
  '......CXDQG..KE........VJGAS.BX.IWMUP.....KOHNRCDF...',
  '.....QLTEXC.LTSG..ORM..DN.IJ.A..UPWBK.....FVHQ.MT....',
  'NK..GHEFLQI.CPSR.DJXA.VW.EWH.AP...........NTJS.LVFBRK',
  'XMDIGCOQUUIETSFN.QGPH.JK.....OAWMBVC......DLRX.MVWN..',
  '.SGEORD.CAQTHPKB.F..X..IUJLM..QUPIHEL.....FBRG.TJD...',
  '.XOVAKC.WNSMHAUP.D.J......TRS....GIQWL....NFEX.BV....',
  '.COEMS...HUN.FVGDWQ..JLTI.OAK.PBR..CX..E..XLTF.......',
  '..PNB....SA..VIQDU...HMOJ.GCKRWET.UDS.LA..XHFO.......',
  '...G.........KMN.BQRCVIPJWEB.GCUJWSR..IM.FANDK.......',
  '.............QHP......VLOTX..EMCNAT...H..LIDRVSW.....',
  '.............KPOBJQ..........FXGUE......TLUA.........',
  '.............WIPR.............CQO....................',
  '.............MHGK....................................',
];

// 404 использует тот же движок, что и логотип.
function errorLayout() {
  const four = [
    '.....###.',
    '....####.',
    '...#####.',
    '..###.##.',
    '.###..##.',
    '###...##.',
    '#########',
    '#########',
    '......##.',
    '......##.',
    '......##.',
  ];
  const zero = [
    '..#####..',
    '.#######.',
    '###...###',
    '###...###',
    '###...###',
    '###...###',
    '###...###',
    '###...###',
    '###...###',
    '.#######.',
    '..#####..',
  ];
  let seed = 404;
  return four.map((row, i) =>
    (row + '..' + zero[i] + '..' + row).replace(/#/g, () =>
      String.fromCharCode(65 + ((seed = (seed * 31) % 997) % 24))
    )
  );
}

function initMosaic(canvas) {
  const layout = canvas.hasAttribute('data-error') ? errorLayout() : logoLayout;
  canvas.style.aspectRatio = layout[0].length + 4 + ' / ' + (layout.length + 4);
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const columns = layout[0].length + 4;
  const rows = layout.length + 4;
  const tiles = [];
  const sheets = HERO.colors.map((color) => {
    const sheet = new Image();
    sheet.src = 'img/tiles/hero/' + color + '.webp';
    return sheet;
  });

  layout.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      if (letter === '.') return;
      tiles.push({
        homeX: x + 2.5,
        homeY: y + 2.5,
        pattern: letter.charCodeAt(0) - 65,
        color: 0,
        previous: 0,
        changed: -Infinity,
        inside: false,
        impulse: -Infinity,
        dx: 0,
        dy: 0,
        angle: 0,
        turn: 0,
        x: x + 2.5,
        y: y + 2.5,
        target: {},
        follow: { x: x + 2.5, y: y + 2.5, angle: 0 },
      });
    });
  });

  // Для каждой пары фиксируем ось разделения один раз. Если между
  // плитками уже есть цепочка соседей, отдельная проверка не нужна.
  function buildAxis(key, limit) {
    const horizontal = key === 'x';
    const home = horizontal ? 'homeX' : 'homeY';
    const cross = horizontal ? 'homeY' : 'homeX';
    const order = [...tiles].sort((a, b) => a[home] - b[home]);
    const links = new Map();

    for (const tile of order) {
      const earlier = [];
      const covered = new Set();
      for (let i = links.size - 1; i >= 0; i--) {
        const other = order[i];
        if (covered.has(other)) continue;
        const along = tile[home] - other[home];
        const across = Math.abs(tile[cross] - other[cross]);
        if (along < across || (horizontal && along === across)) continue;
        earlier.push(other);
        covered.add(other);
        for (const previous of links.get(other).covered) covered.add(previous);
      }
      links.set(tile, { earlier, covered });
    }

    return order.map((tile) => ({
      tile,
      earlier: links.get(tile).earlier,
      limit,
    }));
  }

  const horizontal = buildAxis('x', columns);
  const vertical = buildAxis('y', rows);

  // Соседи делят смещение. Обратный проход оставляет место до края
  // холста, прямой устраняет даже малые пересечения в плотных рядах.
  function separate(axis, key) {
    for (let pass = 0; pass < 4; pass++) {
      for (const { tile, earlier } of axis) {
        for (const other of earlier) {
          const overlap =
            other.target[key] + other.half + tile.half - tile.target[key];
          if (overlap <= 0) continue;
          other.target[key] -= overlap / 2;
          tile.target[key] += overlap / 2;
        }
      }
    }

    for (const { tile, limit } of axis) tile.max = limit - tile.half;
    for (let i = axis.length - 1; i >= 0; i--) {
      const { tile, earlier } = axis[i];
      for (const other of earlier) {
        other.max = Math.min(other.max, tile.max - tile.half - other.half);
      }
    }
    for (const { tile, earlier } of axis) {
      let min = tile.half;
      for (const other of earlier) {
        min = Math.max(min, other.target[key] + other.half + tile.half);
      }
      tile.target[key] = Math.min(tile.max, Math.max(min, tile.target[key]));
    }
  }

  let pending = false;
  let lastFrame = 0;
  let lastMove = -Infinity;
  let pointer = null;

  function refresh() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(render);
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio, 3);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    refresh();
  }

  // События мыши лишь обновляют координаты. Анимация идёт в своём
  // ритме и не запускается заново при каждом движении указателя.
  function move(event) {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) * columns) / box.width;
    const y = ((event.clientY - box.top) * rows) / box.height;
    if (pointer && pointer.x === x && pointer.y === y) return;
    pointer = { x, y };
    lastMove = performance.now();
    refresh();
  }

  function leave() {
    pointer = null;
    for (const tile of tiles) tile.inside = false;
  }

  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', leave);
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') leave();
  });
  window.addEventListener('blur', leave);

  function updateTargets(now) {
    for (const tile of tiles) {
      if (pointer) {
        const dx = tile.homeX - pointer.x;
        const dy = tile.homeY - pointer.y;
        const distance = Math.hypot(dx, dy);
        const inside = distance < HERO.radius;
        if (inside && !tile.inside) {
          tile.previous = tile.color;
          tile.color = (tile.color + 1) % sheets.length;
          tile.changed = now;
        }
        tile.inside = inside;
        if (inside) {
          // Мягкое ядро не даёт направлению скачком развернуться в центре.
          const strength = (1 - distance / HERO.radius) ** 2;
          const push =
            (HERO.distance * strength) / Math.hypot(dx, dy, HERO.radius * 0.15);
          tile.dx = dx * push;
          tile.dy = dy * push;
          tile.turn =
            (((tile.pattern % 2 ? 1 : -1) * HERO.rotation * Math.PI) / 180) *
            strength;
          tile.impulse = lastMove;
        }
      }

      // Даже под неподвижной мышью импульс затухает, а цвет сохраняется.
      const age = Math.max(0, now - tile.impulse) / HERO.returnMs;
      const weight = motion.matches || age >= 1 ? 0 : (1 - age) ** 3;
      tile.target.x = tile.homeX + tile.dx * weight;
      tile.target.y = tile.homeY + tile.dy * weight;
      tile.target.angle = tile.turn * weight;
      tile.half = (1 + Math.abs(tile.target.angle)) / 2;
    }
    separate(horizontal, 'x');
    separate(vertical, 'y');
  }

  // Две ступени сглаживания сохраняют инерцию при смене направления.
  // Общий коэффициент для всех плиток сохраняет зазоры между ними.
  function animate(now) {
    const dt = lastFrame ? Math.min(40, now - lastFrame) : 16;
    lastFrame = now;
    const blend = motion.matches ? 1 : 1 - Math.exp((-4.75 * dt) / HERO.pushMs);
    updateTargets(now);
    let moving = false;
    for (const tile of tiles) {
      for (const key of ['x', 'y', 'angle']) {
        tile.follow[key] += (tile.target[key] - tile.follow[key]) * blend;
        tile[key] += (tile.follow[key] - tile[key]) * blend;
      }
      if (
        Math.abs(tile.x - tile.homeX) +
          Math.abs(tile.y - tile.homeY) +
          Math.abs(tile.angle) >
        0.0005
      )
        moving = true;
    }
    if (!moving) {
      for (const tile of tiles) {
        tile.x = tile.follow.x = tile.homeX;
        tile.y = tile.follow.y = tile.homeY;
        tile.angle = tile.follow.angle = 0;
      }
      lastFrame = 0;
    }
    return moving;
  }

  const tagline = canvas.closest('.hero')?.querySelector('.tagline');
  const desktop = matchMedia('(min-width: 961px)');
  const textColor = getComputedStyle(canvas).color;
  const lines = tagline?.innerHTML
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim().replace(/\s+/g, ' '));

  // Координаты и интерлиньяж заданы в плитках сетки Mess.it.
  function drawTagline() {
    if (!tagline || !desktop.matches) return;
    ctx.save();
    ctx.translate(19.65, 4.42);
    ctx.scale(0.01, 0.01);
    ctx.fillStyle = textColor;
    ctx.font = '140px Sexsmith';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => ctx.fillText(line, 0, i * 119));
    ctx.restore();
    tagline.classList.add('in-mosaic');
  }

  function render(now) {
    pending = false;
    if (!sheets[0].naturalWidth) return;
    let playing = animate(now);
    const unit = canvas.width / columns;
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    ctx.clearRect(0, 0, columns, rows + 1);

    for (const tile of tiles) {
      const fade = HERO.fadeMs
        ? Math.max(0, Math.min(1, (now - tile.changed) / HERO.fadeMs))
        : 1;
      ctx.save();
      ctx.translate(tile.x, tile.y);
      ctx.rotate(tile.angle);
      const draw = (sheet) =>
        ctx.drawImage(sheet, tile.pattern * 128, 0, 128, 128, -0.5, -0.5, 1, 1);
      const next = sheets[tile.color];
      if (fade < 1 || !next.naturalWidth) {
        const old = sheets[tile.previous];
        draw(old.naturalWidth ? old : sheets[0]);
        if (fade < 1) playing = true;
      }
      if (next.naturalWidth) {
        ctx.globalAlpha = fade;
        draw(next);
      }
      ctx.restore();
    }
    drawTagline();
    if (playing) refresh();
  }

  if (tagline) {
    desktop.addEventListener('change', refresh);
    document.fonts.load('48px Sexsmith').then(refresh);
  }
  sheets.forEach((sheet) => sheet.addEventListener('load', refresh));
  new ResizeObserver(resize).observe(canvas);
  resize();
}

initMosaic(document.querySelector('#mosaic'));
