const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const screens = $$('.demo-screen');
const steps = $$('.step-item');
const sampleBtn = $('#sampleBtn');
const transcriptBox = $('#transcriptBox');
const transcriptLog = $('#transcriptLog');
const transcriptSource = $('#transcriptSource');
const summaryText = $('#summaryText');
const insightGrid = $('#insightGrid');
const analysisActions = $('#analysisActions');
const analysisStatus = $('#analysisStatus');
const analysisError = $('#analysisError');
const progressBar = $('.progress-line i');
const toast = $('#toast');

let lastResult = null;

const sampleResult = {
  summary: '최근 외출이 줄었고, 가족에게 먼저 연락하기를 망설이는 표현이 나타났습니다.',
  transcript: [
    { speaker: 'AI', text: '오늘은 컨디션이 좀 어떠세요?' },
    { speaker: '부모님', text: '몸은 괜찮아. 근데 요즘 집에만 있으니까 심심하긴 하지.' },
    { speaker: 'AI', text: '밖에 나가고 싶으실 때는 어디가 제일 생각나세요?' },
    { speaker: '부모님', text: '아파트 뒤 산책로. 예전엔 친구랑 자주 걸었는데 요즘은 서로 시간이 잘 안 맞네.' },
    { speaker: 'AI', text: '가족들과는 연락 자주 하세요?' },
    { speaker: '부모님', text: '애들이 바쁠까봐 내가 먼저 연락하기도 좀 그렇고.' }
  ],
  emotion: { label: '키워드', detail: '따분함, 산책로, 친구, 연락을 두려워함' },
  topics: { label: '산책 · 가족 소식', detail: '건강 점검보다 일상 경험과 가족 소식에 자연스럽게 반응했습니다.' },
  barrier: { label: '“바쁠까봐” 연락을 망설임', detail: '자녀에게 부담을 주고 싶지 않다는 생각이 먼저 연락하지 않는 이유로 보입니다.' },
  guide: {
    headline: '“요즘 건강은 괜찮아?”보다 “그 산책로 요즘도 걷기 좋아?”',
    rationale: '부모님이 직접 꺼낸 일상 소재에서 시작하면 관리받는 느낌을 줄이고 자연스럽게 대화를 이어갈 수 있습니다.',
    openers: [
      '엄마, 전에 말한 아파트 뒤 산책로 있잖아. 요즘 걷기 괜찮아?',
      '요즘 산책할 때 뭐가 제일 좋았어?',
      '이번 주말 시간 되면 같이 조금 걸을까?'
    ],
    avoid: [
      { text: '요즘 왜 집에만 있어?', reason: '통제받거나 평가받는 느낌을 줄 수 있습니다.' },
      { text: '밥은 먹었어? 약은?', reason: '대화가 점검표처럼 느껴질 수 있습니다.' },
      { text: '외로우면 먼저 연락하지 그랬어.', reason: '연락을 망설인 감정을 탓하는 표현이 될 수 있습니다.' }
    ],
    coach_note: '오늘의 목표는 상태 확인보다 다음 대화가 이어질 작은 이유를 만드는 것입니다.'
  }
};

function setScreen(step) {
  screens.forEach(screen => screen.classList.toggle('active', screen.dataset.screen === String(step)));
  steps.forEach(item => {
    const active = item.dataset.step === String(step);
    item.classList.toggle('active', active);
    item.setAttribute('aria-current', active ? 'step' : 'false');
  });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300);
}

function resetAnalysisUI() {
  transcriptBox.classList.add('hidden');
  insightGrid.classList.add('hidden');
  analysisActions.classList.add('hidden');
  analysisError.classList.add('hidden');
  analysisError.textContent = '';
  analysisStatus.textContent = '분석 중';
  analysisStatus.className = 'status-chip processing';
  progressBar.style.width = '8%';
  ['progressTranscript','progressEmotion','progressTopic','progressGuide'].forEach(id => $(`#${id}`).classList.remove('done'));
}

function markProgress(id, width) {
  $(`#${id}`).classList.add('done');
  progressBar.style.width = `${width}%`;
}

