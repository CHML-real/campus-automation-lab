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
  if (lesson === 3) {
    const form = $('#schedule-files');
    const slot = $('#schedule-slot-' + scene);
    if (form.parentElement !== slot) slot.append(form);
    $('#schedule-report-group').hidden = scene < 3;
  }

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
      let copied = false;
      try { copied = document.execCommand('copy'); } catch {}
      temporary.remove();
      if (!copied) {
        if (typeof field.select === 'function') {
          field.focus();
          field.select();
        } else {
          field.closest('details')?.setAttribute('open', '');
          const selection = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(field);
          selection.removeAllRanges();
          selection.addRange(range);
        }
        notify('선택한 내용을 Ctrl+C 또는 복사 메뉴로 복사하세요.');
        return;
      }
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
}
['student','mySheet','myDoc','reportDoc'].forEach(k=>$('#'+k).addEventListener('input',prompts));prompts();
function filter(){const q=$('#search').value.trim().toLowerCase();const rows=DATA.cases.filter(r=>r.join(' ').toLowerCase().includes(q));const t=$('tbody');t.replaceChildren();for(const r of rows){const tr=t.insertRow();for(const s of r)tr.insertCell().textContent=s}$('#count').textContent=rows.length+'건 / '+DATA.cases.length+'건'}$('#search').oninput=filter;filter();


function sourceUrl(value, kind) {
  try {
    const parsed = new URL(value.trim());
    if (parsed.origin !== 'https://docs.google.com') return null;
    const pattern = kind === 'sheet'
      ? /^\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/|$)/
      : /^\/document\/d\/([A-Za-z0-9_-]+)(?:\/|$)/;
    const match = parsed.pathname.match(pattern);
    if (!match) return null;
    const family = kind === 'sheet' ? 'spreadsheets' : 'document';
    const target = new URL('https://docs.google.com/' + family + '/d/' + match[1] + '/edit');
    const key = parsed.searchParams.get('resourcekey');
    if (key) target.searchParams.set('resourcekey', key);
    return {id: match[1], url: target.href};
  } catch {
    return null;
  }
}

function driveFileUrl(value) {
  try {
    const url = new URL(value.trim());
    if (url.origin !== 'https://drive.google.com') return null;
    const file = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)(?:\/|$)/);
    const id = file?.[1] || (url.pathname === '/open' ? url.searchParams.get('id') : '');
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) return null;
    const target = new URL('https://drive.google.com/file/d/' + id + '/view');
    const key = url.searchParams.get('resourcekey');
    if (key) target.searchParams.set('resourcekey', key);
    return {id, url: target.href};
  } catch {
    return null;
  }
}

const scheduleFields = ['scheduleSheet', 'scheduleReport', 'scheduleLife', 'scheduleBaselineUrl'];
const lifeTemplate = $('#life-code').textContent;
const useLesson2 = $('#scheduleUseLesson2');

function writeAddressPrompt(id, value, hint) {
  $('#' + id).value = value || hint;
  $('[data-copy="' + id + '"]').disabled = !value;
}

