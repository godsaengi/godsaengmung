(() => {
  const button = document.getElementById('install');
  const dialog = document.getElementById('installDialog');
  const guide = document.getElementById('installGuide');
  const offline = document.getElementById('offlineStatus');
  const standalone = matchMedia('(display-mode: standalone)');
  let promptEvent;
  button.hidden = standalone.matches || navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener('appinstalled', () => {
    button.hidden = true;
    dialog.close();
    promptEvent = null;
  });
  button.onclick = async () => {
    if (promptEvent) {
      const event = promptEvent;
      promptEvent = null;
      try { await event.prompt(); await event.userChoice; return; } catch {}
    }
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    guide.textContent = ios
      ? 'Safari에서 공유 버튼을 누르고 ‘홈 화면에 추가’를 선택하세요. ‘웹 앱으로 열기’가 보이면 켜고 추가하세요.'
      : /Android/.test(navigator.userAgent)
        ? 'Chrome에서 오른쪽 위 ⋮ 메뉴를 열고 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택하세요.'
        : 'Chrome이나 Edge에서 주소창의 설치 아이콘을 선택하세요. 설치 메뉴가 없다면 브라우저에서 그대로 이용할 수 있어요.';
    dialog.showModal();
  };
  dialog.addEventListener('click', e => { if(e.target === dialog) dialog.close(); });
  if (document.querySelector('script[src="/sync.js"]') || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { offline.textContent = '오프라인에서도 문제를 풀 수 있어요. 기록은 이 기기의 브라우저에 저장돼요.'; })
    .catch(() => { offline.textContent = '오프라인 준비에 실패했어요. 인터넷 연결 후 다시 열어 주세요.'; });
})();