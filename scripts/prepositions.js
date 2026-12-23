document.addEventListener('DOMContentLoaded', () => {
  const shortWords = /(^|\s)(в|во|к|ко|с|со|у|о|об|от|до|из|за|на|по|под|при|про|для|без|над|и|а|но|или|не|же|бы|то)\s+/gi;

  // Меняем только текст, чтобы сохранить canvas, анимации и обработчики.
  document.querySelectorAll('p, h1, h2, h3, li').forEach((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      node.data = node.data.replace(shortWords, '$1$2\u00A0');
    }
  });
});
