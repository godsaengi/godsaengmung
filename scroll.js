'use strict';
// Scroll changes only decoration; quiz state and controls remain ordinary HTML.
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let userMotionOff = false;
try { userMotionOff = localStorage.getItem('godsaengmung-motion') === 'off'; } catch {}
let motionOff = userMotionOff || motionPreference.matches;
const scene = document.getElementById('scene');
const motionButton = document.getElementById('motionToggle');
let frame = 0;
function paintScene() {
  frame = 0;
  if (motionOff || document.hidden) return;
  const hero = document.getElementById('intro');
  const progress = Math.max(0, Math.min(1, scrollY / (hero.offsetHeight + 150)));
  scene.style.setProperty('--turn', `${progress * 125}deg`);
  scene.style.setProperty('--lean', `${progress * 13}deg`);
  scene.style.setProperty('--lift', `${-progress * 28}px`);
}
function requestScene() { if (!frame && !motionOff) frame = requestAnimationFrame(paintScene); }
function setMotion() {
  const off = userMotionOff || motionPreference.matches;
  motionOff = off;
  document.documentElement.classList.toggle('motion-off', off);
  motionButton.setAttribute('aria-pressed', String(off));
  motionButton.disabled = motionPreference.matches;
  motionButton.textContent = motionPreference.matches ? '모션 꺼짐 · 시스템 설정' : off ? '모션 꺼짐' : '모션 켜짐';
  if (off && frame) { cancelAnimationFrame(frame); frame = 0; }
  requestScene();
}
motionButton.onclick = () => { userMotionOff = !userMotionOff; setMotion(); try { localStorage.setItem('godsaengmung-motion', userMotionOff ? 'off' : 'on'); } catch {} };
motionPreference.addEventListener('change', setMotion);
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
