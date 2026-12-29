'use strict';
// Scroll changes only decoration; quiz state and controls remain ordinary HTML.
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let userMotionOff = false;
try { userMotionOff = localStorage.getItem('godsaengmung-motion') === 'off'; } catch {}
let motionOff = userMotionOff || motionPreference.matches;
const scene = document.getElementById('scene');
const motionButton = document.getElementById('motionToggle');
const hero = document.getElementById('intro');
// Use independent scales: the intro, each card, and the full document.
const routeBar = document.createElement('div');
routeBar.className = 'scroll-route wrap';
routeBar.setAttribute('aria-hidden', 'true');
document.querySelector('.site-header').append(routeBar);
const finale = document.querySelector('.finale-art');
for (const host of [routeBar, finale]) {
  const model = scene.querySelector('.cube').cloneNode(true);
  model.className = 'trail-model';
  host.append(model);
}
const cards = [...document.querySelectorAll('#quizPanel, .sidebar > section')];
const clampUnit = n => Math.max(0, Math.min(1, n));
function paintRoute() {
  const height = document.documentElement.clientHeight;
  const range = Math.max(1, document.documentElement.scrollHeight - height);
  const y = window.scrollY;
  const fraction = clampUnit(y / range);
  const end = clampUnit(1 - (range - y) / Math.min(530, height * .8));
  // Read layout before writing transforms. Transformed bounds would feed back into the tilt.
  const positions = cards.map(card => card.offsetTop - y);
  // Let tall explanations scroll up until the last action fits below the header.
  const pinTop = Math.min(94, height - cards[0].offsetHeight - 18);
  cards[0].style.setProperty('--pin-top', pinTop + 'px');
  routeBar.style.setProperty('--route', (fraction * 100) + '%');
  routeBar.style.setProperty('--spin', (fraction * 1440) + 'deg');
  finale.style.setProperty('--spin', ((end - 1) * 320) + 'deg');
  finale.style.setProperty('--arrival', end);
  cards.forEach((card, i) => {
    const tilt = clampUnit((positions[i] / height - .66) / .34);
    if (tilt > 0 && tilt < 1) {
      card.style.transform = `perspective(950px) rotateX(${tilt * -28}deg) scale(${1 - .1 * tilt})`;
    } else {
      card.style.removeProperty('transform');
    }
  });
}
let preview = false;
let frame = 0;
function paintScene() {
  frame = 0;
  if (motionOff || document.hidden) return;
  paintRoute();
  const progress = clampUnit(scrollY / (hero.offsetTop + hero.offsetHeight));
  const arc = Math.sin(progress * Math.PI);
  scene.style.setProperty('--turn', `${progress * 360}deg`);
  scene.style.setProperty('--lean', `${Math.sin(progress * 2 * Math.PI) * 22}deg`);
  scene.style.setProperty('--lift', `${-arc * 16}px`);
  scene.style.setProperty('--zoom', 1 + arc * .22);
}
function requestScene() { if (!frame && !motionOff) frame = requestAnimationFrame(paintScene); }
function setMotion() {
  const off = motionPreference.matches ? !preview : userMotionOff;
  motionOff = off;
  document.documentElement.classList.toggle('motion-off', off);
  document.documentElement.classList.toggle('journey-on', !off);
  motionButton.setAttribute('aria-pressed', String(!off));
  motionButton.setAttribute('aria-label', '3D 스크롤');
  motionButton.querySelector('span').textContent = off ? '3D 켜기' : '3D 켜짐';
  motionButton.title = (motionPreference.matches ? '시스템 동작 줄이기 · ' : '') + (off ? '3D 스크롤 켜기' : '3D 스크롤 끄기');
  if (off) for (const card of cards) card.style.removeProperty('transform');
  if (off && frame) { cancelAnimationFrame(frame); frame = 0; }
  requestScene();
}
motionButton.onclick = () => {
  if (motionPreference.matches) preview = !preview;
  else {
    userMotionOff = !userMotionOff;
    try { localStorage.setItem('godsaengmung-motion', userMotionOff ? 'off' : 'on'); } catch {}
  }
  setMotion();
};
motionPreference.addEventListener('change', () => { preview = false; setMotion(); });
addEventListener('scroll', requestScene, { passive: true });
addEventListener('resize', requestScene, { passive: true });
document.addEventListener('visibilitychange', requestScene);
// Explanations, saved attempts and text wrapping can change the scroll range.
if ('ResizeObserver' in window) {
  const sizes = new ResizeObserver(requestScene);
  sizes.observe(document.body);
  sizes.observe(cards[0]);
}
setMotion();
const summary = $('summary');
const historyTab = $('historyTab');
const appNav = $('appNav');
function markTab(records) {
  for(const tab of appNav.children) {
    const active = records ? tab === historyTab : tab.id === (mode === 'challenge' ? 'daily' : mode);
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-pressed', String(active));
  }
}
function showRecords() {
  atRecords = true;
  markTab(true);
  summary.focus({preventScroll:true});
  summary.scrollIntoView({block:'start'});
}
historyTab.onclick = $('streakPill').onclick = showRecords;
$('quickShare').onclick = shareChallenge;
for(const id of ['daily','free','wrong']){
  $(id).onclick = () => {
    const resume = mode === id && (id === 'wrong' || today === fmt.format(Date.now())) && $('finish').classList.contains('hidden');
    if (!resume && id === 'wrong' && !questions.some((_,i)=>state.answers[i]?.wrong)) {
      toast('복습할 오답이 없어요.');
      return;
    }
    if (!resume) begin(id, false, false);
    atRecords = false;
    markTab(false);
    window.scrollTo({top:0,behavior:'instant'});
    $(selection === null ? 'question' : 'next').focus({preventScroll:true});
    if (selection !== null) $('result').scrollIntoView({block:'nearest'});
  };
}
const mobile = matchMedia('(max-width:850px)');
let atRecords = false;
function followScroll(){
  const y = summary.getBoundingClientRect().top;
  const now = mobile.matches ? y < innerHeight * .42 : scrollY > 0 && y <= 110 && y > -12;
  if(atRecords !== now) { atRecords = now; markTab(now); }
}
addEventListener('scroll', followScroll, {passive:true});
addEventListener('resize', followScroll);
document.getElementById('question').tabIndex = -1;
const originalStats = stats;
stats = function () {
  originalStats();
  const days = new Set(state.days);
  const complete = days.has(fmt.format(new Date()));
  $('dateLabel').textContent = new Intl.DateTimeFormat('ko-KR', {
    month:'long', day:'numeric', weekday:'long', timeZone:'Asia/Seoul'
  }).format(Date.now());
  $('greeting').textContent = {daily:'오늘의 한 문제',free:queue.length+'문제 챌린지',wrong:'오답 복습',challenge:'친구의 도전장'}[mode];
  hero.classList.toggle('complete',complete);
  $('todayStatus').textContent = complete ? '오늘 학습 완료' : '하루 1분, CS 퀴즈';
  $('streakTop').textContent = $('streak').textContent;
  const count = questions.filter((_,i)=>state.answers[i]?.wrong).length;
  $('wrongCount').hidden = !count;
  $('wrongCount').textContent = count;
  document.querySelector('.challenge-meter').hidden = queue.length === 1;
  $('counter').hidden = queue.length > 1;
  markTab(atRecords);
  document.getElementById('dailyTask').textContent = complete ? '✓ 오늘의 미션 완료! 문제를 한 개 이상 풀었어요.' : '오늘의 미션 · 정답과 관계없이 한 문제 풀기';
  const week = document.getElementById('weekDays');
  week.replaceChildren();
  for (let ago = 6; ago >= 0; ago--) {
    const date = new Date(Date.now() - ago * 86400000);
    const key = fmt.format(date);
    const done = days.has(key);
    const cell = document.createElement('div');
    cell.className = 'day' + (done ? ' done' : '') + (ago === 0 ? ' today' : '');
    cell.setAttribute('aria-label', `${key}, ${done ? '학습 완료' : '학습 기록 없음'}`);
    const label = document.createElement('span');
    label.textContent = ago === 0 ? '오늘' : new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(date);
    const dot = document.createElement('span');
    dot.className = 'day-dot';
    dot.textContent = done ? '✓' : new Intl.DateTimeFormat('en', { timeZone: 'Asia/Seoul', day: 'numeric' }).format(date);
    cell.append(dot, label); week.append(cell);
  }
  document.getElementById('sessionLabel').textContent = `${sessionDone} / ${queue.length} 완료`;
  document.getElementById('sessionBar').style.width = `${Math.min(100, sessionDone / queue.length * 100)}%`;
};
stats();
// A shared question opens directly at the quiz, with no introduction to skip.
if (mode === 'challenge') {
  $('quizPanel').scrollIntoView({ behavior: 'instant' });
  document.getElementById('question').focus({ preventScroll: true });
}
