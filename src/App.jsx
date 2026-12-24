import { useState } from 'react';
import { Map as MapIcon, Shuffle, RotateCcw, Flame, Headphones } from 'lucide-react';
import phonicsData from './data/phonicsData.json';
import MapMode from './components/MapMode';
import RandomMode from './components/RandomMode';
import ReviewMode from './components/ReviewMode';
import AudioAuditionPage from './components/AudioAuditionPage';
import {
  loadProgress,
  getEffectiveStreak,
  recordWordSuccess,
  recordWordMiss,
  recordDailyPracticeOnly,
} from './utils/storage';

const TABS = [
  { id: 'map', label: '關卡地圖', icon: MapIcon },
  { id: 'random', label: '隨機練習', icon: Shuffle },
  { id: 'review', label: '弱點複習', icon: RotateCcw },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('map');
  const [showAudition, setShowAudition] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.search.includes('audition=1') || window.location.hash === '#audition';
  });
  const [progress, setProgress] = useState(() => loadProgress());

  const levels = phonicsData.levels;
  const streakDays = getEffectiveStreak(progress);
  const weakCount = Object.keys(progress.weakWords || {}).length;

  const handleWordPass = (wordObj) => {
    const updated = recordWordSuccess({
      wordObj,
      status: 'passed',
      levels,
    });
    setProgress(updated);
  };

  const handleWordMarkPracticed = (wordObj) => {
    const updated = recordWordSuccess({
      wordObj,
      status: 'practiced',
      levels,
    });
    setProgress(updated);
  };

  const handleWordMiss = (wordObj) => {
    const updated = recordWordMiss({ wordObj });
    setProgress(updated);
  };

  const handleNonsensePractice = () => {
    const updated = recordDailyPracticeOnly();
    setProgress(updated);
  };

  return (
    <div className="min-h-dvh bg-[#FAF6F0] text-[#3D3028] flex flex-col">
      {/* 頂部極簡標題列 */}
      <header className="sticky top-0 z-20 bg-[#FAF6F0]/90 backdrop-blur-md border-b border-[#EDE5D9]">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#B49B84] text-[#3D3028] font-bold text-sm flex items-center justify-center shadow-xs">
              P
            </span>
            <h1 className="text-base font-bold tracking-tight text-[#3D3028]">
              Phonics Buddy
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAudition((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                showAudition
                  ? 'bg-[#B49B84] text-[#3D3028]'
                  : 'bg-[#F3ECE2] text-[#78675B] hover:text-[#3D3028]'
              }`}
              title="試聽 10 個子音音檔"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>音檔試聽</span>
            </button>
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3ECE2] text-xs font-semibold text-[#3D3028]"
              title="依裝置當地日期計算連續練習天數"
            >
              <Flame className={`w-3.5 h-3.5 ${streakDays > 0 ? 'text-[#B86B4B]' : 'text-[#9A897B]'}`} />
              <span>連續 {streakDays} 天</span>
            </div>
          </div>
        </div>
      </header>

      {/* 主內容區 */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 pt-5 pb-24">
        {showAudition ? (
          <AudioAuditionPage onBack={() => setShowAudition(false)} />
        ) : (
          <>
            {activeTab === 'map' && (
              <MapMode
                levels={levels}
                progress={progress}
                onWordPass={handleWordPass}
                onWordMiss={handleWordMiss}
                onWordMarkPracticed={handleWordMarkPracticed}
              />
            )}

            {activeTab === 'random' && (
              <RandomMode
                levels={levels}
                progress={progress}
                onWordPass={handleWordPass}
                onWordMiss={handleWordMiss}
                onWordMarkPracticed={handleWordMarkPracticed}
                onNonsensePractice={handleNonsensePractice}
              />
            )}

            {activeTab === 'review' && (
              <ReviewMode
                levels={levels}
                progress={progress}
                onWordPass={handleWordPass}
                onWordMiss={handleWordMiss}
                onWordMarkPracticed={handleWordMarkPracticed}
              />
            )}
          </>
        )}

        <footer className="mt-8 pt-4 border-t border-[#EDE5D9] text-center text-[11px] text-[#9A897B]">
          Phonics sounds:{' '}
          <a
            href="https://phonicademy.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[#3D3028]"
          >
            Phonicademy (phonicademy.com)
          </a>
        </footer>
      </main>

      {/* 底部極簡導覽列 */}
      <nav
        aria-label="主導覽"
        className="fixed bottom-0 inset-x-0 z-20 bg-[#FAF6F0]/95 backdrop-blur-md border-t border-[#EDE5D9]"
      >
        <div className="max-w-md mx-auto px-3 h-16 flex items-center justify-around gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setShowAudition(false);
                  setActiveTab(tab.id);
                }}
                className={`relative flex-1 py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-[#B49B84] text-[#3D3028] font-semibold shadow-xs'
                    : 'text-[#78675B] hover:bg-[#F3ECE2]/70'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {tab.id === 'review' && weakCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#B86B4B] text-white text-[10px] font-bold flex items-center justify-center">
                      {weakCount}
                    </span>
                  )}
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