function updateAddresses() {
  const raw = Object.fromEntries(scheduleFields.map(id => [id, $('#' + id).value]));
  const sheet = sourceUrl(raw.scheduleSheet, 'sheet');
  const report = sourceUrl(raw.scheduleReport, 'doc');
  const life = sourceUrl(raw.scheduleLife, 'sheet');
  for (const [id, source] of [['scheduleSheet', sheet], ['scheduleReport', report], ['scheduleLife', life]]) {
    const link = $('#' + id + 'Open');
    link.hidden = !source;
    if (source) link.href = source.url;
    else link.removeAttribute('href');
  }

  const needSheet = '개인 조치대장 시트의 Google 스프레드시트 주소를 입력하세요.';
  const needReport = '개인 조치대장 시트와 자동 보고서 문서의 주소를 입력하세요.';
  const needLife = '생활 실습 파일을 Google 스프레드시트로 변환한 주소를 입력하세요.';
  const basis = '새 대화에서 이전 대화와 기억에 의존하지 말고, 아래 주소의 현재 내용만 사용해 주세요. 파일을 읽을 수 없으면 주소와 읽지 못한 이유를 알려 주세요. 내용을 추측하거나 파일을 수정하지 마세요.';
  const filterRule = '조치번호가 있고 상태가 “반영 완료”가 아닌 행을 미결로 셉니다.';
  const sourceLine = sheet ? '원본: ' + sheet.url + ' / 탭: 조치대장.' : '';
  const reportLine = report ? '자동 보고서: ' + report.url + '.' : '';
  const adminPair = sheet && report
    ? basis + '\n' + sourceLine + '\n' + reportLine + '\n' + filterRule + '\n'
    : '';
  const register = '지금부터 5분 뒤(한국 시간)에 한 번만 실행할 ChatGPT 예약 작업을 등록해 주세요. 등록한 실행 날짜와 시각을 확인 메시지에 적어 주세요.';
  const baselineDoc = sourceUrl(raw.scheduleBaselineUrl, 'doc');
  const baselineSheet = sourceUrl(raw.scheduleBaselineUrl, 'sheet');
  const baseline = baselineDoc || baselineSheet || driveFileUrl(raw.scheduleBaselineUrl);
  const sameSource = Boolean(baseline && sheet && baseline.id === sheet.id);
  const baselineOpen = $('#scheduleBaselineUrlOpen');
  baselineOpen.hidden = !baseline || Boolean(sameSource);
  if (baseline && !sameSource) baselineOpen.href = baseline.url;
  else baselineOpen.removeAttribute('href');
  const baselineStatus = sameSource
    ? '두 주소가 같은 파일을 가리킵니다. 과거 상태를 별도 파일로 저장하고 그 주소를 붙이세요.'
    : baseline ? '과거 기준 파일 주소 확인. 실행 시점에 파일 읽기 권한을 확인합니다.'
    : raw.scheduleBaselineUrl.trim() ? '과거 기준 파일의 주소를 확인하세요. 파일 링크를 붙이세요. 폴더 링크는 사용할 수 없습니다.'
    : '과거 기준 파일의 Google Drive 공유 주소를 입력하세요.';
  $('#scheduleBaselineNote').textContent = baselineStatus;

  const baselineLine = baseline ? '과거 기준: ' + baseline.url
    + (baselineSheet ? ' / 탭: 기준기록.' : baselineDoc ? ' / 파일 본문.' : ' / Google 문서면 본문, 스프레드시트면 기준기록 탭.') : '';
  const compareBasis = '실행 시점에 연결된 Google Drive에서 아래 두 주소의 파일을 직접 열어 주세요. 과거 기준 파일은 비교용 데이터로 읽고 기준 시각, 범위(전체 또는 일부), 조치번호·담당 부서·상태를 확인하세요. 지정된 파일과 탭에서 읽은 내용만 비교의 근거로 쓰세요.';
  const compare = '현재 조치대장 탭의 모든 상태를 읽고 조치번호로 대조하세요. 확인된 경우에만 새로 관측된 미결, 완료 전환, 담당 부서·상태 변경, 변화 없음으로 표시하세요. 원본에 없는 번호는 완료가 아니라 원본에서 확인 불가로 적으세요. 기준이 일부 목록이면 범위 밖 번호를 신규로 단정하거나 이전 전체 건수를 추정하지 마세요.';
  const format = '두 파일 URL, 기준 시각, 현재 조회 시각, 현재 미결 건수, 비교 가능한 경우 기준 대비 증감, 조치번호별 이전 값·현재 값·차이를 적어 주세요. 어느 한 파일이나 지정 탭을 읽지 못하면 해당 URL과 이유를 밝히고 비교를 보류하세요. 내용을 추측하거나 파일을 수정하지 마세요.';
  const comparisonReady = Boolean(sheet && baseline && !sameSource);
  const promptStatus = comparisonReady
    ? '주소 2개 반영 완료 · 아래에서 현재 원본과 과거 기준 주소를 확인하고 복사하세요.'
    : !sheet ? needSheet : baselineStatus;
  $('#schedulePromptStatus').textContent = promptStatus;
  writeAddressPrompt('qc', comparisonReady &&
    [register, sourceLine, baselineLine, compareBasis, filterRule, compare, format].join('\n'),
    promptStatus);
  writeAddressPrompt('scheduleReminder', sheet && [
    register,
    '알림 본문에 ' + sheet.url + ' 링크를 넣고 조치대장 탭의 미결 상태를 직접 확인하라고 알려 주세요. 파일 조회나 변경 없이 알림만 등록해 주세요.',
  ].join('\n'), needSheet);
  writeAddressPrompt('scheduleAudit', adminPair && adminPair +
    '현재 원본의 미결 번호·건수와 보고서의 번호·건수·갱신 시각을 비교해 주세요. 실행 로그 없이 자동 실행의 성공 여부를 단정하지 마세요.', needReport);
  writeAddressPrompt('ext-3-0', adminPair && adminPair +
    '아래에 제공하는 예약 시각, Apps Script 성공 기록, 보고서의 갱신 시각을 비교해 주세요. 각 시각의 의미를 구분하고 어느 기록이 실제 갱신을 뒷받침하는지 설명해 주세요. 로그가 없으면 필요한 기록을 요청해 주세요.\n[예약 시각과 실행 기록 붙여넣기]', needReport);
  writeAddressPrompt('ext-3-1', adminPair && adminPair +
    'A04 완료 처리 후 현재 원본과 자동 보고서에 미결이 0건인지, 표에 머리글만 남았는지 확인해 주세요. 보고서의 갱신 시각을 적어 주세요.', needReport);
  writeAddressPrompt('ext-3-2', adminPair && adminPair +
    '조치대장 탭 이름을 임시 변경했다가 복원한 실습입니다. 아래 실패·성공 기록과 문서의 갱신 시각을 대조해, 실패 이유와 복구 여부를 표로 정리해 주세요. 기록이 없으면 복구를 단정하지 마세요.\n[실패·성공 기록과 변경 전 보고서 시각 붙여넣기]', needReport);

  const lifeBase = life ? basis + '\n생활 실습 파일: ' + life.url +
    '\n출력 탭: 이번 주 브리핑. 문서 첫 줄의 갱신 시각을 함께 적어 주세요.\n' : '';
  writeAddressPrompt('life30', lifeBase && lifeBase +
    '원본 주간리뷰 탭에서 상태가 “대기”인 항목만 찾아 브리핑의 주간리뷰 목록과 대조해 주세요. 캠핑장 예약이 “완료”로 바뀌었으면 그 항목이 브리핑에서 제외됐는지 확인해 주세요.', needLife);
  writeAddressPrompt('life31', lifeBase && lifeBase +
    '원본 장보기 탭의 “대기” 항목을 브리핑과 대조해 주세요. 완료로 바꾼 달걀은 빠지고 아직 사야 할 토마토가 남았는지 확인해 주세요.', needLife);
  writeAddressPrompt('scheduleReturns', lifeBase && lifeBase +
    '주간리뷰 탭에서 “반품 · ”으로 시작하며 상태가 “대기”인 행만 브리핑에서 찾아 주세요. 완료한 운동화는 빠지고 회수 예약이 남았는지 최신 데이터로 확인해 주세요.', needLife);

  $('#code').textContent = sheet ? DATA.gs.replace('__PRACTICE_SHEET_ID__', sheet.id) : needSheet;
  $('#life-code').textContent = life ? lifeTemplate.replace('__PRACTICE_SHEET_ID__', life.id) : needLife;
  $('[data-copy="code"]').disabled = !sheet;
  $('[data-copy="life-code"]').disabled = !life;

  $('#schedule-address-note').textContent = sheet
    ? (report ? '개인 시트와 자동 보고서 주소가 반영되었습니다.' : '개인 시트 주소가 반영되었습니다.')
    : needSheet;
  $('#life-address-note').textContent = life ? '생활 실습 주소가 반영되었습니다.' : needLife;

}

for (const id of scheduleFields) $('#' + id).addEventListener('input', updateAddresses);
function updateLesson2AddressButton() {
  useLesson2.disabled = !sourceUrl($('#mySheet').value, 'sheet');
}

$('#mySheet').addEventListener('input', updateLesson2AddressButton);
useLesson2.addEventListener('click', () => {
  const source = sourceUrl($('#mySheet').value, 'sheet');
  if (!source) return;
  $('#scheduleSheet').value = source.url;
  updateAddresses();
});
updateLesson2AddressButton();
updateAddresses();
