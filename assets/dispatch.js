const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const lessons = all('.course-scene');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const progressKey = 'campus.student.voice.v1';
const position = {lesson: 1, scene: 1};
const done = [false, false, false];
let audio;

function notify(message) {
  const status = $('.state');
  status.textContent = message;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { status.textContent = ''; }, 2300);
}

function play(kind) {
  if (!audio || audio.state !== 'running' || $('#sound').getAttribute('aria-pressed') !== 'true') return;

  const patterns = {
    scene: [[330, 0, .09], [495, .055, .13]],
    copy: [[620, 0, .07]],
    complete: [[392, 0, .16], [494, .055, .16], [587, .11, .19]],
  };
  for (const [pitch, delay, duration] of patterns[kind]) {
    const voice = audio.createOscillator();
    const level = audio.createGain();
    const start = audio.currentTime + delay;
    voice.type = 'sine';
    voice.frequency.value = pitch;
    level.gain.setValueAtTime(.001, start);
    level.gain.exponentialRampToValueAtTime(.11, start + .018);
    level.gain.exponentialRampToValueAtTime(.001, start + duration);
    voice.connect(level);
    level.connect(audio.destination);
    voice.start(start);
    voice.stop(start + duration);
    voice.onended = () => { voice.disconnect(); level.disconnect(); };
  }
}

$('#sound').addEventListener('click', async event => {
  const control = event.currentTarget;
  const enabled = control.getAttribute('aria-pressed') !== 'true';
  try {
    if (enabled) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      audio ||= new Audio();
      await audio.resume();
    } else {
      await audio.suspend();
    }
    control.setAttribute('aria-pressed', String(enabled));
    control.lastElementChild.textContent = enabled ? '소리 끄기' : '소리 켜기';
    if (enabled) play('scene');
  } catch {
    notify('이 브라우저에서 효과음을 켤 수 없습니다.');
  }
});

function setCurrent(link, current) {
  if (current) link.setAttribute('aria-current', 'location');
  else link.removeAttribute('aria-current');
}

function route(event) {
  const hash = location.hash.slice(1);
  const match = hash.match(/^(lesson|step|bonus)([1-3])(?:-([1-3]))?$/);
  const view = hash === 'files' ? 'files' : match || hash === 'lab' ? 'lesson' : 'home';
  if (match) {
    position.lesson = Number(match[2]);
    position.scene = match[1] === 'bonus' ? 4 : Number(match[3] || 1);
  }
  document.body.dataset.view = view;
  $('#bonus-link').href = '#bonus' + position.lesson;
  const active = lessons[position.lesson - 1];

  lessons.forEach(lesson => { lesson.hidden = lesson !== active; });
  all('[data-chapter]').forEach(link => setCurrent(link, Number(link.dataset.chapter) === position.lesson));
  active.querySelectorAll('[data-scene]').forEach(link => setCurrent(link, Number(link.dataset.scene) === position.scene));
  for (const panel of active.querySelectorAll('[data-panel]')) {
    const selected = Number(panel.dataset.panel) === position.scene;
    panel.hidden = !selected;
    panel.classList.toggle('is-entering', selected && Boolean(event) && !motion.matches);
  }

  const {lesson, scene} = position;
  const previous = active.querySelector('[data-prev]');
  const next = active.querySelector('[data-next]');
  previous.href = scene === 1 ? '#top' : '#step' + lesson + '-' + (scene - 1);
  previous.textContent = scene === 1 ? '← 강의 목차' : '← 이전 단계';
  next.href = scene < 3 ? '#step' + lesson + '-' + (scene + 1)
    : scene === 3 ? '#bonus' + lesson
    : lesson < 3 ? '#lesson' + (lesson + 1) : '#files';
  next.textContent = scene < 3 ? '다음 단계 →' : scene === 3 ? '보조실습 →' : lesson < 3 ? '다음 교시 →' : '자료실 →';

  requestAnimationFrame(() => {
    if (view === 'home') window.scrollTo(0, 0);
    else $(view === 'lesson' ? '#lab' : '#files').scrollIntoView({block:'start'});
    if (event) {
      const heading = $(view === 'home' ? '.cover h1' : view === 'files' ? '#files h2' : '.course-scene:not([hidden]) .scene-body:not([hidden]) h2');
      heading.setAttribute('tabindex', '-1');
      heading.focus({preventScroll: true});
    }
  });
  if (event && view === 'lesson') play('scene');
}

window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', () => route());

try {
  const stored = JSON.parse(localStorage.getItem(progressKey) || '[]');
  done.forEach((_, index) => { done[index] = stored[index] === true; });
} catch {}

function updateProgress() {
  $('#progress').textContent = done.filter(Boolean).length + ' / 3 교시 확인';
  all('[data-check]').forEach((button, index) => {
    button.setAttribute('aria-pressed', String(done[index]));
    button.textContent = done[index] ? '검산 완료 · 취소' : '결과를 확인했습니다';
    $('[data-badge="' + (index + 1) + '"]').textContent = done[index] ? '✓ 완료' : '';
  });
}

all('[data-check]').forEach((button, index) => {
  button.addEventListener('click', () => {
    done[index] = !done[index];
    try { localStorage.setItem(progressKey, JSON.stringify(done)); } catch {}
    updateProgress();
    if (done[index]) play('complete');
  });
});
updateProgress();

