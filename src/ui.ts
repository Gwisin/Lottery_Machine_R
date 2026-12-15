import { DEFAULT_PARTICIPANTS } from './data/participants';
import { localeChangeEvent, translate } from './localization';
import type { Roulette } from './roulette';
import { parseName } from './utils/utils';

const NAMES_KEY = 'lm.names.v2';
const LEGACY_NAMES_KEY = 'lm.names.v1';
const MODE_KEY = 'lm.winnerMode.v1';
const RANGE_KEY = 'lm.winnerRange.v1';

/** 예전 판에서 기본으로 깔리던 예시 이름. 저장소에 남아 있으면 새 기본 목록으로 바꾼다 */
const LEGACY_SAMPLE = ['김민지', '이준호', '박서연', '최우진', '정하늘', '한지민', '오세훈', '윤서아'];
/** 이름표(칩)를 이만큼만 보여주고 나머지는 개수로 접는다 */
const CHIP_LIMIT = 12;

type WinnerMode = 'first' | 'last' | 'multi';

const CONFETTI_COLORS = ['#ffc24b', '#ffe1a1', '#ff6b5a', '#3ddc97', '#8ab4ff', '#ffffff'];

function qs<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`element not found: ${selector}`);
  return el;
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 저장을 못 하는 브라우저(사생활 보호 모드 등)면 이번 방문에만 적용한다
  }
}

/** 줄바꿈·쉼표·세미콜론·탭으로 구분한 이름 목록 */
function parseEntries(text: string): string[] {
  return text
    .split(/[,\n\r\t;、]+/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);
}

/** 같은 이름은 구슬 개수를 합쳐 한 줄로 보여준다 */
function groupEntries(entries: string[]): { name: string; count: number }[] {
  const grouped = new Map<string, number>();
  for (const entry of entries) {
    const parsed = parseName(entry);
    if (!parsed) continue;
    grouped.set(parsed.name, (grouped.get(parsed.name) ?? 0) + parsed.count);
  }
  return [...grouped.entries()].map(([name, count]) => ({ name, count }));
}