function renderResult(result, sourceLabel) {
  lastResult = result;
  transcriptSource.textContent = sourceLabel;
  summaryText.textContent = result.summary || '요약 결과가 없습니다.';
  transcriptLog.innerHTML = '';

  const transcript = Array.isArray(result.transcript) && result.transcript.length
    ? result.transcript
    : [{ speaker: '화자', text: '전사 결과가 없습니다.' }];

  transcript.slice(0, 18).forEach(item => {
    const row = document.createElement('div');
    const parentLike = /부모|어머니|아버지|엄마|아빠/.test(item.speaker || '');
    row.className = `bubble ${parentLike ? 'parent' : 'ai'}`;
    const speaker = document.createElement('span');
    speaker.textContent = item.speaker || '화자';
    const text = document.createElement('p');
    text.textContent = item.text || '';
    row.append(speaker, text);
    transcriptLog.appendChild(row);
  });

  $('#emotionLabel').textContent = result.emotion?.label || '근거 부족';
  $('#emotionDetail').textContent = result.emotion?.detail || '';
  $('#topicsLabel').textContent = result.topics?.label || '근거 부족';
  $('#topicsDetail').textContent = result.topics?.detail || '';
  $('#barrierLabel').textContent = result.barrier?.label || '근거 부족';
  $('#barrierDetail').textContent = result.barrier?.detail || '';
  $('#guideHeadline').textContent = result.guide?.headline || '대화 주제를 찾지 못했습니다.';
  $('#guideRationale').textContent = result.guide?.rationale || '';

  $$('[data-opener]').forEach((el, index) => {
    el.textContent = result.guide?.openers?.[index] || '대화 맥락을 더 확인해보세요.';
  });

  $$('[data-avoid-row]').forEach((row, index) => {
    const item = result.guide?.avoid?.[index] || { text: '단정적인 표현', reason: '충분한 맥락을 확인한 뒤 대화해보세요.' };
    row.querySelector('.avoid-text').textContent = item.text;
    row.querySelector('small').textContent = item.reason;
  });

  $('#coachNote').textContent = result.guide?.coach_note || '다음 대화가 이어질 작은 이유를 만들어보세요.';
}

async function runAnalysis() {
  resetAnalysisUI();
  setScreen(2);
  sampleBtn.disabled = true;
  sampleBtn.textContent = '샘플 통화 불러오는 중…';

  try {
    await new Promise(resolve => setTimeout(resolve, 700));
    markProgress('progressTranscript', 30);

    transcriptBox.classList.remove('hidden');
    renderResult(sampleResult, '발표용 샘플 통화');
    markProgress('progressEmotion', 55);
    await new Promise(resolve => setTimeout(resolve, 350));
    markProgress('progressTopic', 78);
    await new Promise(resolve => setTimeout(resolve, 300));
    markProgress('progressGuide', 100);
    insightGrid.classList.remove('hidden');
    analysisActions.classList.remove('hidden');
    analysisStatus.textContent = '분석 완료';
    analysisStatus.className = 'status-chip positive';
  } catch (error) {
    console.error(error);
    analysisStatus.textContent = '분석 실패';
    analysisStatus.className = 'status-chip error';
    analysisError.textContent = error.message || '분석 중 오류가 발생했습니다.';
    analysisError.classList.remove('hidden');
  } finally {
    sampleBtn.disabled = false;
    sampleBtn.textContent = '▶ 샘플 통화로 체험하기';
  }
}

sampleBtn.addEventListener('click', runAnalysis);
$('#showGuideBtn').addEventListener('click', () => setScreen(3));
$('#backToStart').addEventListener('click', () => setScreen(1));
$('#backToAnalysis').addEventListener('click', () => setScreen(2));

steps.forEach(item => item.addEventListener('click', () => {
  const step = Number(item.dataset.step);
  if (step === 1) setScreen(1);
  if (step === 2 && !analysisActions.classList.contains('hidden')) setScreen(2);
  if (step === 3 && !analysisActions.classList.contains('hidden')) setScreen(3);
}));

$$('[data-scroll]').forEach(button => button.addEventListener('click', () => {
  $(button.dataset.scroll)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}));

$('#copyGuideBtn').addEventListener('click', async () => {
  const result = lastResult || sampleResult;
  const openers = result.guide?.openers || [];
  const avoid = result.guide?.avoid || [];
  const text = `오늘의 부모님 대화 가이드\n\n먼저 꺼낼 주제\n${result.guide?.headline || ''}\n\n추천 문장\n${openers.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n\n피하면 좋은 표현\n${avoid.map((x,i)=>`${i+1}. ${x.text} — ${x.reason}`).join('\n')}\n\nAI 코치\n${result.guide?.coach_note || ''}`;
  try {
    await navigator.clipboard.writeText(text);
    showToast('가이드가 복사되었습니다.');
  } catch {
    showToast('브라우저에서 복사를 허용하지 않았습니다.');
  }
});
