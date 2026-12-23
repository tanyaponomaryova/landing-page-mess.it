// При быстрой загрузке не показываем заставку даже на один кадр.
const splash = document.querySelector('.splash');
const SHOW_DELAY_MS = 350;
const FADE_MS = 450;

const showTimer = setTimeout(() => splash.showModal(), SHOW_DELAY_MS);

async function dismissSplash() {
  clearTimeout(showTimer);
  clearTimeout(fallbackTimer);

  if (splash.open && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await splash.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_MS,
      easing: 'ease-out',
      fill: 'forwards',
    }).finished;
  }

  splash.close();
  splash.remove();
}

// Не блокируем страницу, если какой-то ресурс завис.
const fallbackTimer = setTimeout(dismissSplash, 15000);

window.addEventListener('load', async () => {
  // При открытии по якорю на экране могут быть отложенные изображения.
  const visibleImages = [...document.images].filter((image) => {
    const rect = image.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  });
  await Promise.allSettled([document.fonts.ready, ...visibleImages.map(image => image.decode())]);
  if (splash.isConnected) dismissSplash();
}, { once: true });
