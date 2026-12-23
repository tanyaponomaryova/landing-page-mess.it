// Расстояния — в ширинах плитки, время — в миллисекундах.
const HERO = {
  radius: 10,
  distance: 10,
  rotation: 12,
  pushMs: 250,
  holdMs: 800,
  returnMs: 3000,
  fadeMs: 350,
  colors: ['pink', 'purple', 'green', 'yellow', 'coral'],
};

// Схема Mess.it. Каждая буква A–X соответствует рисунку 01–24.
const logoLayout = [
  '.........................................MJLC........',
  '.........................................UFNW........',
  '.........................................GDAS........',
  '.........................................BPVT........',
  '........ORQ....................IEHK.........XM...KS..',
  '........PAE...................ROUFNJ.......HVI.QLGD..',
  '.......CBXT..................WEC.IJQG.....ANKP.SWTOVL',
  '......MBURD.............XFHE.UF..HPJO...LTIMSRAWBNV..',
  '......CXDQG..KE........VJGAS.BX.IWMUP.....KOHNRCDF...',
  '.....QLTEXC.LTSG..ORM..DN.IJ.A..UPWBK.....FVHQ.MT....',
  'NKUOGHEFLQI.CPSR.DJXABVW.EWH.AP...........NTJS.LVFBRK',
  'XMDIGCOQUUIETSFN.QGPH.JK.....OAWMBVC......DLRX.MVWN..',
  '.SGEORD.CAQTHPKB.F..X..IUJLM..QUPIHEL.....FBRG.TJD...',
  '.XOVAKC.WNSMHAUPKD.J......TRS....GIQWL....NFEX.BV....',
  '.COEMS...HUN.FVGDWQ..JLTI.OAK.PBR..CX..E..XLTF.......',
  '..PNB....SA..VIQDU...HMOJ.GCKRWET.UDS.LA..XHFO.......',
  '...G.........KMN.BQRCVIPJWEB.GCUJWSR..IM.FANDK.......',
  '.............QHP......VLOTX..EMCNAT...H..LIDRVSW.....',
  '.............KPOBJQ..........FXGUE......TLUA.........',
  '.............WIPR.............CQO......N.............',
  '.............MHGK....................................',
];

