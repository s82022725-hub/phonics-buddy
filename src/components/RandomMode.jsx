import { useMemo, useState } from 'react';
import { Shuffle, Sparkles, RotateCcw } from 'lucide-react';
import PhonicsCard from './PhonicsCard';
import { NONSENSE_WORDS } from '../data/nonsenseWords';
import { isUnitUnlocked } from '../utils/storage';

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickSessionQuestions(pool, count = 10) {
  if (!pool || pool.length === 0) return [];
  const result = [];
  while (result.length < count) {
    const batch = shuffleArray(pool);
    for (const item of batch) {
      if (result.length >= count) break;
      result.push(item);
    }
  }
  return result;
}

export default function RandomMode({
  levels,
  progress,
  onWordPass,
  onWordMiss,
  onWordMarkPracticed,
  onNonsensePractice,
}) {
  const [isNonsenseMode, setIsNonsenseMode] = useState(false);
  const [roundSeed, setRoundSeed] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);

  const unlockedPool = useMemo(() => {
    const pool = [];
    for (const level of levels) {
      for (const unit of level.units) {
        if (isUnitUnlocked(unit, level.units, progress.completedUnits)) {
          pool.push(...(unit.words || []));
        }
      }
    }
    return pool;
  }, [levels, progress.completedUnits]);

  const questions = useMemo(() => {
    const source = isNonsenseMode ? NONSENSE_WORDS : unlockedPool;
    return pickSessionQuestions(source, 10);
    // roundSeed 刻意作為重新抽題的觸發依賴
  }, [isNonsenseMode, unlockedPool, roundSeed]);

  const handleToggleMode = (nextNonsense) => {
    setIsNonsenseMode(nextNonsense);
    setCurrentIndex(0);
    setSessionDone(false);
    setRoundSeed((s) => s + 1);
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSessionDone(false);
    setRoundSeed((s) => s + 1);
  };

  const currentWord = questions[currentIndex];
  const hasNext = currentIndex < questions.length - 1;

  const handleNext = () => {
    if (hasNext) {
      setCurrentIndex((i) => i + 1);
    } else {
      setSessionDone(true);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 模式切換開關 */}
      <div className="bg-white rounded-2xl border border-[#EBE3D7] p-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleToggleMode(false)}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            !isNonsenseMode
              ? 'bg-[#B49B84] text-[#3D3028] shadow-sm'
              : 'text-[#78675B] hover:bg-[#FAF6F0]'
          }`}
        >
          <Shuffle className="w-3.5 h-3.5" />
          已解鎖隨機 10 題
        </button>
        <button
          type="button"
          onClick={() => handleToggleMode(true)}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            isNonsenseMode
              ? 'bg-[#B49B84] text-[#3D3028] shadow-sm'
              : 'text-[#78675B] hover:bg-[#FAF6F0]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          假字拼讀挑戰
        </button>
      </div>

      {sessionDone ? (
        <div className="bg-white rounded-3xl border border-[#EBE3D7] p-7 text-center flex flex-col items-center gap-4 shadow-[0_8px_30px_rgba(61,48,40,0.06)]">
          <div className="w-14 h-14 rounded-full bg-[#F3ECE2] text-[#3D3028] flex items-center justify-center">
            <Sparkles className="w-7 h-7 text-[#B49B84]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#3D3028]">
              {isNonsenseMode ? '假字拼讀挑戰完成！' : '10 題隨機練習完成！'}
            </h2>
            <p className="text-sm text-[#78675B] mt-1">
              每天保持 5 分鐘拼讀，對字母與發音的直覺會越來越快。
            </p>
          </div>
          <button
            type="button"
            onClick={handleRestart}
            className="w-full py-3 rounded-2xl bg-[#B49B84] text-[#3D3028] font-semibold text-sm hover:bg-[#A68C74] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            再抽 10 題練習
          </button>
        </div>
      ) : currentWord ? (
        <PhonicsCard
          key={`${roundSeed}-${currentIndex}-${currentWord.id}`}
          wordObj={currentWord}
          isNonsense={isNonsenseMode}
          weakStreak={
            !isNonsenseMode && progress.weakWords[currentWord.id]
              ? progress.weakWords[currentWord.id].correctStreak
              : null
          }
          progressLabel={`第 ${currentIndex + 1} / ${questions.length} 題`}
          onPass={onWordPass}
          onMiss={onWordMiss}
          onPracticeMark={isNonsenseMode ? onNonsensePractice : onWordMarkPracticed}
          onNext={handleNext}
          hasNext={hasNext}
        />
      ) : (
        <div className="bg-white rounded-3xl border border-[#EBE3D7] p-6 text-center text-sm text-[#78675B]">
          目前沒有可用的練習單字。
        </div>
      )}
    </div>
  );
}
