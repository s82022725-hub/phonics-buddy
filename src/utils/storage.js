const STORAGE_KEY = 'phonics_buddy_progress_v1';

/**
 * 取得裝置當地日期字串 YYYY-MM-DD（不使用 UTC，避免跨時區誤差）
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayLocalDateString() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateString(d);
}

const DEFAULT_STATE = {
  completedUnits: [],
  wordRecords: {},
  weakWords: {},
  streak: {
    count: 0,
    lastDate: null,
  },
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      completedUnits: Array.isArray(parsed.completedUnits) ? parsed.completedUnits : [],
      wordRecords: parsed.wordRecords && typeof parsed.wordRecords === 'object' ? parsed.wordRecords : {},
      weakWords: parsed.weakWords && typeof parsed.weakWords === 'object' ? parsed.weakWords : {},
      streak: parsed.streak && typeof parsed.streak === 'object'
        ? { count: Number(parsed.streak.count) || 0, lastDate: parsed.streak.lastDate || null }
        : { count: 0, lastDate: null },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveProgress(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 忽略隱私模式或配額限制造成的寫入錯誤
  }
}

/**
 * 依裝置當地日期計算目前有效的連續練習天數
 */
export function getEffectiveStreak(state) {
  const today = getLocalDateString();
  const yesterday = getYesterdayLocalDateString();
  const { count, lastDate } = state.streak || {};
  if (!lastDate) return 0;
  if (lastDate === today || lastDate === yesterday) {
    return count || 0;
  }
  return 0;
}

function updateStreakInPlace(state) {
  const today = getLocalDateString();
  const yesterday = getYesterdayLocalDateString();
  const { count, lastDate } = state.streak;

  if (lastDate === today) {
    state.streak.count = Math.max(1, count);
    return;
  }
  if (lastDate === yesterday) {
    state.streak.count = count + 1;
    state.streak.lastDate = today;
    return;
  }
  state.streak.count = 1;
  state.streak.lastDate = today;
}

/**
 * 檢查某單元是否所有單字皆已通過或標記已練習，若是則標記單元完成
 */
function syncCompletedUnits(state, levels) {
  for (const level of levels) {
    for (const unit of level.units) {
      if (unit.comingSoon || !unit.words || unit.words.length === 0) continue;
      const allDone = unit.words.every((w) => {
        const rec = state.wordRecords[w.id];
        return rec && (rec.status === 'passed' || rec.status === 'practiced');
      });
      if (allDone && !state.completedUnits.includes(unit.id)) {
        state.completedUnits.push(unit.id);
      }
    }
  }
}

/**
 * 判斷單元是否已解鎖（Day 1 預設解鎖，其餘需前一天完成且非即將解鎖）
 */
export function isUnitUnlocked(unit, allUnitsInLevel, completedUnits) {
  if (unit.comingSoon) return false;
  if (unit.day === 1) return true;
  const prevUnit = allUnitsInLevel.find((u) => u.day === unit.day - 1);
  if (!prevUnit) return true;
  return completedUnits.includes(prevUnit.id);
}

/**
 * 記錄單字通過或標記已練習（任何模式答對皆累計弱點字連續次數，滿 3 次移出）
 */
export function recordWordSuccess({ wordObj, status = 'passed', levels = [] }) {
  const state = loadProgress();
  const now = new Date().toISOString();

  const prevRec = state.wordRecords[wordObj.id];
  state.wordRecords[wordObj.id] = {
    status: prevRec?.status === 'passed' ? 'passed' : status,
    attempts: (prevRec?.attempts || 0) + 1,
    lastPracticedAt: now,
  };

  // 若此字在弱點清單中，任何模式答對都累計（標記已練習僅在無辨識時使用，仍可計入單元進度；若要累計弱點次數以答對/自評為主）
  if (state.weakWords[wordObj.id] && status === 'passed') {
    const nextStreak = (state.weakWords[wordObj.id].correctStreak || 0) + 1;
    if (nextStreak >= 3) {
      delete state.weakWords[wordObj.id];
    } else {
      state.weakWords[wordObj.id].correctStreak = nextStreak;
    }
  }

  updateStreakInPlace(state);
  syncCompletedUnits(state, levels);
  saveProgress(state);
  return state;
}

/**
 * 記錄單字辨識未通過（加入弱點清單，若已存在則將連續答對次數歸零）
 * 注意：拒絕授權、沒收到聲音、網路錯誤等不可呼叫此函式！
 */
export function recordWordMiss({ wordObj }) {
  const state = loadProgress();
  const now = new Date().toISOString();

  const prevRec = state.wordRecords[wordObj.id];
  if (!prevRec) {
    state.wordRecords[wordObj.id] = {
      status: 'attempted',
      attempts: 1,
      lastPracticedAt: now,
    };
  } else {
    state.wordRecords[wordObj.id] = {
      ...prevRec,
      attempts: (prevRec.attempts || 0) + 1,
      lastPracticedAt: now,
    };
  }

  state.weakWords[wordObj.id] = {
    wordId: wordObj.id,
    word: wordObj.word,
    correctStreak: 0,
    lastMissedAt: now,
  };

  updateStreakInPlace(state);
  saveProgress(state);
  return state;
}

/**
 * 僅更新今日練習紀錄（例如假字拼讀模式）
 */
export function recordDailyPracticeOnly() {
  const state = loadProgress();
  updateStreakInPlace(state);
  saveProgress(state);
  return state;
}
