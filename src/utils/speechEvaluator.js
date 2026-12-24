/**
 * 模組化語音評估與錄音引擎（互斥模式 + 嚴格狀態機 + 超時與資源清理）
 * - 跟唸辨識模式：僅使用 Web Speech Recognition (en-US, maxAlternatives=3)，不呼叫 getUserMedia / MediaRecorder
 * - 純錄音回放模式：僅使用 MediaRecorder (getUserMedia)，不呼叫 SpeechRecognition
 */

const CANONICAL_HOMOPHONE_MAP = {
  '0': 'zero',
  '1': 'one',
  'won': 'one',
  '2': 'two',
  'to': 'two',
  'too': 'two',
  '4': 'four',
  'for': 'four',
  '8': 'eight',
  'ate': 'eight',
  '10': 'ten',
  'son': 'sun',
  'read': 'red',
  'sea': 'see',
  'right': 'write',
  'no': 'know',
  'here': 'hear',
  'by': 'bye',
  'buy': 'bye',
  'hi': 'high',
};

export function normalizeSpokenText(text) {
  if (!text) return '';
  const cleaned = String(text)
    .toLowerCase()
    .replace(/[.,!?;:'"()\-–—]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

  return CANONICAL_HOMOPHONE_MAP[cleaned] || cleaned;
}

export function evaluateTranscripts({ alternatives, targetWord }) {
  const targetNormalized = normalizeSpokenText(targetWord.word);

  const normalizedList = alternatives.map((alt) => ({
    raw: alt.transcript || '',
    normalized: normalizeSpokenText(alt.transcript || ''),
    confidence: alt.confidence ?? null,
  }));

  const matched = normalizedList.find((item) => item.normalized === targetNormalized);
  if (matched) {
    return {
      status: 'pass',
      matchedTranscript: matched.raw,
      alternatives: normalizedList,
    };
  }

  const primary = normalizedList[0] || { raw: '', normalized: '' };
  const confusables = targetWord.confusables || {};
  const correctionTip = confusables[primary.normalized] || null;

  return {
    status: 'mismatch',
    heardRaw: primary.raw,
    heardNormalized: primary.normalized,
    correctionTip,
    alternatives: normalizedList,
  };
}

export function getSpeechCapabilities() {
  if (typeof window === 'undefined') {
    return {
      hasRecognition: false,
      hasRecorder: false,
      SpeechRecognitionClass: null,
    };
  }

  const SpeechRecognitionClass =
    window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const hasRecognition = Boolean(SpeechRecognitionClass);
  const hasRecorder = Boolean(
    navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder !== 'undefined'
  );

  return {
    hasRecognition,
    hasRecorder,
    SpeechRecognitionClass,
  };
}

function mapRecognitionError(errorCode) {
  switch (errorCode) {
    case 'no-speech':
      return {
        errorType: 'no-speech',
        message: '沒有偵測到語音（no-speech），請靠近麥克風再唸一次。',
      };
    case 'audio-capture':
      return {
        errorType: 'audio-capture',
        message: '無法擷取麥克風音訊（audio-capture），請確認系統預設麥克風是否正常且未被其他程式佔用。',
      };
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        errorType: 'not-allowed',
        message: '麥克風權限被拒絕（not-allowed），請在瀏覽器網址列左側允許麥克風存取。',
      };
    case 'network':
      return {
        errorType: 'network',
        message: '語音辨識網路連線失敗（network），請確認網際網路連線後再試。',
      };
    case 'aborted':
      return {
        errorType: 'aborted',
        message: '語音辨識已中斷（aborted），請再試一次。',
      };
    default:
      return {
        errorType: errorCode || 'unknown',
        message: `語音辨識發生未預期錯誤（${errorCode || 'unknown'}），請再試一次或改用「標記已練習」。`,
      };
  }
}

/**
 * 建立受狀態機控制的語音控制器（單一實例管理辨識或純錄音，兩者互斥）
 * 狀態轉換：idle -> starting -> listening -> stopping -> idle
 */
export function createSpeechController() {
  let state = 'idle'; // 'idle' | 'starting' | 'listening' | 'stopping'
  let activeSessionId = 0;

  let recognition = null;
  let mediaRecorder = null;
  let mediaStream = null;
  let audioChunks = [];

  let stopTimeoutId = null;
  let abortTimeoutId = null;
  let userInitiatedAbort = false;
  let sessionStartTs = 0;

  let stateListener = null;

  const setState = (nextState) => {
    if (state === nextState) return;
    state = nextState;
    stateListener?.(nextState);
  };

  const logEvent = (sessionId, eventName, detail = '') => {
    const elapsed = Math.round(performance.now() - sessionStartTs);
    const suffix = detail ? ` | ${detail}` : '';
    console.log(`[PhonicsSpeech #${sessionId} +${elapsed}ms] ${eventName}${suffix}`);
  };

  const clearTimers = () => {
    if (stopTimeoutId !== null) {
      clearTimeout(stopTimeoutId);
      stopTimeoutId = null;
    }
    if (abortTimeoutId !== null) {
      clearTimeout(abortTimeoutId);
      abortTimeoutId = null;
    }
  };

  const detachAndAbortRecognition = (rec) => {
    if (!rec) return;
    rec.onstart = null;
    rec.onaudiostart = null;
    rec.onspeechstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.abort();
    } catch {
      // ignore
    }
  };

  const stopMediaTracks = () => {
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      mediaStream = null;
    }
  };

  const detachAndStopRecorder = (rec) => {
    if (!rec) {
      stopMediaTracks();
      return;
    }
    rec.ondataavailable = null;
    rec.onstop = null;
    rec.onerror = null;
    if (rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    stopMediaTracks();
  };

  /**
   * 強制中止並清理所有資源（切換單字、切換模式、頁面卸載時呼叫）
   */
  const abortAndCleanup = () => {
    activeSessionId += 1;
    userInitiatedAbort = true;
    clearTimers();

    if (recognition) {
      detachAndAbortRecognition(recognition);
      recognition = null;
    }
    if (mediaRecorder) {
      detachAndStopRecorder(mediaRecorder);
      mediaRecorder = null;
    } else {
      stopMediaTracks();
    }
    audioChunks = [];
    setState('idle');
  };

  /**
   * 主動停止目前的錄音或辨識（使用者點擊停止）
   */
  const stop = () => {
    if (state === 'idle' || state === 'stopping') return;

    const sessionId = activeSessionId;
    clearTimers();

    if (recognition) {
      userInitiatedAbort = true;
      setState('stopping');
      logEvent(sessionId, 'manual_abort');
      detachAndAbortRecognition(recognition);
      recognition = null;
      setState('idle');
      return;
    }

    if (mediaRecorder) {
      setState('stopping');
      logEvent(sessionId, 'recorder_stop_requested');
      try {
        if (mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        } else {
          stopMediaTracks();
          setState('idle');
        }
      } catch {
        stopMediaTracks();
        setState('idle');
      }
    }
  };

  /**
   * 啟動「跟唸辨識」模式（僅 SpeechRecognition，不呼叫 getUserMedia / MediaRecorder）
   */
  const startRecognition = ({ targetWord, onStateChange, onResult, onError }) => {
    if (state !== 'idle') {
      console.warn(`[PhonicsSpeech] ignored startRecognition while state="${state}"`);
      return false;
    }

    stateListener = onStateChange || null;
    const { hasRecognition, SpeechRecognitionClass } = getSpeechCapabilities();
    if (!hasRecognition || !SpeechRecognitionClass) {
      onError?.({
        errorType: 'unsupported',
        message: '此瀏覽器不支援 Web Speech Recognition，請改用「純錄音回放」或「標記已練習」。',
      });
      return false;
    }

    activeSessionId += 1;
    const sessionId = activeSessionId;
    userInitiatedAbort = false;
    sessionStartTs = performance.now();
    setState('starting');

    const rec = new SpeechRecognitionClass();
    recognition = rec;
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 3;

    let resultDelivered = false;
    let errorDelivered = false;
    let stopTimeoutTriggered = false;

    const finishToIdle = () => {
      if (sessionId !== activeSessionId) return;
      clearTimers();
      rec.onstart = null;
      rec.onaudiostart = null;
      rec.onspeechstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      if (recognition === rec) {
        recognition = null;
      }
      setState('idle');
    };

    rec.onstart = () => {
      if (sessionId !== activeSessionId) return;
      logEvent(sessionId, 'start');
      setState('listening');
    };

    rec.onaudiostart = () => {
      if (sessionId !== activeSessionId) return;
      logEvent(sessionId, 'audiostart');
    };

    rec.onspeechstart = () => {
      if (sessionId !== activeSessionId) return;
      logEvent(sessionId, 'speechstart');
    };

    rec.onresult = (event) => {
      if (sessionId !== activeSessionId) return;
      resultDelivered = true;
      clearTimers();

      const resultList = event.results?.[0];
      if (!resultList || resultList.length === 0) {
        logEvent(sessionId, 'result (empty)');
        onError?.({
          errorType: 'no-speech',
          message: '沒有偵測到語音（no-speech），請靠近麥克風再唸一次。',
        });
        return;
      }

      const alternatives = [];
      for (let i = 0; i < resultList.length; i += 1) {
        alternatives.push({
          transcript: resultList[i].transcript,
          confidence: resultList[i].confidence,
        });
      }
      logEvent(
        sessionId,
        'result',
        alternatives.map((a) => `"${a.transcript}"`).join(', ')
      );

      const evaluation = evaluateTranscripts({ alternatives, targetWord });
      onResult?.(evaluation);
    };

    rec.onerror = (event) => {
      if (sessionId !== activeSessionId) return;
      const errCode = event.error;
      logEvent(sessionId, 'error', errCode);

      // 主動取消或 10 秒超時觸發 stop() 導致的 aborted 不顯示「語音辨識已中斷」
      if (errCode === 'aborted' && (userInitiatedAbort || stopTimeoutTriggered)) {
        return;
      }

      errorDelivered = true;
      const mapped = mapRecognitionError(errCode);
      console.warn(`[PhonicsSpeech #${sessionId}] error: ${errCode} -> ${mapped.message}`);
      onError?.(mapped);
    };

    rec.onend = () => {
      if (sessionId !== activeSessionId) return;
      logEvent(sessionId, 'end');
      const shouldReportNoResult = !resultDelivered && !errorDelivered && !userInitiatedAbort;
      finishToIdle();

      if (shouldReportNoResult) {
        const mapped = mapRecognitionError('no-speech');
        console.warn(`[PhonicsSpeech #${sessionId}] ended without result -> ${mapped.message}`);
        onError?.(mapped);
      }
    };

    // 超時保護：10 秒後 stop() 保留已收到的聲音（實機 iOS/Android 自然語音流程約需 5~6 秒）；
    // 再過 2 秒仍無 onend 則強制 abort() 重置為 idle
    stopTimeoutId = setTimeout(() => {
      if (sessionId !== activeSessionId) return;
      if (state !== 'starting' && state !== 'listening') return;

      logEvent(sessionId, 'timeout_10s_stop');
      stopTimeoutTriggered = true;
      setState('stopping');
      try {
        rec.stop();
      } catch {
        // ignore
      }

      abortTimeoutId = setTimeout(() => {
        if (sessionId !== activeSessionId) return;
        logEvent(sessionId, 'timeout_2s_force_abort');
        userInitiatedAbort = true;
        detachAndAbortRecognition(rec);
        if (recognition === rec) recognition = null;
        clearTimers();
        setState('idle');
        if (!resultDelivered && !errorDelivered) {
          onError?.({
            errorType: 'timeout',
            message: '收音超時，請確認麥克風設定後再試一次。',
          });
        }
      }, 2000);
    }, 10000);

    try {
      logEvent(sessionId, 'calling_start');
      rec.start();
      return true;
    } catch (err) {
      logEvent(sessionId, 'start_threw', err?.message || '');
      console.error(`[PhonicsSpeech #${sessionId}] start failed:`, err);
      finishToIdle();
      onError?.({
        errorType: 'audio-capture',
        message: '無法啟動語音辨識，請再試一次。',
      });
      return false;
    }
  };

  /**
   * 啟動「純錄音回放」模式（僅 MediaRecorder，不呼叫 SpeechRecognition）
   */
  const startRecording = async ({ onStateChange, onRecordingReady, onError }) => {
    if (state !== 'idle') {
      console.warn(`[PhonicsSpeech] ignored startRecording while state="${state}"`);
      return false;
    }

    stateListener = onStateChange || null;
    const { hasRecorder } = getSpeechCapabilities();
    if (!hasRecorder) {
      onError?.({
        errorType: 'unsupported',
        message: '此瀏覽器不支援麥克風錄音（MediaRecorder）。',
      });
      return false;
    }

    activeSessionId += 1;
    const sessionId = activeSessionId;
    sessionStartTs = performance.now();
    setState('starting');
    logEvent(sessionId, 'recorder_request_mic');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessionId !== activeSessionId) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      mediaStream = stream;
      const mimeType = MediaRecorder.isTypeSupported?.('audio/webm')
        ? 'audio/webm'
        : undefined;
      const rec = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorder = rec;
      audioChunks = [];

      rec.ondataavailable = (e) => {
        if (sessionId !== activeSessionId) return;
        if (e.data && e.data.size > 0) {
          audioChunks.push(e.data);
        }
      };

      rec.onerror = (e) => {
        if (sessionId !== activeSessionId) return;
        console.warn(`[PhonicsSpeech #${sessionId}] recorder error:`, e);
        clearTimers();
        detachAndStopRecorder(rec);
        if (mediaRecorder === rec) mediaRecorder = null;
        setState('idle');
        onError?.({
          errorType: 'audio-capture',
          message: '錄音過程發生錯誤，請確認麥克風連線後再試。',
        });
      };

      rec.onstop = () => {
        if (sessionId !== activeSessionId) return;
        clearTimers();
        stopMediaTracks();
        const chunks = audioChunks;
        const type = rec.mimeType || 'audio/webm';
        audioChunks = [];
        rec.ondataavailable = null;
        rec.onstop = null;
        rec.onerror = null;
        if (mediaRecorder === rec) mediaRecorder = null;
        setState('idle');
        logEvent(sessionId, 'recorder_stopped');

        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type });
          const url = URL.createObjectURL(blob);
          onRecordingReady?.(url);
        }
      };

      rec.start();
      setState('listening');
      logEvent(sessionId, 'recorder_listening');

      // 純錄音亦加上 5 秒自動停止保護，避免忘記按停止
      stopTimeoutId = setTimeout(() => {
        if (sessionId !== activeSessionId || state !== 'listening') return;
        logEvent(sessionId, 'recorder_5s_auto_stop');
        stop();
      }, 5000);

      return true;
    } catch (err) {
      if (sessionId !== activeSessionId) return false;
      clearTimers();
      stopMediaTracks();
      setState('idle');
      const isDenied =
        err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      const mapped = isDenied
        ? mapRecognitionError('not-allowed')
        : mapRecognitionError('audio-capture');
      console.warn(`[PhonicsSpeech #${sessionId}] getUserMedia error:`, err);
      onError?.(mapped);
      return false;
    }
  };

  return {
    getState: () => state,
    startRecognition,
    startRecording,
    stop,
    abortAndCleanup,
  };
}