function initMosaic(canvas) {
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const columns = logoLayout[0].length + 4;
  const rows = logoLayout.length + 4;
  const tiles = [];
  const sheets = HERO.colors.map((color) => {
    const sheet = new Image();
    sheet.src = 'img/tiles/hero/' + color + '.webp';
    return sheet;
  });

  logoLayout.forEach((row, y) => {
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
        release: -Infinity,
        dx: 0,
        dy: 0,
        angle: 0,
        right: [],
        below: [],
      });
    });
  });

  // Проверяем только пары, которые могут сблизиться при полном смещении.
  const neighbors = [];
  const reach = 2 * HERO.distance + 2;
  for (const [i, a] of tiles.entries()) {
    for (const b of tiles.slice(i + 1)) {
      if (Math.abs(b.homeX - a.homeX) > reach || b.homeY - a.homeY > reach)
        continue;
      neighbors.push({
        a,
        b,
        sx: Math.sign(b.homeX - a.homeX),
        sy: Math.sign(b.homeY - a.homeY),
      });
    }
  }

  const byColumn = [...tiles].sort((a, b) => a.homeX - b.homeX);
  let pending = false;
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

  // Движение рассчитывается от исходной сетки, чтобы плитка не дрожала
  // и не меняла цвет снова под неподвижным курсором.
  function pointAt(x, y) {
    const now = performance.now();
    for (const tile of tiles) {
      const dx = tile.homeX - x;
      const dy = tile.homeY - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= HERO.radius) {
        if (tile.inside) {
          tile.inside = false;
          tile.release = now + HERO.holdMs;
        }
        continue;
      }

      if (!tile.inside) {
        tile.inside = true;
        tile.previous = tile.color;
        tile.color = (tile.color + 1) % sheets.length;
        tile.changed = now;
      }

      const strength = 1 - distance / HERO.radius;
      const direction = Math.atan2(dy, dx);
      tile.from = { x: tile.dx, y: tile.dy, angle: tile.angle };
      tile.to = {
        x: Math.cos(direction) * HERO.distance * strength,
        y: Math.sin(direction) * HERO.distance * strength,
        angle:
          (((tile.pattern % 2 ? 1 : -1) * HERO.rotation * Math.PI) / 180) *
          strength,
      };
      tile.start = now;
    }
    refresh();
  }

  function move(event) {
    const box = canvas.getBoundingClientRect();
    pointAt(
      ((event.clientX - box.left) * columns) / box.width,
      ((event.clientY - box.top) * rows) / box.height
    );
  }

  const leave = () => pointAt(-Infinity, -Infinity);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', leave);
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') leave();
  });
  window.addEventListener('blur', leave);

  function animate(tile, now) {
    if (!tile.to) return false;
    const push = Math.min(1, Math.max(0, now - tile.start) / HERO.pushMs);
    const back = tile.inside
      ? 0
      : Math.min(1, Math.max(0, now - tile.release) / HERO.returnMs);
    const ease = 1 - (1 - push) ** 3;
    const amount = motion.matches ? 0 : 1 - back * back * (3 - 2 * back);
    const { from, to } = tile;
    tile.dx = (from.x + (to.x - from.x) * ease) * amount;
    tile.dy = (from.y + (to.y - from.y) * ease) * amount;
    tile.angle = (from.angle + (to.angle - from.angle) * ease) * amount;
    if (back === 1) tile.to = null;
    return push < 1 || (!tile.inside && back < 1);
  }

  // Раздвигаем соседей по кратчайшей оси с учётом поворота квадрата.
  function separate() {
    for (let pass = 0; pass < 12; pass++) {
      let moved = false;
      for (const { a, b, sx, sy } of neighbors) {
        const gap = a.half + b.half;
        const overlapX = gap - (b.x - a.x) * sx;
        const overlapY = gap - (b.y - a.y) * sy;
        if (overlapX <= 0 || overlapY <= 0) continue;
        if (!sy || (sx && overlapX < overlapY)) {
          a.x -= (sx * overlapX) / 2;
          b.x += (sx * overlapX) / 2;
        } else {
          a.y -= overlapY / 2;
          b.y += overlapY / 2;
        }
        moved = true;
      }
      if (!moved) return;
    }

    // В плотных рядах остаточное смещение передаём дальше по цепочке.
    // Для каждой пары достаточно свободного места по одной из осей.
    for (const tile of tiles) {
      tile.right.length = 0;
      tile.below.length = 0;
    }
    for (const { a, b, sx, sy } of neighbors) {
      if (!sy || (sx && (b.x - a.x) * sx > b.y - a.y)) {
        if (sx > 0) a.right.push(b);
        else b.right.push(a);
      } else {
        a.below.push(b);
      }
    }
    for (const a of byColumn) {
      for (const b of a.right) b.x = Math.max(b.x, a.x + a.half + b.half);
    }
    for (const a of tiles) {
      for (const b of a.below) b.y = Math.max(b.y, a.y + a.half + b.half);
    }
  }

  function render(now) {
    pending = false;
    if (!sheets[0].naturalWidth) return;
    let playing = false;
    for (const tile of tiles) {
      if (animate(tile, now)) playing = true;
      tile.x = tile.homeX + tile.dx;
      tile.y = tile.homeY + tile.dy;
      tile.half = 0.5 * (Math.cos(tile.angle) + Math.abs(Math.sin(tile.angle)));
    }
    separate();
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
    if (playing) refresh();
  }

  sheets.forEach((sheet) => sheet.addEventListener('load', refresh));
  new ResizeObserver(resize).observe(canvas);
  resize();
}

initMosaic(document.querySelector('#mosaic'));
