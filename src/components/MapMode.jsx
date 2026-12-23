import { useState } from 'react';
import { Lock, CheckCircle2, ChevronLeft, Sparkles, BookOpen } from 'lucide-react';
import PhonicsCard from './PhonicsCard';
import { isUnitUnlocked } from '../utils/storage';

export default function MapMode({
  levels,
  progress,
  onWordPass,
  onWordMiss,
  onWordMarkPracticed,
}) {
  const [activeUnit, setActiveUnit] = useState(null);
  const [wordIndex, setWordIndex] = useState(0);
  const [unitFinished, setUnitFinished] = useState(false);

  const handleOpenUnit = (unit) => {
    setActiveUnit(unit);
    setWordIndex(0);
    setUnitFinished(false);
  };

  if (activeUnit) {
    const words = activeUnit.words || [];
    const currentWord = words[wordIndex];
    const hasNext = wordIndex < words.length - 1;

    const handleNext = () => {
      if (hasNext) {
        setWordIndex((i) => i + 1);
      } else {
        setUnitFinished(true);
      }
    };

    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveUnit(null)}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#78675B] hover:text-[#3D3028] transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            返回關卡地圖
          </button>
          <span className="text-sm font-semibold text-[#3D3028]">{activeUnit.title}</span>
        </div>

        {/* 單元進度點 */}
        <div className="flex items-center justify-center gap-2">
          {words.map((w, idx) => {
            const rec = progress.wordRecords[w.id];
            const isDone = rec && (rec.status === 'passed' || rec.status === 'practiced');
            const isCurrent = idx === wordIndex && !unitFinished;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  setUnitFinished(false);
                  setWordIndex(idx);
                }}
                aria-label={`跳至第 ${idx + 1} 個單字 ${w.word}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  isCurrent
                    ? 'w-7 bg-[#3D3028]'
                    : isDone
                    ? 'w-2.5 bg-[#B49B84]'
                    : 'w-2.5 bg-[#E4DBD0]'
                }`}
              />
            );
          })}
        </div>

        {unitFinished ? (
          <div className="bg-white rounded-3xl border border-[#EBE3D7] p-7 text-center flex flex-col items-center gap-4 shadow-[0_8px_30px_rgba(61,48,40,0.06)]">
            <div className="w-14 h-14 rounded-full bg-[#EEF6F0] text-[#2F6842] flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#3D3028]">
                {activeUnit.title} 練習完成！
              </h2>
              <p className="text-sm text-[#78675B] mt-1">
                單元內每個字都已完成練習，下一關已為您解鎖（或可隨時回來複習）。
              </p>
            </div>
            <div className="flex gap-3 w-full pt-2">
              <button
                type="button"
                onClick={() => {
                  setUnitFinished(false);
                  setWordIndex(0);
                }}
                className="flex-1 py-3 rounded-2xl bg-[#F3ECE2] text-[#3D3028] text-sm font-medium hover:bg-[#EAE0D2] transition cursor-pointer"
              >
                再練一次
              </button>
              <button
                type="button"
                onClick={() => setActiveUnit(null)}
                className="flex-1 py-3 rounded-2xl bg-[#B49B84] text-[#3D3028] text-sm font-semibold hover:bg-[#A68C74] transition cursor-pointer"
              >
                回到地圖
              </button>
            </div>
          </div>
        ) : currentWord ? (
          <PhonicsCard
            wordObj={currentWord}
            weakStreak={
              progress.weakWords[currentWord.id]
                ? progress.weakWords[currentWord.id].correctStreak
                : null
            }
            progressLabel={`${wordIndex + 1} / ${words.length}`}
            onPass={onWordPass}
            onMiss={onWordMiss}
            onPracticeMark={onWordMarkPracticed}
            onNext={handleNext}
            hasNext={hasNext}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {levels.map((level) => (
        <section key={level.id} className="flex flex-col gap-3">
          <div className="px-1">
            <h2 className="text-lg font-bold text-[#3D3028]">{level.title}</h2>
            <p className="text-xs text-[#78675B] mt-0.5">{level.subtitle}</p>
          </div>

          <div className="flex flex-col gap-3">
            {level.units.map((unit) => {
              const unlocked = isUnitUnlocked(unit, level.units, progress.completedUnits);
              const isCompleted = progress.completedUnits.includes(unit.id);
              const words = unit.words || [];
              const completedCount = words.filter((w) => {
                const rec = progress.wordRecords[w.id];
                return rec && (rec.status === 'passed' || rec.status === 'practiced');
              }).length;

              return (
                <div
                  key={unit.id}
                  className={`rounded-3xl border p-4 sm:p-5 transition ${
                    unit.comingSoon
                      ? 'bg-[#F7F2EA]/70 border-[#EAE2D6] opacity-75'
                      : unlocked
                      ? 'bg-white border-[#EBE3D7] shadow-[0_4px_20px_rgba(61,48,40,0.04)]'
                      : 'bg-[#F6F0E7] border-[#E8DFD2] opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-[#3D3028]">{unit.title}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#FAF6F0] border border-[#E6DDD0] text-[#78675B]">
                          {unit.focus}
                        </span>
                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#EEF6F0] text-[#2F6842] font-medium">
                            <CheckCircle2 className="w-3 h-3" />
                            已完成
                          </span>
                        )}
                        {unit.comingSoon && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#EFE7DA] text-[#78675B]">
                            即將解鎖
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#78675B] mt-1.5 leading-relaxed">
                        {unit.description}
                      </p>

                      {/* 進度點（僅顯示有單字的單元） */}
                      {words.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-3">
                          {words.map((w) => {
                            const rec = progress.wordRecords[w.id];
                            const done = rec && (rec.status === 'passed' || rec.status === 'practiced');
                            return (
                              <span
                                key={w.id}
                                title={w.word}
                                className={`w-2.5 h-2.5 rounded-full ${
                                  done ? 'bg-[#B49B84]' : 'bg-[#E5DDD0]'
                                }`}
                              />
                            );
                          })}
                          <span className="text-[11px] text-[#78675B] ml-1.5">
                            {completedCount}/{words.length}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 self-center">
                      {unit.comingSoon ? (
                        <div className="w-10 h-10 rounded-2xl bg-[#EFE7DA] text-[#9A897B] flex items-center justify-center">
                          <Lock className="w-4 h-4" />
                        </div>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleOpenUnit(unit)}
                          className="px-4 py-2.5 rounded-2xl bg-[#B49B84] text-[#3D3028] text-xs font-semibold hover:bg-[#A68C74] active:scale-[0.98] transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          {isCompleted ? '複習' : '開始'}
                        </button>
                      ) : (
                        <div className="px-3 py-2 rounded-2xl bg-[#EAE2D6] text-[#78675B] text-[11px] flex items-center gap-1">
                          <Lock className="w-3.5 h-3.5" />
                          待解鎖
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
