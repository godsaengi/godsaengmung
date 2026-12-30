'use strict';
(() => {
  const dialog = $('accountDialog'), form = $('accountForm');
  const name = $('profileName'), pass = $('profilePass'), confirmPass = $('profileConfirm');
  const error = $('accountError'), submit = $('accountSubmit');
  const guestStore = store;
  let session = null, guestState, registering = false, busy = false;
  let saving = Promise.resolve();
  const encode = text => new TextEncoder().encode(text);
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const pack = bytes => btoa(Array.from(new Uint8Array(bytes), x => String.fromCharCode(x)).join(''));
  const unpack = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

  async function derive(password, salt) {
    const base = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      {name:'PBKDF2', salt:unpack(salt), iterations:600000, hash:'SHA-256'},
      base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  }
  async function persist(owner, snapshot) {
    const iv = random(12);
    const bytes = await crypto.subtle.encrypt(
      {name:'AES-GCM', iv, additionalData:encode(owner.id)}, owner.key, encode(snapshot));
    const value = JSON.stringify({salt:owner.salt, iv:pack(iv), data:pack(bytes)});
    if (localStorage.getItem(owner.id) !== owner.last) throw Error('changed');
    localStorage.setItem(owner.id, value);
    owner.last = value;
  }
  function historyRows() {
    document.dispatchEvent(new CustomEvent('profile-history', {detail:session.rows}));
    if (!session.rows.length) $('dbState').textContent = '이 계정으로 푼 문제가 여기에 표시돼요.';
  }
  store = function(attempt) {
    if (!session) return guestStore(attempt);
    const owner = session;
    owner.rows = attempt ? [attempt, ...owner.rows].slice(0,5) : [];
    historyRows();
    const snapshot = JSON.stringify({progress:state, rows:owner.rows});
    saving = saving.then(() => persist(owner, snapshot)).then(() => {
      owner.failed = false;
      if (!attempt) toast('이 계정의 기록을 초기화했어요.');
    }).catch(() => {
      owner.failed = true;
      $('dbState').textContent = '계정에 저장하지 못했어요. 다른 탭의 변경이나 저장 공간을 확인해 주세요.';
      toast('기록이 저장되지 않았어요. 새로고침하면 이번 풀이가 사라져요.');
    });
  };

  function showForm(create) {
    registering = create;
    form.reset();
    error.textContent = '';
    form.hidden = !!session;
    $('logout').hidden = !session;
    $('accountTitle').textContent = session ? session.name + '님' : create ? '회원가입' : '로그인';
    $('accountInfo').textContent = session
      ? '이 브라우저에 내 기록을 따로 저장해요. 로그아웃하면 게스트 기록으로 돌아가요.'
      : create ? '이 브라우저에서만 쓸 수 있어요. 비밀번호를 잊거나 사이트 데이터를 지우면 기록을 복구할 수 없어요.'
      : '이 브라우저에 저장한 내 기록을 열어요. 새로고침하면 다시 로그인해야 해요.';
    $('confirmLabel').hidden = confirmPass.disabled = !create;
    confirmPass.required = create;
    pass.autocomplete = create ? 'new-password' : 'current-password';
    submit.textContent = create ? '가입하고 시작하기' : '로그인';
    $('switchAuth').textContent = create ? '이미 계정이 있어요' : '처음이라면 회원가입';
  }
  function setBusy(value) {
    busy = value;
    for (const el of [...form.elements, $('accountClose'), $('logout')]) el.disabled = value;
    confirmPass.disabled = busy || !registering;
  }
  function switchProfile(next, progress) {
    if (next) guestState = state;
    session = next;
    profileActive = !!session;
    state = next ? progress : guestState;
    $('account').textContent = next ? '내 계정' : '로그인';
    $('account').title = next ? next.name + ' · 내 계정' : '로그인';
    $('filter').value = 'all';
    $('filter').onchange();
    $('finishScore').textContent = $('finishDescription').textContent = '';
    if (next) historyRows();
    else document.dispatchEvent(new Event('guest-history'));
    dialog.close();
    if (challengeParam !== null && /^\d+$/.test(challengeParam) && questions[challengeIndex]) {
      openPractice(challengeIndex);
    } else begin('daily', false, false);
    toast(next ? next.name + '님, 반가워요!' : '게스트로 돌아왔어요.');
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    const username = name.value.trim().normalize('NFC');
    error.textContent = '';
    if (!/^[가-힣a-zA-Z0-9_]{2,20}$/.test(username)) {
      error.textContent = '아이디는 한글, 영문, 숫자, _로 2~20자까지 입력해 주세요.';
      return;
    }
    if (registering && pass.value !== confirmPass.value) {
      error.textContent = '비밀번호가 서로 달라요.';
      return;
    }
    setBusy(true);
    try {
      if (!window.crypto?.subtle) {
        error.textContent = '이 환경에서는 계정을 열 수 없어요. 게스트로 이용해 주세요.';
        return;
      }
      const id = 'godsaengmung-profile-v1:' + username.toLowerCase();
      const last = localStorage.getItem(id);
      if (registering && last !== null) {
        error.textContent = '이 브라우저에서 이미 사용 중인 아이디예요.';
        return;
      }
      const record = last ? JSON.parse(last) : {salt:pack(random(16))};
      const key = await derive(pass.value, record.salt);
      const owner = {id, name:username, key, salt:record.salt, last, rows:[]};
      let progress = {answers:{}, days:[]};
      if (registering) {
        await persist(owner, JSON.stringify({progress, rows:[]}));
      } else {
        try {
          const bytes = await crypto.subtle.decrypt(
            {name:'AES-GCM', iv:unpack(record.iv), additionalData:encode(id)}, key, unpack(record.data));
          const saved = JSON.parse(new TextDecoder().decode(bytes));
          progress = saved.progress;
          owner.rows = saved.rows;
        } catch {
          error.textContent = '아이디 또는 비밀번호를 확인해 주세요.';
          return;
        }
      }
      switchProfile(owner, progress);
    } catch {
      error.textContent = '계정 저장소를 열 수 없어요. 브라우저의 저장 권한과 여유 공간을 확인해 주세요.';
    } finally { setBusy(false); }
  };
  $('account').hidden = false;
  $('account').onclick = () => {
    showForm(false);
    dialog.showModal();
    if (!session) name.focus();
  };
  $('switchAuth').onclick = () => {showForm(!registering); name.focus();};
  $('guest').onclick = $('accountClose').onclick = () => dialog.close();
  dialog.oncancel = e => {if (busy) e.preventDefault();};
  dialog.onclose = () => form.reset();
  $('logout').onclick = async () => {
    setBusy(true);
    await saving;
    if (!session.failed || confirm('저장되지 않은 풀이가 사라져요. 로그아웃할까요?')) switchProfile(null);
    setBusy(false);
  };
})();
