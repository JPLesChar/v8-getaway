(() => {
  const stage = document.getElementById('game-stage');
  const btn = document.getElementById('btn-fullscreen');
  if (!stage || !btn) return;

  function isFinalHeatActive() {
    return typeof finalHeat !== 'undefined' && Boolean(finalHeat && finalHeat.active);
  }

  function syncStageMode() {
    const isFs = document.fullscreenElement === stage;
    const rotateFinalHeat = isFs && isFinalHeatActive();
    stage.classList.toggle('final-heat-rot90', rotateFinalHeat);
    btn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await stage.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }
  }

  btn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncStageMode);

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    }
  });

  setInterval(syncStageMode, 250);
})();