import { useMemo, useState } from 'react';
import { Award, RefreshCw } from 'lucide-react';
import PhonicsCard from './PhonicsCard';

export default function ReviewMode({
  levels,
  progress,
  onWordPass,
  onWordMiss,
  onWordMarkPracticed,
}) {
  const [cursor, setCursor] = useState(0);
  const [graduatedNotice, setGraduatedNotice] = useState(null);

  const wordLookup = useMemo(() => {
    const map = {};
    for (const level of levels) {
      for (const unit of level.units) {
        for (const w of unit.words || []) {
          map[w.id] = w;
        }
      }
    }
    return map;
  }, [levels]);

  const weakList = useMemo(() => {
    return Object.values(progress.weakWords || {})
      .map((entry) => ({
        ...entry,
        wordObj: wordLookup[entry.wordId],
      }))
      .filter((entry) => Boolean(entry.wordObj));
  }, [progress.weakWords, wordLookup]);

  const safeIndex = weakList.length > 0 ? cursor % weakList.length : 0;
  const activeEntry = weakList[safeIndex];

  const handlePass = (wordObj, method) => {
    const currentStreak = progress.weakWords[wordObj.id]?.correctStreak || 0;
    if (currentStreak + 1 >= 3) {
      setGraduatedNotice(`「${wordObj.word}」已連續答對 3 次，成功移出弱點區！`);
    } else {
      setGraduatedNotice(null);
    }
    onWordPass(wordObj, method);
  };

  const handleNext = () => {
    setGraduatedNotice(null);
    if (weakList.length > 1) {
      setCursor((c) => (c + 1) % weakList.length);
    }
  };

  if (weakList.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-[#EBE3D7] p-8 text-center flex flex-col items-center gap-3 shadow-[0_8px_30px_rgba(61,48,40,0.06)]">
        <div className="w-14 h-14 rounded-full bg-[#EEF6F0] text-[#2F6842] flex items-center justify-center">
          <Award className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#3D3028]">目前沒有待複習的弱點字</h2>
        <p className="text-sm text-[#78675B] leading-relaxed">
          在關卡或隨機練習中若有辨識偏差的單字，會自動收集到這裡；連續答對 3 次就會自動畢業！
        </p>
        {graduatedNotice && (
          <p className="text-xs font-medium text-[#2F6842] bg-[#EEF6F0] px-3 py-1.5 rounded-full mt-1">
            {graduatedNotice}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 弱點狀態摘要 */}
      <div className="bg-white rounded-2xl border border-[#EBE3D7] p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#3D3028]">
            <RefreshCw className="w-4 h-4 text-[#B86B4B]" />
            <span>待複習單字（{weakList.length}）</span>
          </div>
          <span className="text-xs text-[#78675B]">連續答對 3 次移出</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {weakList.map((item, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={item.wordId}
                type="button"
                onClick={() => {
                  setGraduatedNotice(null);
                  setCursor(idx);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#B49B84] text-[#3D3028] font-semibold'
                    : 'bg-[#FAF6F0] text-[#78675B] border border-[#E6DDD0] hover:bg-[#F3ECE2]'
                }`}
              >
                <span>{item.word}</span>
                <span className="text-[10px] opacity-80">{item.correctStreak}/3</span>
              </button>
            );
          })}
        </div>
      </div>

      {graduatedNotice && (
        <div className="rounded-2xl bg-[#EEF6F0] border border-[#C6DFCD] px-4 py-2.5 text-xs font-medium text-[#2F6842]">
          {graduatedNotice}
        </div>
      )}

      {activeEntry && (
        <PhonicsCard
          key={activeEntry.wordId}
          wordObj={activeEntry.wordObj}
          weakStreak={activeEntry.correctStreak}
          progressLabel={`複習 ${safeIndex + 1} / ${weakList.length}`}
          onPass={handlePass}
          onMiss={(w) => {
            setGraduatedNotice(null);
            onWordMiss(w);
          }}
          onPracticeMark={onWordMarkPracticed}
          onNext={handleNext}
          hasNext={weakList.length > 1}
        />
      )}
    </div>
  );
}