export function mountApp(roulette: Roulette) {
  const app = qs<HTMLElement>('#app');
  const setupEl = qs<HTMLElement>('#setup');
  const namesEl = qs<HTMLTextAreaElement>('#in_names');
  const countEl = qs<HTMLElement>('#nameCount');
  const chipListEl = qs<HTMLElement>('#chipList');
  const ctaNoteEl = qs<HTMLElement>('#ctaNote');
  const startBtn = qs<HTMLButtonElement>('#btnStart');
  const exampleBtn = qs<HTMLButtonElement>('#btnExample');
  const clearBtn = qs<HTMLButtonElement>('#btnClear');
  const mapSelect = qs<HTMLSelectElement>('#sltMap');
  const modeButtons: Record<WinnerMode, HTMLButtonElement> = {
    first: qs<HTMLButtonElement>('#btnFirst'),
    last: qs<HTMLButtonElement>('#btnLast'),
    multi: qs<HTMLButtonElement>('#btnMulti'),
  };
  const qualityButtons: Record<string, HTMLButtonElement> = {
    default: qs<HTMLButtonElement>('#btnQualityDefault'),
    high: qs<HTMLButtonElement>('#btnQualityHigh'),
    ultra: qs<HTMLButtonElement>('#btnQualityUltra'),
  };
  const rangeRow = qs<HTMLElement>('#rangeRow');
  const rangeStartEl = qs<HTMLInputElement>('#in_rangeStart');
  const rangeEndEl = qs<HTMLInputElement>('#in_rangeEnd');
  const hudEl = qs<HTMLElement>('#hud');
  const hudCountEl = qs<HTMLElement>('#hudCount');
  const abortBtn = qs<HTMLButtonElement>('#btnAbort');
  const speedHintEl = qs<HTMLElement>('#speedHint');
  const countdownEl = qs<HTMLElement>('#countdown');
  const countdownTextEl = qs<HTMLElement>('#countdownText');
  const resultEl = qs<HTMLElement>('#result');
  const resultKickerEl = qs<HTMLElement>('#resultKicker');
  const winnerListEl = qs<HTMLElement>('#winnerList');
  const resultSubEl = qs<HTMLElement>('#resultSub');
  const againBtn = qs<HTMLButtonElement>('#btnAgain');
  const backBtn = qs<HTMLButtonElement>('#btnBack');
  const copyBtn = qs<HTMLButtonElement>('#btnCopy');
  const confettiEl = qs<HTMLElement>('#confetti');

  let mode: WinnerMode = (readStorage(MODE_KEY) as WinnerMode | null) ?? 'first';
  if (!['first', 'last', 'multi'].includes(mode)) mode = 'first';

  const savedRange = (readStorage(RANGE_KEY) ?? '1-3').split('-').map((v) => parseInt(v, 10) || 1);
  rangeStartEl.value = String(savedRange[0] ?? 1);
  rangeEndEl.value = String(savedRange[1] ?? 3);

  /** 이번 레이스에 참가한 구슬 수 (결과 화면 문구용) */
  let raceCount = 0;
  /** 결과를 이미 띄웠는지. 그만두기·재시작 뒤 늦게 도착한 goal 을 걸러낸다 */
  let raceActive = false;
  let busy = false;
  let debounceTimer = 0;

  /** 저장된 목록 → 없으면 기본 참가자. 예전 예시 이름이 남아 있으면 기본 목록으로 갈아탄다 */
  function initialNames(): string {
    const saved = readStorage(NAMES_KEY);
    if (saved !== null) return saved;
    const legacy = readStorage(LEGACY_NAMES_KEY);
    if (legacy && parseEntries(legacy).join('|') !== LEGACY_SAMPLE.join('|')) return legacy;
    return DEFAULT_PARTICIPANTS.join('\n');
  }

  namesEl.value = initialNames();
  writeStorage(NAMES_KEY, namesEl.value);

  const formatCount = (count: number) =>
    count === 1 ? translate('One participant') : translate('{count} participants', { count });

  function currentEntries() {
    return parseEntries(namesEl.value);
  }

  /** 참가자 입력을 엔진에 반영하고 화면(개수·칩·버튼)을 갱신한다 */
  function syncParticipants() {
    if (!roulette.isReady) return;
    const entries = currentEntries();
    roulette.setMarbles(entries);
    roulette.showOverview();
    applyWinnerRange();

    const total = roulette.getCount();
    countEl.textContent = formatCount(total);
    startBtn.disabled = total === 0;

    const grouped = groupEntries(entries);
    chipListEl.textContent = '';
    grouped.slice(0, CHIP_LIMIT).forEach(({ name, count }) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      const label = document.createElement('b');
      label.textContent = name;
      chip.append(label);
      if (count > 1) {
        const badge = document.createElement('i');
        badge.textContent = `×${count}`;
        chip.append(badge);
      }
      chipListEl.append(chip);
    });
    if (grouped.length > CHIP_LIMIT) {
      const more = document.createElement('span');
      more.className = 'chip';
      more.textContent = `+${grouped.length - CHIP_LIMIT}`;
      chipListEl.append(more);
    }
  }

  /** 당첨 규칙(1등·꼴찌·여러 명)을 엔진에 반영하고 실제 구슬 수로 잘린 범위를 input 에 되돌린다 */
  function applyWinnerRange() {
    const count = roulette.getCount();
    let start = 0;
    let end = 0;
    if (mode === 'last') {
      start = end = Math.max(0, count - 1);
    } else if (mode === 'multi') {
      start = Math.max(0, (parseInt(rangeStartEl.value, 10) || 1) - 1);
      end = Math.max(0, (parseInt(rangeEndEl.value, 10) || 1) - 1);
      if (end < start) end = start;
    }
    roulette.setWinnerRange(start, end);
    const clipped = roulette.getWinnerRange();
    if (mode === 'multi') {
      rangeStartEl.value = String(clipped.start + 1);
      rangeEndEl.value = String(clipped.end + 1);
      writeStorage(RANGE_KEY, `${clipped.start + 1}-${clipped.end + 1}`);
    }
    Object.entries(modeButtons).forEach(([key, button]) => {
      const active = key === mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    rangeRow.hidden = mode !== 'multi';
  }

  /** 화질(캔버스 해상도) 선택을 화면에 반영한다 */
  function syncQuality() {
    const current = roulette.getResolution();
    Object.entries(qualityButtons).forEach(([key, button]) => {
      const active = key === current;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  Object.entries(qualityButtons).forEach(([key, button]) => {
    button.addEventListener('click', () => {
      roulette.setResolution(key as 'default' | 'high' | 'ultra');
      syncQuality();
    });
  });

  function scheduleSync() {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(syncParticipants, 160);
  }

  function showSetup() {
    resultEl.hidden = true;
    hudEl.hidden = true;
    countdownEl.hidden = true;
    setupEl.hidden = false;
    app.classList.add('is-setup');
    document.body.classList.add('is-setup');
    roulette.setChromeVisible(false);
    startBtn.disabled = roulette.getCount() === 0;
  }

  function hideSetup() {
    setupEl.hidden = true;
    app.classList.remove('is-setup');
    document.body.classList.remove('is-setup');
    roulette.setChromeVisible(true);
  }

  function runCountdown(onDone: () => void) {
    const steps = ['3', '2', '1', translate('Go')];
    countdownEl.hidden = false;
    let index = 0;

    const tick = () => {
      countdownTextEl.textContent = steps[index];
      // 같은 애니메이션을 다시 시작하려면 이름을 지웠다가 강제로 다시 흘려야 한다
      countdownTextEl.style.animation = 'none';
      void countdownTextEl.offsetWidth;
      countdownTextEl.style.animation = '';
      index += 1;
      if (index < steps.length) {
        window.setTimeout(tick, 640);
      } else {
        window.setTimeout(() => {
          countdownEl.hidden = true;
          onDone();
        }, 380);
      }
    };
    tick();
  }

  function startRace() {
    if (busy || roulette.getCount() === 0) return;
    busy = true;
    raceActive = true;
    ctaNoteEl.textContent = '';
    hideSetup();
    resultEl.hidden = true;
    raceCount = roulette.getCount();
    hudCountEl.textContent = formatCount(raceCount);
    hudEl.hidden = false;
    speedHintEl.hidden = false;
    window.setTimeout(() => {
      speedHintEl.hidden = true;
    }, 6000);
    roulette.setMarbles(currentEntries());
    applyWinnerRange();

    runCountdown(() => {
      busy = false;
      roulette.start();
    });
  }

  function buildConfetti() {
    confettiEl.textContent = '';
    for (let i = 0; i < 46; i++) {
      const piece = document.createElement('i');
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      piece.style.animationDuration = `${2.1 + Math.random() * 1.6}s`;
      piece.style.animationDelay = `${Math.random() * 0.6}s`;
      piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 180}px`);
      piece.style.height = `${10 + Math.random() * 10}px`;
      confettiEl.append(piece);
    }
  }

  function showResult(winners: string[]) {
    const clipped = roulette.getWinnerRange();
    resultKickerEl.textContent = translate(winners.length > 1 ? 'Winners' : 'Winner');
    winnerListEl.textContent = '';

    if (winners.length === 1) {
      const name = document.createElement('p');
      name.className = 'winner-name';
      name.textContent = winners[0];
      winnerListEl.append(name);
    } else {
      winners.forEach((name, index) => {
        const row = document.createElement('div');
        row.className = 'winner-row';
        const rank = document.createElement('span');
        rank.className = 'winner-rank';
        rank.textContent = `#${clipped.start + index + 1}`;
        const label = document.createElement('b');
        label.textContent = name;
        row.append(rank, label);
        winnerListEl.append(row);
      });
    }

    const rankLabel = winners.length > 1 ? `#${clipped.start + 1} – #${clipped.end + 1}` : `#${clipped.start + 1}`;
    resultSubEl.textContent = `${formatCount(raceCount)} · ${rankLabel}`;

    buildConfetti();
    resultEl.hidden = false;
  }

  function resetToSetup() {
    raceActive = false;
    busy = false;
    resultEl.hidden = true;
    hudEl.hidden = true;
    countdownEl.hidden = true;
    roulette.reset();
    syncParticipants();
    showSetup();
  }

  // ---------- 입력 ----------

  namesEl.addEventListener('input', () => {
    writeStorage(NAMES_KEY, namesEl.value);
    ctaNoteEl.textContent = '';
    scheduleSync();
  });

  exampleBtn.addEventListener('click', () => {
    namesEl.value = DEFAULT_PARTICIPANTS.join('\n');
    writeStorage(NAMES_KEY, namesEl.value);
    ctaNoteEl.textContent = '';
    syncParticipants();
  });

  clearBtn.addEventListener('click', () => {
    namesEl.value = '';
    writeStorage(NAMES_KEY, '');
    ctaNoteEl.textContent = '';
    syncParticipants();
    namesEl.focus();
  });

  startBtn.addEventListener('click', startRace);

  abortBtn.addEventListener('click', () => {
    resetToSetup();
  });

  againBtn.addEventListener('click', () => {
    startRace();
  });

  backBtn.addEventListener('click', () => {
    resetToSetup();
  });

  copyBtn.addEventListener('click', async () => {
    const text = [...winnerListEl.querySelectorAll('.winner-name, .winner-row b')]
      .map((el) => el.textContent?.trim() ?? '')
      .join(', ');
    const line = `${translate('Winner')}: ${text}`;
    try {
      await navigator.clipboard.writeText(line);
      copyBtn.textContent = translate('Copied');
      window.setTimeout(() => {
        copyBtn.textContent = translate('Copy result');
      }, 1600);
    } catch {
      ctaNoteEl.textContent = line;
    }
  });

  (['first', 'last', 'multi'] as WinnerMode[]).forEach((key) => {
    modeButtons[key].addEventListener('click', () => {
      mode = key;
      writeStorage(MODE_KEY, key);
      applyWinnerRange();
    });
  });

  rangeStartEl.addEventListener('input', applyWinnerRange);
  rangeEndEl.addEventListener('input', applyWinnerRange);

  document.addEventListener(localeChangeEvent, () => {
    countEl.textContent = formatCount(roulette.getCount());
    if (!resultEl.hidden) {
      const winners = [...winnerListEl.querySelectorAll('.winner-name, .winner-row b')].map(
        (el) => el.textContent ?? ''
      );
      showResult(winners);
    }
  });

  // ---------- 결과 ----------

  roulette.addEventListener('goal', (event) => {
    if (!raceActive) return;
    raceActive = false;
    const detail = (event as CustomEvent<{ winners: string[] }>).detail;
    hudEl.hidden = true;
    window.setTimeout(() => {
      if (busy) return;
      showResult(detail.winners ?? []);
    }, 1100);
  });

  // ---------- 준비되면 시작 ----------

  function populateMaps() {
    const maps = roulette.getMaps();
    mapSelect.textContent = '';
    maps.forEach((map) => {
      const option = document.createElement('option');
      option.value = String(map.index);
      option.textContent = translate(map.title);
      option.dataset.transKey = map.title;
      mapSelect.append(option);
    });
    const current = roulette.getCurrentMap();
    if (current) mapSelect.value = String(Math.max(0, current.index));
  }

  mapSelect.addEventListener('change', () => {
    const index = parseInt(mapSelect.value, 10);
    if (Number.isNaN(index)) return;
    roulette.setMap(index);
    syncParticipants();
  });

  function whenReady(onReady: () => void) {
    if (roulette.isReady) {
      onReady();
      return;
    }
    window.setTimeout(() => whenReady(onReady), 80);
  }

  whenReady(() => {
    populateMaps();
    syncQuality();
    syncParticipants();
    showSetup();
  });
}
