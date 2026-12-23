import { useState } from 'react';
import { Play, CheckCircle2, ArrowLeft, Volume2 } from 'lucide-react';

const ONSET_ITEMS = [
  { letter: 'b', ipa: '/b/', words: ['bat', 'ban'], duration: '0.515s', size: '9,239 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'c', ipa: '/k/', words: ['cat'], duration: '0.210s', size: '4,641 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'f', ipa: '/f/', words: ['fat'], duration: '0.166s', size: '3,805 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'h', ipa: '/h/', words: ['hen'], duration: '0.301s', size: '5,895 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'm', ipa: '/m/', words: ['man', 'men'], duration: '0.670s', size: '11,746 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'n', ipa: '/n/', words: ['net'], duration: '0.554s', size: '10,075 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'p', ipa: '/p/', words: ['pan', 'pet', 'pen'], duration: '0.239s', size: '5,059 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'r', ipa: '/r/', words: ['ran'], duration: '0.551s', size: '10,075 B', isPlaceholder: false, source: 'Wikimedia Commons · Erutuon (CC BY-SA 3.0)' },
  { letter: 't', ipa: '/t/', words: ['ten'], duration: '0.178s', size: '3,805 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
  { letter: 'w', ipa: '/w/', words: ['wet'], duration: '0.321s', size: '6,313 B', isPlaceholder: false, source: 'Wikimedia Commons · Peter Isotalo (CC BY-SA 3.0)' },
];

export default function AudioAuditionPage({ onBack }) {
  const [playingLetter, setPlayingLetter] = useState(null);
  const [playStatus, setPlayStatus] = useState({});

  const handlePlay = (letter) => {
    const url = `/audio/onsets/${letter}.mp3`;
    setPlayingLetter(letter);
    const audio = new Audio(url);
    audio.onended = () => {
      setPlayingLetter(null);
      setPlayStatus((prev) => ({ ...prev, [letter]: 'played' }));
    };
    audio.onerror = () => {
      setPlayingLetter(null);
      setPlayStatus((prev) => ({ ...prev, [letter]: 'error' }));
    };
    audio.play().catch(() => {
      setPlayingLetter(null);
      setPlayStatus((prev) => ({ ...prev, [letter]: 'error' }));
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#78675B] hover:text-[#3D3028] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          返回練習
        </button>
        <span className="text-xs font-semibold text-[#3D3028] bg-[#F3ECE2] px-3 py-1 rounded-full">
          Day 1~2 子音試聽頁 (10/10)
        </span>
      </div>

      <div className="bg-white rounded-3xl border border-[#EBE3D7] p-4 text-xs text-[#78675B] leading-relaxed">
        以下 10 個子音音檔皆已處理完成（真人錄音、非暫代）。請逐一點擊「試聽」確認實際發音是否自然、清楚。
      </div>

      <div className="flex flex-col gap-2.5">
        {ONSET_ITEMS.map((item) => {
          const isPlaying = playingLetter === item.letter;
          const result = playStatus[item.letter];
          return (
            <div
              key={item.letter}
              className="bg-white rounded-2xl border border-[#EBE3D7] p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#F8EDE7] text-[#B86B4B] font-bold text-xl flex items-center justify-center shrink-0">
                  {item.letter}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-[#3D3028]">
                      {item.ipa}
                    </span>
                    <span className="text-xs text-[#78675B]">
                      對應單字：{item.words.join(', ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#78675B] flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[#2F6842]">
                      <CheckCircle2 className="w-3 h-3" />
                      {item.duration} · {item.size}
                    </span>
                    <span>·</span>
                    <span>{item.isPlaceholder ? '暫代' : '真人'}</span>
                  </div>
                  <p className="text-[10px] text-[#9A897B] truncate mt-0.5">{item.source}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handlePlay(item.letter)}
                className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer bg-[#B49B84] text-[#3D3028] hover:bg-[#A68C74]"
              >
                {isPlaying ? <Volume2 className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {isPlaying ? '播放中' : result === 'error' ? '載入失敗' : '試聽'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
