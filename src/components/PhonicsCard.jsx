import { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  Turtle,
  Mic,
  Square,
  Play,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  Check,
} from 'lucide-react';
import { playSlowBreakdown, playNormalWord, stopAllAudio } from '../utils/audioPlayer';
import { createSpeechController, getSpeechCapabilities } from '../utils/speechEvaluator';

export default function PhonicsCard({
  wordObj,
  isNonsense = false,
  weakStreak = null,
  progressLabel = '',
  onPass,
  onMiss,
  onPracticeMark,
  onNext,
  hasNext = true,
}) {
  const [highlightStage, setHighlightStage] = useState(null); // 'onset' | 'rime' | 'word' | null
  const [missingOnset, setMissingOnset] = useState(null);
  const [speechState, setSpeechState] = useState('idle'); // 'idle' | 'starting' | 'listening' | 'stopping'
  const [recordOnlyMode, setRecordOnlyMode] = useState(false); // 互斥開關：false=跟唸辨識, true=純錄音回放
  const [feedback, setFeedback] = useState(null); // { type: 'pass' | 'mismatch' | 'error', ... }
  const [recordedUrl, setRecordedUrl] = useState(null);

  const controllerRef = useRef(null);
  const playbackAudioRef = useRef(null);
  const recordedUrlRef = useRef(null);
  const capabilities = getSpeechCapabilities();

  const revokeRecordedUrl = () => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedUrl(null);
  };

  // 初始化單一控制器，並在元件卸載或離開頁面時完整釋放資源
  useEffect(() => {
    const controller = createSpeechController();
    controllerRef.current = controller;

    const handleVisibilityOrUnload = () => {
      stopAllAudio();
      controller.abortAndCleanup();
    };
    window.addEventListener('pagehide', handleVisibilityOrUnload);

    return () => {
      window.removeEventListener('pagehide', handleVisibilityOrUnload);
      stopAllAudio();
      controller.abortAndCleanup();
      if (playbackAudioRef.current) {
        playbackAudioRef.current.pause();
        playbackAudioRef.current = null;
      }
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
    };
  }, []);

  // 切換單字時中止舊流程、清除計時器並釋放舊錄音 URL
  useEffect(() => {
    stopAllAudio();
    controllerRef.current?.abortAndCleanup();
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
      playbackAudioRef.current = null;
    }
    setHighlightStage(null);
    setMissingOnset(null);
    setSpeechState('idle');
    setFeedback(null);
    revokeRecordedUrl();
  }, [wordObj.id]);

  const handleSlowPlay = () => {
    setMissingOnset(null);
    playSlowBreakdown({
      word: wordObj.word,
      onset: wordObj.onset,
      rime: wordObj.rime,
      ttsRime: wordObj.ttsRime,
      onStageChange: setHighlightStage,
      onMissingOnset: (onset) => setMissingOnset(onset),
    });
  };

  const handleNormalPlay = () => {
    setMissingOnset(null);
    playNormalWord({
      word: wordObj.word,
      onStageChange: setHighlightStage,
    });
  };

  const handleToggleRecordOnly = (nextRecordOnly) => {
    if (nextRecordOnly === recordOnlyMode) return;
    stopAllAudio();
    controllerRef.current?.abortAndCleanup();
    setSpeechState('idle');
    setFeedback(null);
    revokeRecordedUrl();
    setRecordOnlyMode(nextRecordOnly);
  };

  const handleStartRecognition = () => {
    const controller = controllerRef.current;
    if (!controller) return;

    if (speechState === 'listening') {
      controller.stop();
      return;
    }
    if (speechState !== 'idle') return;

    stopAllAudio();
    setFeedback(null);

    controller.startRecognition({
      targetWord: wordObj,
      onStateChange: setSpeechState,
      onResult: (evaluation) => {
        if (evaluation.status === 'pass') {
          setFeedback({
            type: 'pass',
            message: '發音很棒！拼讀清晰自然。',
          });
          onPass?.(wordObj, 'recognition');
        } else {
          setFeedback({
            type: 'mismatch',
            heardRaw: evaluation.heardRaw,
            correctionTip:
              evaluation.correctionTip ||
              `再試一次看看：${wordObj.mouthTip}`,
          });
          onMiss?.(wordObj);
        }
      },
      onError: (err) => {
        // 錯誤與超時皆不可記為答錯
        setFeedback({
          type: 'error',
          errorType: err.errorType,
          message: err.message,
        });
      },
    });
  };

  const handleStartRecording = () => {
    const controller = controllerRef.current;
    if (!controller) return;

    if (speechState === 'listening') {
      controller.stop();
      return;
    }
    if (speechState !== 'idle') return;

    stopAllAudio();
    setFeedback(null);
    revokeRecordedUrl();

    controller.startRecording({
      onStateChange: setSpeechState,
      onRecordingReady: (url) => {
        recordedUrlRef.current = url;
        setRecordedUrl(url);
      },
      onError: (err) => {
        setFeedback({
          type: 'error',
          errorType: err.errorType,
          message: err.message,
        });
      },
    });
  };

  const handlePlayMyVoice = () => {
    if (!recordedUrl) return;
    stopAllAudio();
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
    }
    const audio = new Audio(recordedUrl);
    playbackAudioRef.current = audio;
    audio.play().catch(() => {});
  };

  const handleSelfOverridePass = () => {
    setFeedback({
      type: 'pass',
      message: '已採計為通過！繼續保持這個節奏。',
    });
    onPass?.(wordObj, 'self_override');
  };

  const handleMarkPracticed = () => {
    setFeedback({
      type: 'pass',
      message: '已標記為練習完成！',
    });
    onPracticeMark?.(wordObj);
  };

  const isListening = speechState === 'listening';
  const isBusyTransition = speechState === 'starting' || speechState === 'stopping';

  const getMicStatusLabel = (modeLabel) => {
    if (speechState === 'starting') return '正在啟動麥克風…';
    if (speechState === 'listening') return '收音中（最多 5 秒，點擊可停止）';
    if (speechState === 'stopping') return '正在結束辨識…';
    return modeLabel;
  };

  return (
    <div className="w-full bg-white rounded-3xl border border-[#EBE3D7] shadow-[0_8px_30px_rgba(61,48,40,0.06)] p-5 sm:p-7 flex flex-col gap-5">
      {/* 頂部資訊列 */}
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#78675B]">
        <div className="flex items-center gap-2">
          {progressLabel && (
            <span className="px-2.5 py-1 rounded-full bg-[#FAF6F0] border border-[#EBE3D7]">
              {progressLabel}
            </span>
          )}
          {isNonsense && (
            <span className="px-2.5 py-1 rounded-full bg-[#F3ECE2] text-[#3D3028] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#B49B84]" />
              假字拼讀
            </span>
          )}
          {weakStreak !== null && (
            <span className="px-2.5 py-1 rounded-full bg-[#FFF4EC] text-[#B86B4B] border border-[#F3D8C7]">
              弱點複習 {weakStreak}/3
            </span>
          )}
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#FAF6F0] font-mono text-sm text-[#3D3028]">
          {wordObj.ipa}
        </span>
      </div>

      {/* 超大字體視覺拆解 */}
      <div className="py-4 px-2 rounded-2xl bg-[#FAF6F0]/70 border border-[#F0E8DC] flex flex-col items-center gap-3">
        <div className="flex items-center justify-center flex-wrap gap-2 sm:gap-3 text-4xl sm:text-5xl font-bold tracking-tight select-none">
          <span
            className={`px-3 py-1.5 rounded-2xl transition-all duration-200 ${
              highlightStage === 'onset'
                ? 'bg-[#B86B4B] text-white scale-110 shadow-md'
                : 'bg-[#F8EDE7] text-[#B86B4B]'
            }`}
          >
            {wordObj.onset}
          </span>
          <span className="text-2xl text-[#B49B84] font-normal">+</span>
          <span
            className={`px-3 py-1.5 rounded-2xl transition-all duration-200 ${
              highlightStage === 'rime'
                ? 'bg-[#4E7A74] text-white scale-110 shadow-md'
                : 'bg-[#E9F1EF] text-[#4E7A74]'
            }`}
          >
            {wordObj.rime}
          </span>
          <span className="text-2xl text-[#B49B84] font-normal">→</span>
          <span
            className={`px-4 py-1.5 rounded-2xl transition-all duration-200 ${
              highlightStage === 'word'
                ? 'bg-[#B49B84] text-[#3D3028] scale-110 shadow-md'
                : 'bg-white text-[#3D3028] border border-[#E6DDD0]'
            }`}
          >
            {wordObj.word}
          </span>
        </div>

        {(wordObj.onsetSound || wordObj.rimeSound) && (
          <div className="flex items-center gap-4 text-xs text-[#78675B]">
            <span>
              子音 <strong className="text-[#B86B4B]">{wordObj.onsetSound}</strong>
            </span>
            <span>·</span>
            <span>
              字尾 <strong className="text-[#4E7A74]">{wordObj.rimeSound}</strong>
            </span>
          </div>
        )}

        {missingOnset && (
          <div className="text-[11px] px-2.5 py-1 rounded-full bg-[#FFF4EC] text-[#9C5221] border border-[#F3D8C7]">
            缺少音檔（public/audio/onsets/{missingOnset.toLowerCase()}.mp3）
          </div>
        )}
      </div>

      {/* 嘴型小口訣 */}
      <div className="rounded-2xl bg-[#FAF6F0] px-4 py-3 text-sm leading-relaxed text-[#57493F] border border-[#EFE7DA]">
        <span className="font-semibold text-[#3D3028] mr-1.5">嘴型口訣：</span>
        {wordObj.mouthTip}
      </div>

      {/* 雙模式播放鈕 */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleSlowPlay}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#F3ECE2] text-[#3D3028] font-medium text-sm hover:bg-[#EAE0D2] active:scale-[0.98] transition cursor-pointer"
        >
          <Turtle className="w-4 h-4 text-[#78675B]" />
          慢速拆解
        </button>
        <button
          type="button"
          onClick={handleNormalPlay}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#B49B84] text-[#3D3028] font-semibold text-sm hover:bg-[#A68C74] active:scale-[0.98] transition cursor-pointer shadow-sm"
        >
          <Volume2 className="w-4 h-4 text-[#3D3028]" />
          正常連讀
        </button>
      </div>

      {/* 語音互動與錄音區（辨識與錄音互斥） */}
      <div className="pt-2 border-t border-[#F0E8DC] flex flex-col items-center gap-3">
        {isNonsense ? (
          /* 假字模式：僅提供純錄音對比，不進行語音辨識判定 */
          <div className="w-full flex flex-col items-center gap-3">
            <p className="text-xs text-[#78675B] text-center">
              假字模式不計對錯，試著唸出來並回放確認自己的拼讀直覺！
            </p>
            {capabilities.hasRecorder ? (
              <button
                type="button"
                onClick={handleStartRecording}
                disabled={isBusyTransition}
                className={`w-18 h-18 rounded-full flex items-center justify-center transition cursor-pointer shadow-md disabled:opacity-50 ${
                  isListening
                    ? 'bg-[#B86B4B] text-white animate-mic-pulse'
                    : 'bg-[#B49B84] text-[#3D3028] hover:bg-[#A68C74]'
                }`}
                aria-label={isListening ? '停止錄音' : '開始錄音'}
              >
                {isListening ? <Square className="w-6 h-6" /> : <Mic className="w-7 h-7" />}
              </button>
            ) : (
              <p className="text-xs text-[#B86B4B]">此裝置不支援錄音，請直接聽音跟唸</p>
            )}
            <span className="text-xs text-[#78675B]">
              {getMicStatusLabel('點擊錄下自己的發音')}
            </span>
          </div>
        ) : (
          /* 一般模式：預設「跟唸辨識」，可切換為「純錄音回放」（兩者完全互斥） */
          <>
            <div className="w-full flex items-center justify-between bg-[#FAF6F0] rounded-xl p-1 border border-[#EFE7DA]">
              <button
                type="button"
                onClick={() => handleToggleRecordOnly(false)}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  !recordOnlyMode
                    ? 'bg-[#B49B84] text-[#3D3028] font-semibold shadow-xs'
                    : 'text-[#78675B] hover:text-[#3D3028]'
                }`}
              >
                跟唸辨識
              </button>
              <button
                type="button"
                onClick={() => handleToggleRecordOnly(true)}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  recordOnlyMode
                    ? 'bg-[#B49B84] text-[#3D3028] font-semibold shadow-xs'
                    : 'text-[#78675B] hover:text-[#3D3028]'
                }`}
              >
                純錄音回放
              </button>
            </div>

            {recordOnlyMode ? (
              /* 純錄音回放模式：僅啟動 MediaRecorder */
              <div className="flex flex-col items-center gap-2 py-1">
                {capabilities.hasRecorder ? (
                  <>
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      disabled={isBusyTransition}
                      className={`w-20 h-20 rounded-full flex items-center justify-center transition cursor-pointer shadow-md disabled:opacity-50 ${
                        isListening
                          ? 'bg-[#B86B4B] text-white animate-mic-pulse'
                          : 'bg-[#B49B84] text-[#3D3028] hover:bg-[#A68C74] active:scale-95'
                      }`}
                      aria-label={isListening ? '停止錄音' : '開始錄音'}
                    >
                      {isListening ? <Square className="w-7 h-7" /> : <Mic className="w-8 h-8" />}
                    </button>
                    <span className="text-xs text-[#78675B]">
                      {getMicStatusLabel('點擊錄音（不啟用辨識）')}
                    </span>
                  </>
                ) : (
                  <div className="w-full rounded-2xl bg-[#FAF6F0] border border-[#EBE3D7] p-3 text-xs text-[#78675B] text-center">
                    此瀏覽器不支援麥克風錄音。
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleMarkPracticed}
                  className="mt-1 inline-flex items-center gap-1.5 py-2 px-4 rounded-xl bg-[#F3ECE2] text-[#3D3028] text-xs font-medium hover:bg-[#EAE0D2] transition cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  標記已練習
                </button>
              </div>
            ) : !capabilities.hasRecognition ? (
              /* 不支援 Web Speech Recognition */
              <div className="w-full flex flex-col items-center gap-3 text-center">
                <div className="w-full rounded-2xl bg-[#FAF6F0] border border-[#EBE3D7] p-3 text-xs text-[#78675B]">
                  目前瀏覽器不支援語音辨識，請切換至「純錄音回放」自我對比，或直接標記為已練習。
                </div>
                <button
                  type="button"
                  onClick={handleMarkPracticed}
                  className="flex items-center gap-2 py-2.5 px-5 rounded-2xl bg-[#B49B84] text-[#3D3028] text-sm font-semibold hover:bg-[#A68C74] transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  標記已練習
                </button>
              </div>
            ) : (
              /* 預設「跟唸辨識」模式：僅啟動 SpeechRecognition */
              <div className="flex flex-col items-center gap-2 py-1">
                <button
                  type="button"
                  onClick={handleStartRecognition}
                  disabled={isBusyTransition}
                  className={`w-20 h-20 rounded-full flex items-center justify-center transition cursor-pointer shadow-md disabled:opacity-50 ${
                    isListening
                      ? 'bg-[#B86B4B] text-white animate-mic-pulse'
                      : 'bg-[#B49B84] text-[#3D3028] hover:bg-[#A68C74] active:scale-95'
                  }`}
                  aria-label={isListening ? '停止辨識' : '按下跟唸'}
                >
                  {isListening ? <Square className="w-7 h-7" /> : <Mic className="w-8 h-8" />}
                </button>
                <span className="text-xs text-[#78675B]">
                  {getMicStatusLabel('點擊麥克風跟唸')}
                </span>
              </div>
            )}
          </>
        )}

        {/* 播放我的發音（僅純錄音模式 / 假字模式錄完後顯示） */}
        {recordedUrl && (
          <button
            type="button"
            onClick={handlePlayMyVoice}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F3ECE2] text-[#3D3028] text-xs font-medium hover:bg-[#EAE0D2] transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            播放我的發音
          </button>
        )}

        {/* 辨識結果與回饋區 */}
        {feedback?.type === 'pass' && (
          <div className="w-full rounded-2xl bg-[#EEF6F0] border border-[#C6DFCD] p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-[#2F6842] font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{feedback.message}</span>
            </div>
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                className="w-full py-3 rounded-2xl bg-[#B49B84] text-[#3D3028] font-semibold text-sm hover:bg-[#A68C74] active:scale-[0.98] transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {hasNext ? '下一個單字' : '完成本輪練習'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {feedback?.type === 'mismatch' && (
          <div className="w-full rounded-2xl bg-[#FFF6EE] border border-[#F2D5BC] p-4 flex flex-col gap-3">
            <div className="flex items-start gap-2 text-[#9C5221]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm leading-relaxed">
                <p className="font-semibold">
                  {feedback.heardRaw
                    ? `聽起來像「${feedback.heardRaw}」`
                    : '音色還差一點點'}
                </p>
                <p className="mt-1 text-[#7A4420]">{feedback.correctionTip}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleStartRecognition}
                disabled={speechState !== 'idle'}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#B49B84] text-[#3D3028] font-semibold text-xs hover:bg-[#A68C74] transition cursor-pointer disabled:opacity-50"
              >
                再試一次
              </button>
              <button
                type="button"
                onClick={handleSelfOverridePass}
                className="flex-1 py-2.5 px-3 rounded-xl bg-white border border-[#E5D5C5] text-[#3D3028] font-medium text-xs hover:bg-[#FAF6F0] transition cursor-pointer"
              >
                我覺得我唸對了
              </button>
            </div>
          </div>
        )}

        {feedback?.type === 'error' && (
          <div className="w-full rounded-2xl bg-[#FAF6F0] border border-[#E5DDD0] p-3.5 flex flex-col gap-2.5">
            <p className="text-xs text-[#6B5A4E] leading-relaxed">{feedback.message}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleMarkPracticed}
                className="px-3.5 py-1.5 rounded-xl bg-[#F3ECE2] text-[#3D3028] text-xs font-medium hover:bg-[#EAE0D2] transition cursor-pointer"
              >
                標記已練習
              </button>
            </div>
          </div>
        )}

        {/* 假字模式底部直接提供下一個按鈕 */}
        {isNonsense && onNext && (
          <button
            type="button"
            onClick={() => {
              onPracticeMark?.(wordObj);
              onNext();
            }}
            className="w-full mt-1 py-3 rounded-2xl bg-[#B49B84] text-[#3D3028] font-semibold text-sm hover:bg-[#A68C74] active:scale-[0.98] transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {hasNext ? '下一個假字' : '完成本輪挑戰'}
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
