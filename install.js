'use strict';
(() => {
  const button = $('install'), dialog = $('installDialog'), status = $('offlineStatus');
  const native = $('nativeInstall'), save = $('saveQuiz'), retry = $('repair');
  const installed = matchMedia('(display-mode: standalone)');
  const server = !!document.querySelector('script[src="/sync.js"]');
  let promptEvent, generation = 0;
  function renderOptions() {
    if (server) { button.hidden = true; return; }
    const standalone = installed.matches || navigator.standalone === true;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    native.hidden = standalone || !promptEvent;
    const label = native.hidden ? '오프라인 저장' : '앱 설치';
    button.querySelector('span').textContent = button.title = label;
    button.setAttribute('aria-label', label);
    $('installTitle').textContent = native.hidden ? '오프라인으로 풀기' : '갓생멍 앱 설치';
    $('installGuide').textContent = standalone
      ? '앱으로 열었어요. 아래에서 문제 저장 상태를 확인하세요.'
      : promptEvent ? '홈 화면에서 갓생멍을 바로 열 수 있어요.'
      : ios ? '홈 화면에 추가하려면 Safari에서 이 주소를 열고 공유 메뉴의 ‘홈 화면에 추가’를 선택하세요.'
      : '지금은 이 창에서 앱 설치를 시작할 수 없어요. 아래에서 퀴즈 파일을 저장하거나 주소를 복사해 다른 브라우저에서 열어 보세요.';
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    renderOptions();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    renderOptions();
    dialog.close();
    toast('앱을 설치했어요.');
  });
  native.onclick = async () => {
    const event = promptEvent;
    if (!event) return;
    promptEvent = null;
    native.hidden = true;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === 'accepted') dialog.close();
    } catch { toast('설치 창을 열 수 없어요. 퀴즈 파일을 저장해 주세요.'); }
    renderOptions();
  };
  $('copyApp').onclick = async () => {
    const url = new URL('./', location.href).href;
    try { await copyText(url); $('copyApp').textContent = '주소를 복사했어요'; }
    catch { window.prompt('아래 주소를 복사해 주세요.', url); }
  };
  function askWorker(worker, repair) {
    return new Promise((resolve,reject) => {
      const channel = new MessageChannel();
      const timer = setTimeout(() => {channel.port1.close();reject();}, 8000);
      channel.port1.onmessage = event => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(event.data === true && worker === navigator.serviceWorker.controller);
      };
      worker.postMessage({type:'quiz-cache',repair}, [channel.port2]);
    });
  }
  async function check(repair = false) {
    const tick = ++generation;
    status.dataset.ready = 'false';
    retry.hidden = true;
    if (server || !navigator.serviceWorker || !isSecureContext) {
      status.textContent = server ? '서버 버전은 인터넷 연결이 필요해요.' : '이 창에서는 오프라인용 문제를 보관할 수 없어요.';
      return;
    }
    status.textContent = repair ? '오프라인용 문제를 저장하고 있어요…' : '저장된 문제와 화면을 확인하고 있어요…';
    try {
      const worker = navigator.serviceWorker.controller;
      if (repair || !worker) await navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'});
      if (!navigator.serviceWorker.controller) {
        await Promise.race([navigator.serviceWorker.ready, new Promise((_,reject) => setTimeout(reject,12000))]);
      }
      const active = navigator.serviceWorker.controller;
      if (!active || !await askWorker(active,repair)) throw Error();
      if (tick !== generation) return;
      status.dataset.ready = 'true';
      status.textContent = '문제와 화면을 이 브라우저에 저장했어요. 인터넷이 끊겨도 같은 주소를 다시 열어 풀 수 있어요.';
    } catch {
      if (tick !== generation) return;
      status.textContent = '오프라인 저장을 확인하지 못했어요. 인터넷에 연결한 뒤 다시 저장해 주세요.';
      retry.hidden = false;
    }
  }
  retry.onclick = () => check(true);
  button.onclick = () => {
    renderOptions();
    dialog.showModal();
    check();
  };
  if (navigator.serviceWorker && !server) {
    navigator.serviceWorker.addEventListener('controllerchange', () => check());
    window.addEventListener('offline', () => check());
    window.addEventListener('online', () => check(true));
  }
  renderOptions();
  check(true);

  // Build from the public template, never the current DOM, user input or history.
  if (server) return;
  async function resource(path) {
    const response = await fetch(new URL(path,location.href));
    if (!response.ok) throw Error(path);
    return response;
  }
  const asData = blob => new Promise((resolve,reject) => {
    const file = new FileReader();
    file.onload = () => resolve(file.result);
    file.onerror = reject;
    file.readAsDataURL(blob);
  });
  save.onclick = async () => {
    save.disabled = true;
    save.textContent = '파일 준비 중…';
    try {
      const [source,css,scroll,puppy,account,icon,field] = await Promise.all([
        ...['./','scroll.css?v=4','scroll.js?v=app2','puppy.js?v=1','account.js?v=4'].map(async p => (await resource(p)).text()),
        ...['mung-192.png','meadow.svg'].map(async p => asData(await (await resource(p)).blob()))
      ]);
      if (!source.includes('const serverProgress=null;') || source.includes('/sync.js') || !source.includes('account.js?v=4')) throw Error();
      const html = source
        .replace(/<link rel="manifest"[^>]*>/,'')
        .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>'+css.replace('meadow.svg',field)+'</style>')
        .replaceAll('./mung-192.png',icon)
        .replace(/<script defer src="[^"]+"><\/script>/g,'')
        .replace('<button id="install"', '<button hidden id="install"')
        .replace('<script src="scroll.js?v=app2"></script>', () => '<script>'+scroll+'</script>')
        .replace('</body>', () => '<script>'+puppy+'\n</script><script>'+account+'\n</script></body>');
      const link = document.createElement('a');
      link.download = 'godsaengmung-offline.html';
      link.href = URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href),60000);
      save.textContent = '퀴즈 파일 다시 저장';
    } catch {
      save.textContent = '퀴즈 파일 저장 재시도';
      $('fileHelp').textContent = '파일을 만들지 못했어요. 인터넷에 연결하고 다시 시도해 주세요.';
    } finally { save.disabled = false; }
  };
})();
