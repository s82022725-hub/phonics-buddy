/**
 * 音訊播放模組（穩定性強化版）
 * 播放順序：onset (預錄音檔) -> 停 300ms -> rime (TTS) -> 停 300ms -> 完整單字 (TTS)
 * - 僅在 speechSynthesis 確實正在播放/排隊時才呼叫 cancel() 並等待 50ms，避免閒置時破壞同步點擊手勢。
 * - 預先快取 voices 並在 speak() 前檢查 paused 狀態，避免首次點擊無聲。
 */

let currentSequenceId = 0;
let activeAudioElement = null;
let activeUtterance = null; // 保留參照，避免瀏覽器 GC 回收導致 onend 未觸發
let cachedVoices = [];

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const refreshVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices() || [];
  };
  refreshVoices();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isCancelled(seqId) {
  return seqId !== currentSequenceId;
}

/**
 * 停止所有進行中的音訊與語音合成流程
 * 回傳 boolean：是否確實中斷了正在播放的 speechSynthesis
 */
export function stopAllAudio() {
  currentSequenceId += 1;
  let cancelledTTS = false;

  if (activeAudioElement) {
    try {
      activeAudioElement.onended = null;
      activeAudioElement.onerror = null;
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioElement = null;
  }

  activeUtterance = null;

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      cancelledTTS = true;
      window.speechSynthesis.cancel();
    }
  }

  return cancelledTTS;
}

/**
 * 嘗試播放預錄音檔
 */
function playPreRecordedAudio(url, seqId) {
  return new Promise((resolve) => {
    if (isCancelled(seqId)) {
      resolve({ played: false, reason: 'cancelled' });
      return;
    }

    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = url;
    activeAudioElement = audio;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      audio.onended = null;
      audio.onerror = null;
      if (activeAudioElement === audio) {
        activeAudioElement = null;
      }
      resolve(result);
    };

    const timeoutId = setTimeout(() => {
      finish({ played: false, reason: 'timeout' });
    }, 2000);

    audio.onended = () => {
      finish({ played: true });
    };

    audio.onerror = () => {
      finish({ played: false, reason: 'missing_or_error' });
    };

    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          console.warn('[PhonicsAudio] audio.play() rejected:', err?.name || err);
          finish({ played: false, reason: 'play_rejected' });
        });
      }
    } catch (err) {
      console.warn('[PhonicsAudio] audio.play() threw:', err);
      finish({ played: false, reason: 'play_threw' });
    }
  });
}

/**
 * 使用 Web Speech Synthesis 播放英文（en-US）
 */
function speakWithTTS(text, rate, seqId, label) {
  return new Promise((resolve) => {
    if (isCancelled(seqId)) {
      resolve({ spoken: false, reason: 'cancelled' });
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.warn(`[PhonicsAudio] ${label}: speechSynthesis unavailable`);
      resolve({ spoken: false, reason: 'unsupported' });
      return;
    }

    // Chrome/Windows 偶爾會卡在 paused 狀態，speak 前先確保 resume
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    activeUtterance = utterance;
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voices = cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
    const enUsVoice =
      voices.find((v) => v.lang === 'en-US') ||
      voices.find((v) => v.lang.startsWith('en'));
    if (enUsVoice) {
      utterance.voice = enUsVoice;
    }

    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      utterance.onend = null;
      utterance.onerror = null;
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      resolve(result);
    };

    const timeoutId = setTimeout(() => {
      console.warn(`[PhonicsAudio] ${label}: TTS timeout fallback triggered`);
      finish({ spoken: false, reason: 'timeout' });
    }, 3000);

    utterance.onend = () => {
      finish({ spoken: true });
    };

    utterance.onerror = (event) => {
      console.warn(`[PhonicsAudio] ${label}: TTS error`, event?.error);
      finish({ spoken: false, reason: event?.error || 'tts_error' });
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      finish({ spoken: false, reason: 'speak_threw' });
    }
  });
}

/**
 * 慢速拆解播放：
 * onset (public/audio/onsets/<onset>.mp3) -> 停 300ms -> rime (TTS 0.75) -> 停 300ms -> 完整單字 (TTS 0.75)
 */
export async function playSlowBreakdown({
  word,
  onset,
  rime,
  ttsRime,
  onStageChange,
  onMissingOnset,
}) {
  const cancelledTTS = stopAllAudio();
  const seqId = currentSequenceId;

  // 在同步點擊手勢內先解鎖 mobile Safari / 手機瀏覽器的 speechSynthesis，避免播完 onset 後被擋
  if (!cancelledTTS && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const unlock = new SpeechSynthesisUtterance('');
      unlock.volume = 0;
      window.speechSynthesis.speak(unlock);
    } catch {
      // ignore
    }
  }

  // 僅在真的有中斷舊 TTS 時才延遲 50ms；閒置時直接同步進入 play() 保留使用者手勢
  if (cancelledTTS) {
    await wait(50);
    if (isCancelled(seqId)) return;
  }

  // 1. Onset 階段
  const onsetUrl = `/audio/onsets/${onset.toLowerCase()}.mp3`;
  console.log(`[PhonicsAudio] onset start: "${onset}" (${onsetUrl})`);
  onStageChange?.('onset');

  const onsetResult = await playPreRecordedAudio(onsetUrl, seqId);
  if (isCancelled(seqId)) {
    console.log(`[PhonicsAudio] onset aborted (superseded): "${onset}"`);
    return;
  }

  if (!onsetResult.played) {
    console.log(`[PhonicsAudio] onset missing (${onsetResult.reason}): "${onset}" -> keeping visual highlight`);
    onMissingOnset?.(onset);
    await wait(350);
    if (isCancelled(seqId)) return;
  }
  console.log(`[PhonicsAudio] onset end: "${onset}"`);

  // 停頓 300ms
  await wait(300);
  if (isCancelled(seqId)) return;

  // 2. Rime 階段（Web Speech Synthesis, en-US, rate=0.75）
  const spokenRime = ttsRime || rime;
  console.log(`[PhonicsAudio] rime start: "${spokenRime}" (from rime "${rime}")`);
  onStageChange?.('rime');

  await speakWithTTS(spokenRime, 0.75, seqId, 'rime');
  if (isCancelled(seqId)) {
    console.log(`[PhonicsAudio] rime aborted (superseded): "${spokenRime}"`);
    return;
  }
  console.log(`[PhonicsAudio] rime end: "${spokenRime}"`);

  // 停頓 300ms
  await wait(300);
  if (isCancelled(seqId)) return;

  // 3. 完整單字階段（Web Speech Synthesis, en-US, rate=0.75）
  console.log(`[PhonicsAudio] word start: "${word}"`);
  onStageChange?.('word');

  await speakWithTTS(word, 0.75, seqId, 'word');
  if (isCancelled(seqId)) {
    console.log(`[PhonicsAudio] word aborted (superseded): "${word}"`);
    return;
  }
  console.log(`[PhonicsAudio] word end: "${word}"`);

  onStageChange?.(null);
}

/**
 * 正常連讀：正常語速（rate=1.0）唸出完整單字
 */
export async function playNormalWord({ word, onStageChange }) {
  const cancelledTTS = stopAllAudio();
  const seqId = currentSequenceId;

  if (cancelledTTS) {
    await wait(50);
    if (isCancelled(seqId)) return;
  }

  console.log(`[PhonicsAudio] normal word start: "${word}"`);
  onStageChange?.('word');

  await speakWithTTS(word, 1.0, seqId, 'normal_word');
  if (isCancelled(seqId)) return;

  console.log(`[PhonicsAudio] normal word end: "${word}"`);
  onStageChange?.(null);
}