all('[data-copy]').forEach(button => {
  button.addEventListener('click', async () => {
    const field = document.getElementById(button.dataset.copy);
    const value = field.value || field.textContent;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const temporary = document.createElement('textarea');
      temporary.value = value;
      button.after(temporary);
      temporary.select();
      if (!document.execCommand('copy')) {
        notify('선택한 내용을 직접 복사하세요.');
        return;
      }
      temporary.remove();
      button.focus();
    }
    notify('복사했습니다.');
    play('copy');
  });
});
const cfg=window.COURSE_LINKS||{};
function valid(u,pattern){try{const a=new URL(u);return a.origin==='https://docs.google.com'&&pattern.test(a.pathname)}catch{return false}}
const ready=valid(cfg.form,/^\/forms\//)&&valid(cfg.sheet,/^\/spreadsheets\//);
if(ready){for(const [id,key] of [['formlink','form'],['sheetlink','sheet']]){const a=$('#'+id);a.href=cfg[key];a.hidden=false}}
$('#linknote').textContent=ready?'아래 공용 폼과 응답 시트를 사용하세요.':'강사가 새 공용 폼 주소를 설정하면 접수 링크가 열립니다. 자료실의 학생 설문과 예제 응답는 지금 열 수 있습니다.';
const studentCode = $('#student');
const studentCodeKey = 'campus.student.practice-code.v1';
const normalizeCode = value => value.trim().replace(/^\[|\]$/g, '').toUpperCase();
const isPracticeCode = value => /^[A-Z0-9-]{1,24}$/.test(value);

function initialPracticeCode() {
  try {
    const saved = localStorage.getItem(studentCodeKey) || '';
    if (isPracticeCode(saved)) return saved;
  } catch {}
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return 'T-' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

studentCode.value = initialPracticeCode();

function prompts(){
 const no=normalizeCode(studentCode.value),url=ready?cfg.sheet+' 의 학생 설문 · 응답대장 탭':'[공용 시트]',sh=$('#mySheet').value.trim()||'[내 시트]',doc=$('#myDoc').value.trim()||'[내 양식]';
 const validCode = isPracticeCode(no);
 const tag = validCode ? '[' + no + ']' : '';
 $('#form-code').textContent = tag;
 $('[data-copy="form-code"]').disabled = !validCode;
 $('[data-copy="q1"]').disabled = !validCode;
 $('#q1').value = validCode
   ? 'Google Drive에서 ' + url + '의 12번 응답에 ' + tag + '가 있는 최신 행을 찾아 1번 프로그램과 10~12번 학생 의견을 인용하세요. 담당자가 확인할 사실을 별도로 적으세요. 해당 코드가 없으면 0건이라고 알려 주세요.'
   : '설문 12번에 적은 실습 코드를 위 입력칸에 넣으세요.';
 if (validCode) {
   try { localStorage.setItem(studentCodeKey, no); } catch {}
 }
 $('#qa').value='Google Drive로 '+url+'에서 마지막 답변에 [D01]~[D60]가 있는 가상 응답만 사용하세요. 7번의 정규수업 시간 충돌 응답을 찾고 11·12번을 함께 읽어 학생 원문과 담당자 개선안을 구분하세요. 표본 수를 명시하세요.';
 $('#q2').value = 'Google Drive로 ' + sh + '의 학생응답과 조치대장을 읽고 ' + doc
   + ' 양식의 사본에 다음 학기 운영 개선 검토보고를 작성해 주세요. 학생 응답, 선별 조치, 진행 대상을 구분해 집계하고 미결 조치별 근거 코드·담당 부서·상태를 표로 적어 주세요. 학생 원문과 담당자 판단을 구분해 주세요. 문서 작성이 지원되면 만든 문서의 URL을 알려 주고, 지원되지 않으면 양식에 붙여 넣을 초안을 보여 주세요.';
 const report = $('#reportDoc').value.trim() || '[2단계에서 작성한 검토보고 문서]';
 $('#qb').value = 'Google Drive에서 ' + sh + '의 최신 조치대장을 읽고 ' + report
   + '의 집계와 미결 조치 표를 갱신해 주세요. 학생 응답, 선별 조치, 진행 대상을 구분하고 반영 완료인 행을 미결 표에서 제외해 주세요. 직접 편집이 지원되지 않으면 교체할 집계 문장과 표를 보여 주세요.';
 $('#qc').value='5분 뒤 학생 의견 미결 조치를 확인하라고 한 번 알려 주세요.';
}
['student','mySheet','myDoc','reportDoc'].forEach(k=>$('#'+k).addEventListener('input',prompts));prompts();$('#code').textContent=DATA.gs;
function filter(){const q=$('#search').value.trim().toLowerCase();const rows=DATA.cases.filter(r=>r.join(' ').toLowerCase().includes(q));const t=$('tbody');t.replaceChildren();for(const r of rows){const tr=t.insertRow();for(const s of r)tr.insertCell().textContent=s}$('#count').textContent=rows.length+'건 / '+DATA.cases.length+'건'}$('#search').oninput=filter;filter();

