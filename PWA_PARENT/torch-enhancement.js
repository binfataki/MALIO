(() => {
  if (!window.App || typeof App.startQrScanner !== 'function') return;
  const original = App.startQrScanner.bind(App);
  App.startQrScanner = async function () {
    const result = await original();
    const video = document.getElementById('qr-video'), stream = this.qrStream;
    const track = stream?.getVideoTracks?.()[0];
    if (!video || !track?.getCapabilities?.().torch || document.getElementById('parentTorch')) return result;
    const button = document.createElement('button'); button.id='parentTorch'; button.type='button'; button.className='secondary'; button.textContent='Allumer le flash';
    let on=false; button.onclick=async()=>{on=!on;try{await track.applyConstraints({advanced:[{torch:on}]});button.textContent=on?'Éteindre le flash':'Allumer le flash'}catch(_){button.textContent='Flash indisponible'}};
    video.insertAdjacentElement('afterend',button); return result;
  };
})();
