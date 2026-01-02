// app.js — improved: start/stop toggle for the clock
const display = document.querySelector('.my-para');
const btn = document.getElementById('toggle-btn');
const status = document.getElementById('status');
let timerId = null;
const INTERVAL_MS = 200; // update every 200ms

function updateTime() {
  const now = moment().format('DD/MM/YYYY HH:mm:ss:SSS A');
  if (display) {
    display.textContent = now;
    // brief pulse animation to show an update
    display.classList.add('pulse');
    window.setTimeout(() => display.classList.remove('pulse'), 150);
  }
  // check alarms on each update
  checkAlarms();

  // heartbeat diagnostic: visible and console
  const hb = document.getElementById('heartbeat');
  if (hb) hb.textContent = 'tick ' + new Date().toLocaleTimeString();
  try { console.debug('tick', Date.now()); } catch(e) {}
}

function startTimer() {
  if (timerId) return;
  updateTime();
  timerId = setInterval(updateTime, INTERVAL_MS);
  if (btn) { btn.textContent = 'Stop'; btn.setAttribute('aria-pressed','false'); }
  if (status) status.textContent = 'Running';
}

function stopTimer() {
  if (!timerId) return;
  clearInterval(timerId);
  timerId = null;
  if (btn) { btn.textContent = 'Resume'; btn.setAttribute('aria-pressed','true'); }
  if (status) status.textContent = 'Stopped';
}

if (btn) {
  // Clock runs by default; allow stopping/resuming via this button
  btn.disabled = false;
  btn.textContent = 'Stop';
  btn.setAttribute('aria-pressed', 'false');
  btn.title = 'Stop or resume the clock';
  btn.addEventListener('click', () => {
    if (timerId) {
      stopTimer();
      if (btn) { btn.textContent = 'Resume'; btn.setAttribute('aria-pressed','true'); }
    } else {
      startTimer();
      if (btn) { btn.textContent = 'Stop'; btn.setAttribute('aria-pressed','false'); }
    }
  });
}

// start automatically
startTimer();

// -----------------------
// Alarm system
// -----------------------
const wrapper = document.querySelector('.wrapper');
const alarmInput = document.getElementById('alarm-input');
const setAlarmBtn = document.getElementById('set-alarm');
const alarmsList = document.getElementById('alarms-list');
const stopAlarmBtn = document.getElementById('stop-alarm');

let alarms = [];
let activeAlarm = null;
let alarmTone = null;

function renderAlarms() {
  if (!alarmsList) return;
  alarmsList.innerHTML = alarms.map(a => `
    <li class="alarm-item" data-id="${a.id}">
      <span class="alarm-time">${a.label}</span>
      <button class="btn btn-sm cancel-alarm" data-id="${a.id}">Cancel</button>
    </li>`).join('');

  alarmsList.querySelectorAll('.cancel-alarm').forEach(b => {
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-id');
      alarms = alarms.filter(x => String(x.id) !== String(id));
      renderAlarms();
    });
  });
}

function checkAlarms() {
  const nowMs = Date.now();
  alarms.forEach(al => {
    if (!al.triggered && al.time <= nowMs) triggerAlarm(al);
  });
}

function triggerAlarm(al) {
  al.triggered = true;
  activeAlarm = al;
  startAlarmTone();
  if (wrapper) wrapper.classList.add('alarm-active');
  if (status) status.textContent = 'Alarm!';
  if (stopAlarmBtn) { stopAlarmBtn.disabled = false; stopAlarmBtn.setAttribute('aria-disabled','false'); stopAlarmBtn.focus(); }
  renderAlarms();
  setTimeout(() => alert('Alarm: ' + al.label), 150);
}

function startAlarmTone() {
  if (alarmTone) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.value = 0;
    o.start();
    g.gain.linearRampToValueAtTime(0.6, ctx.currentTime + 0.02);
    alarmTone = {ctx,o,g};
  } catch (e) {
    console.warn('AudioContext not available', e);
    alert('Alarm! ' + (activeAlarm && activeAlarm.label));
  }
}

function stopAlarmTone() {
  if (!alarmTone) return;
  const {ctx,o,g} = alarmTone;
  try {
    g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
    o.stop(ctx.currentTime + 0.06);
    setTimeout(()=>{ try { ctx.close(); } catch(e) {} }, 100);
  } catch(e) {}
  alarmTone = null;
  if (wrapper) wrapper.classList.remove('alarm-active');
  activeAlarm = null;
  if (stopAlarmBtn) { stopAlarmBtn.disabled = true; stopAlarmBtn.setAttribute('aria-disabled','true'); }
  if (status) status.textContent = timerId ? 'Running' : 'Stopped';
}

if (setAlarmBtn) {
  setAlarmBtn.addEventListener('click', () => {
    const val = alarmInput.value;
    if (!val) { alert('Please pick a date and time for the alarm.'); return; }
    const ts = Date.parse(val);
    if (isNaN(ts) || ts <= Date.now()) { alert('Please choose a future time.'); return; }
    const id = Date.now() + Math.floor(Math.random()*1000);
    const alarm = {id, time: ts, label: new Date(ts).toLocaleString(), triggered:false};
    alarms.push(alarm);
    renderAlarms();
    alarmInput.value = '';
  });
}

if (stopAlarmBtn) stopAlarmBtn.addEventListener('click', () => stopAlarmTone());

// -----------------------
// Theme toggle + persistence
// -----------------------
const themeBtn = document.getElementById('theme-btn');
const themeLabel = document.getElementById('theme-label');
const THEMES = ['dark','light','high-contrast'];

function applyTheme(t){
  document.body.classList.remove('theme-light','theme-high-contrast');
  if (t === 'light') document.body.classList.add('theme-light');
  else if (t === 'high-contrast') document.body.classList.add('theme-high-contrast');
  if (themeLabel) themeLabel.textContent = t.charAt(0).toUpperCase() + t.slice(1);
  if (themeBtn) themeBtn.setAttribute('aria-pressed', t !== 'dark');
  try{ localStorage.setItem('theme', t); } catch(e) {}
}

function cycleTheme(){
  const current = localStorage.getItem('theme') || 'dark';
  const idx = THEMES.indexOf(current);
  const next = THEMES[(idx + 1) % THEMES.length];
  applyTheme(next);
}

if (themeBtn) themeBtn.addEventListener('click', cycleTheme);

document.addEventListener('keydown', (e) => {
  if (e.key === 't' || e.key === 'T') {
    cycleTheme();
  }
});

// init theme
(function(){
  const stored = (() => { try { return localStorage.getItem('theme'); } catch(e){ return null; }})();
  if (stored) applyTheme(stored);
  else {
    const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    applyTheme(prefersLight ? 'light' : 'dark');
  }
})();