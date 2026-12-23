// fps — кадров в секунду. loop — по кругу, pingpong — вперёд и назад.
const tileSettings = {
  // Сценарий
  clock: { frames: 13, fps: 5, mode: 'loop' },
  materials: { frames: 10, fps: 5, mode: 'loop' },
  pay: { frames: 10, fps: 5, mode: 'loop' },
  'throw-wheel': { frames: 8, fps: 5, mode: 'pingpong' },
  lock: { frames: 15, fps: 5, mode: 'pingpong' },

  // Сообщество
  ai: { frames: 8, fps: 5, mode: 'pingpong' },
  glasses: { frames: 10, fps: 7, mode: 'pingpong' },
  messages: { frames: 12, fps: 5, mode: 'loop' },

  // Изделия в логбуке и отзывах. Число кадров определяется само.
  goat: { fps: 5, mode: 'pingpong' },
  cup: { fps: 5, mode: 'pingpong' },
  jug: { fps: 5, mode: 'pingpong' },
  mugs: { fps: 5, mode: 'pingpong' },
  cat: { fps: 5, mode: 'pingpong' },
  charm: { fps: 5, mode: 'pingpong' },
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function initTile(image) {
  // data-frames задаёт папку кадров, если картинка-заглушка лежит отдельно.
  const folder = new URL(image.dataset.frames || '.', image.dataset.frames ? document.baseURI : image.src);
  const name = folder.pathname.split('/').at(-2);
  const settings = tileSettings[name];
  if (!settings || settings.fps <= 0) return;

  const { fps, mode } = settings;
  let { frames } = settings;
  let period;
  let sequence;
  let visible = false;
  let animationId;
  const interval = 1000 / fps;
  let step = 0;
  let lastTime;

  function loadFrame(index) {
    const frame = new Image();
    frame.src = new URL(String(index + 1).padStart(4, '0') + '.webp', folder).href;
    return frame.decode().then(() => frame);
  }

  async function loadFrames() {
    let images = [];
    if (frames) {
      images = await Promise.all(Array.from({ length: frames }, (_, i) => loadFrame(i)));
    } else {
      // Загружаем по порядку, пока не закончатся файлы.
      try {
        for (let i = 0; i < 200; i++) images.push(await loadFrame(i));
      } catch {}
      frames = images.length;
      if (frames < 2) throw new Error('Нет кадров');
    }
    // В режиме pingpong крайние кадры не повторяются дважды.
    period = mode === 'pingpong' ? 2 * frames - 2 : frames;
    return images;
  }

  function draw(time) {
    lastTime ??= time;
    const elapsed = time - lastTime;
    if (elapsed >= interval) {
      // При задержке отрисовки сохраняем порядок кадров без пропусков.
      lastTime = time - (elapsed % interval);
      step = (step + 1) % period;
      const index = step < frames ? step : period - step;
      image.src = sequence[index].src;
    }
    animationId = requestAnimationFrame(draw);
  }

  let loading;
  async function updatePlayback() {
    cancelAnimationFrame(animationId);
    if (!visible || reducedMotion.matches || document.hidden) return;

    // Загружаем набор один раз, когда плитка попадает на экран.
    if (!sequence) {
      if (loading) return;
      loading = true;
      try {
        sequence = await loadFrames();
      } catch {
        console.warn('Не удалось загрузить кадры плитки', name);
        return;
      } finally {
        loading = false;
      }
      if (!visible || reducedMotion.matches || document.hidden) return;
    }

    lastTime = undefined;
    animationId = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  });
  observer.observe(image);
  reducedMotion.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
}

document.querySelectorAll('.ticket img, img[data-frames]').forEach(initTile);
