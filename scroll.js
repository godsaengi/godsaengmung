'use strict';
// Scroll changes only decoration; quiz state and controls remain ordinary HTML.
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let userMotionOff = false;
try { userMotionOff = localStorage.getItem('godsaengmung-motion') === 'off'; } catch {}
let motionOff = userMotionOff || motionPreference.matches;
const scene = document.getElementById('scene');
const motionButton = document.getElementById('motionToggle');
const hero = document.getElementById('intro');
const track = document.createElement('div');
track.className = 'journey';
hero.before(track);
track.append(hero);
const caption = document.createElement('div');
caption.className = 'stage-label';
caption.setAttribute('aria-hidden', 'true');
hero.append(caption);
const stages = ['01  /  오늘의 한 문제', '02  /  10문제 챌린지', '03  /  오답 복습', '04  /  학습 기록'];
let stage = -1;
let preview = false;
let frame = 0;
function paintScene() {
  frame = 0;
  if (motionOff || document.hidden) return;
  const start = Math.min(track.offsetTop, parseFloat(getComputedStyle(hero).top));
  const distance = track.offsetHeight - hero.offsetHeight || hero.offsetHeight;
  const progress = Math.max(0, Math.min(1, (start - track.getBoundingClientRect().top) / distance));
  const arc = Math.sin(progress * Math.PI);
  scene.style.setProperty('--turn', `${progress * 360}deg`);
  scene.style.setProperty('--lean', `${Math.sin(progress * 2 * Math.PI) * 22}deg`);
  scene.style.setProperty('--lift', `${-arc * 16}px`);
  scene.style.setProperty('--zoom', 1 + arc * .22);
  hero.style.setProperty('--travel', `${progress * 100}%`);
  const next = Math.min(3, Math.floor(progress * 4));
  if (stage !== next) {
    stage = next;
    caption.textContent = stages[stage] + '   ↓';
  }
}
function requestScene() { if (!frame && !motionOff) frame = requestAnimationFrame(paintScene); }
function setMotion() {
  const off = motionPreference.matches ? !preview : userMotionOff;
  motionOff = off;
  document.documentElement.classList.toggle('motion-off', off);
  document.documentElement.classList.toggle('journey-on', !off);
  motionButton.setAttribute('aria-pressed', String(!off));
  motionButton.setAttribute('aria-label', '3D 스크롤');
  motionButton.textContent = off ? '3D 켜기' : '3D 끄기';
  motionButton.title = motionPreference.matches ? '시스템 동작 줄이기 적용 중 · 이 페이지에서만 전환' : '스크롤에 따라 큐브 회전';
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
setMotion();
function openStudy(kind) {
  begin(kind,false,false);
  document.getElementById('study').scrollIntoView({ behavior: motionOff ? 'instant' : 'smooth', block: 'start' });
  document.getElementById('question').focus({ preventScroll: true });
}
for (const button of document.querySelectorAll('[data-study]')) button.onclick = () => openStudy(button.dataset.study);
document.getElementById('question').tabIndex = -1;
const originalStats = stats;
stats = function () {
  originalStats();
  const days = new Set(state.days);
  const complete = days.has(fmt.format(new Date()));
  document.getElementById('todayStatus').textContent = complete ? '오늘 학습 완료' : '오늘의 목표 · 한 문제 풀기';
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
  document.getElementById('study').scrollIntoView({ behavior: 'instant' });
  document.getElementById('question').focus({ preventScroll: true });
}
