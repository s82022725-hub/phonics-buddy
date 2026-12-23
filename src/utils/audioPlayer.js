/**
 * 音訊播放模組（穩定性強化版）
 * 播放順序：onset (預錄音檔) -> 停 300ms -> rime (TTS) -> 停 300ms -> 完整單字 (TTS)
 * - onset 優先播放 public/audio/onsets/<onset>.mp3；缺檔時保留視覺高亮並通知 UI 提示「缺少音檔」，不使用 TTS 唸單一字母。
 * - rime 與完整單字使用 Web Speech Synthesis（en-US, rate=0.75，不傳音標）。
 * - 透過 sequenceId 確保連點時舊流程立即中止且不會覆蓋新流程的高亮狀態。
 */

let currentSequenceId = 0;
let activeAudioElement = null;
let activeUtterance = null; // 保留參照，避免瀏覽器 GC 回收導致 onend 未觸發

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isCancelled(seqId) {
  return seqId !== currentSequenceId;
}

/**
 * 停止所有進行中的音訊與語音合成流程
 */
export function stopAllAudio() {
  currentSequenceId += 1;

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
    window.speechSynthesis.cancel();
  }
}

/**
 * 嘗試播放預錄音檔（直接建立 Audio 並 play，避免事前 await fetch 破壞 iOS Safari 使用者手勢鏈）
 * 回傳 Promise<{ played: boolean, reason?: string }>
 */
function playPreRecordedAudio(url, seqId) {
  return new Promise((resolve) => {
    if (isCancelled(seqId)) {
      resolve({ played: false, reason: 'cancelled' });
      return;
    }

    const audio = new Audio(url);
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

    // 逾時保護，避免音檔載入卡住
    const timeoutId = setTimeout(() => {
      finish({ played: false, reason: 'timeout' });
    }, 5000);

    audio.onended = () => {
      finish({ played: true });
    };

    audio.onerror = () => {
      finish({ played: false, reason: 'missing_or_error' });
    };

    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          finish({ played: false, reason: 'play_rejected' });
        });
      }
    } catch {
      finish({ played: false, reason: 'play_threw' });
    }
  });
}

/**
 * 使用 Web Speech Synthesis 播放英文（en-US）
 * - 保留 utterance 參照避免被 GC
 * - 處理 onend / onerror 與逾時保護，避免 Promise 卡住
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

    const utterance = new SpeechSynthesisUtterance(text);
    activeUtterance = utterance;
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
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

    // 逾時保護（避免某些瀏覽器 onend 未觸發造成流程卡死）
    const timeoutId = setTimeout(() => {
      console.warn(`[PhonicsAudio] ${label}: TTS timeout fallback triggered`);
      finish({ spoken: false, reason: 'timeout' });
    }, 5000);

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
  // 只在開始新流程時 cancel()
  stopAllAudio();
  const seqId = currentSequenceId;

  // 若剛 cancel() 過 speechSynthesis，短暫讓出 50ms 避免 Chrome/Edge 吞掉後續 speak()
  await wait(50);
  if (isCancelled(seqId)) return;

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
    // 缺檔時保留視覺高亮，不呼叫 TTS 唸單一字母
    await wait(350);
    if (isCancelled(seqId)) return;
  }
  console.log(`[PhonicsAudio] onset end: "${onset}"`);

  // 停頓 300ms
  await wait(300);
  if (isCancelled(seqId)) return;

  // 2. Rime 階段（使用 Web Speech Synthesis, en-US, rate=0.75）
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

  // 3. 完整單字階段（使用 Web Speech Synthesis, en-US, rate=0.75）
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
  stopAllAudio();
  const seqId = currentSequenceId;

  await wait(50);
  if (isCancelled(seqId)) return;

  console.log(`[PhonicsAudio] normal word start: "${word}"`);
  onStageChange?.('word');

  await speakWithTTS(word, 1.0, seqId, 'normal_word');
  if (isCancelled(seqId)) return;

  console.log(`[PhonicsAudio] normal word end: "${word}"`);
  onStageChange?.(null);
}
