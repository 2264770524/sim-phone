
/* iOS 兼容补丁：音频手势解锁 + 键盘可视区域适配 */
(function () {
  var ios = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios) return;
  window.__isIOS = true;
  document.documentElement.classList.add('ios');
  function unlock() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!window.__iosAudioCtx) window.__iosAudioCtx = new AC();
        if (window.__iosAudioCtx.state === 'suspended') window.__iosAudioCtx.resume();
      }
    } catch (e) {}
    window.removeEventListener('touchstart', unlock, true);
    window.removeEventListener('click', unlock, true);
  }
  window.addEventListener('touchstart', unlock, true);
  window.addEventListener('click', unlock, true);
  function setVH() {
    try {
      var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
      document.documentElement.style.setProperty('--app-height', Math.round(h) + 'px');
    } catch (e) {}
  }
  setVH();
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', setVH);
    window.visualViewport.addEventListener('scroll', setVH);
  }
  window.addEventListener('resize', setVH);
  window.addEventListener('orientationchange', function () { setTimeout(setVH, 300); });
})();
