/**
 * 人工審核過的假字拼讀白名單（已排除真實英文單字、常見縮寫與不雅字）
 * 用於「假字拼讀挑戰」模式，訓練純粹的 CVC 自然拼讀直覺。
 */
export const NONSENSE_WORDS = [
  { id: 'nw-mip', word: 'mip', onset: 'm', rime: 'ip', ipa: '/mɪp/', mouthTip: '雙唇閉合發 /m/，接短促放鬆的 /ɪ/，雙唇輕閉送氣 /p/。' },
  { id: 'nw-zog', word: 'zog', onset: 'z', rime: 'og', ipa: '/zɑɡ/', mouthTip: '牙齒微合震動聲帶發 /z/，張口發圓潤 /ɑ/，舌根輕彈 /ɡ/。' },
  { id: 'nw-tup', word: 'tup', onset: 't', rime: 'up', ipa: '/tʌp/', mouthTip: '舌尖彈上顎 /t/，下巴自然放鬆發 /ʌ/，雙唇輕閉爆破 /p/。' },
  { id: 'nw-baf', word: 'baf', onset: 'b', rime: 'af', ipa: '/bæf/', mouthTip: '雙唇發有聲 /b/，張大嘴發蝴蝶音 /æ/，上牙輕碰下唇吹氣 /f/。' },
  { id: 'nw-fep', word: 'fep', onset: 'f', rime: 'ep', ipa: '/fɛp/', mouthTip: '上牙輕碰下唇吹氣 /f/，微開一指寬發 /ɛ/，雙唇輕吐 /p/。' },
  { id: 'nw-gom', word: 'gom', onset: 'g', rime: 'om', ipa: '/ɡɑm/', mouthTip: '舌根發 /ɡ/，張大圓口 /ɑ/，最後雙唇閉合收鼻音 /m/。' },
  { id: 'nw-vop', word: 'vop', onset: 'v', rime: 'op', ipa: '/vɑp/', mouthTip: '上牙輕咬下唇震動發 /v/，張口 /ɑ/，雙唇輕閉送氣 /p/。' },
  { id: 'nw-wib', word: 'wib', onset: 'w', rime: 'ib', ipa: '/wɪb/', mouthTip: '雙唇嘟圓滑出 /w/，短促放鬆 /ɪ/，雙唇輕閉震動收尾 /b/。' },
  { id: 'nw-yeg', word: 'yeg', onset: 'y', rime: 'eg', ipa: '/jɛɡ/', mouthTip: '舌面抬起滑出 /j/，微微笑發 /ɛ/，舌根收尾 /ɡ/。' },
  { id: 'nw-zat', word: 'zat', onset: 'z', rime: 'at', ipa: '/zæt/', mouthTip: '牙齒微合震動發 /z/，大口張開 /æ/，舌尖輕吐 /t/。' },
  { id: 'nw-duf', word: 'duf', onset: 'd', rime: 'uf', ipa: '/dʌf/', mouthTip: '舌尖彈上顎震動 /d/，自然放鬆 /ʌ/，上牙輕碰下唇吹氣 /f/。' },
  { id: 'nw-hig', word: 'hig', onset: 'h', rime: 'ig', ipa: '/hɪɡ/', mouthTip: '輕輕哈氣 /h/，短促放鬆 /ɪ/，舌根收尾 /ɡ/。' },
  { id: 'nw-lof', word: 'lof', onset: 'l', rime: 'of', ipa: '/lɑf/', mouthTip: '舌尖抵上齒齦發 /l/，張口 /ɑ/，輕咬下唇吹氣 /f/。' },
  { id: 'nw-pex', word: 'pex', onset: 'p', rime: 'ex', ipa: '/pɛks/', mouthTip: '雙唇爆破 /p/，微開一指發 /ɛ/，最後快速帶出 /ks/。' },
  { id: 'nw-bep', word: 'bep', onset: 'b', rime: 'ep', ipa: '/bɛp/', mouthTip: '雙唇輕閉震動 /b/，微開一指發 /ɛ/，雙唇輕吐 /p/。' },
  { id: 'nw-dak', word: 'dak', onset: 'd', rime: 'ak', ipa: '/dæk/', mouthTip: '舌尖發有聲 /d/，張大嘴發 /æ/，舌根輕吐氣 /k/。' },
  { id: 'nw-fom', word: 'fom', onset: 'f', rime: 'om', ipa: '/fɑm/', mouthTip: '輕咬下唇吹氣 /f/，圓口 /ɑ/，雙唇閉合收鼻音 /m/。' },
  { id: 'nw-gep', word: 'gep', onset: 'g', rime: 'ep', ipa: '/ɡɛp/', mouthTip: '舌根發 /ɡ/，微開一指發 /ɛ/，雙唇爆破 /p/。' },
  { id: 'nw-hup', word: 'hup', onset: 'h', rime: 'up', ipa: '/hʌp/', mouthTip: '喉嚨哈氣 /h/，自然放鬆發 /ʌ/，雙唇輕閉吐氣 /p/。' },
  { id: 'nw-jeb', word: 'jeb', onset: 'j', rime: 'eb', ipa: '/dʒɛb/', mouthTip: '雙唇微翹發 /dʒ/，接微開 /ɛ/，雙唇輕閉震動收尾 /b/。' },
  { id: 'nw-kiv', word: 'kiv', onset: 'k', rime: 'iv', ipa: '/kɪv/', mouthTip: '舌根送氣 /k/，短促 /ɪ/，上牙輕碰下唇震動收尾 /v/。' },
  { id: 'nw-lep', word: 'lep', onset: 'l', rime: 'ep', ipa: '/lɛp/', mouthTip: '舌尖抵上顎發 /l/，微開一指發 /ɛ/，雙唇輕吐 /p/。' },
  { id: 'nw-mep', word: 'mep', onset: 'm', rime: 'ep', ipa: '/mɛp/', mouthTip: '雙唇閉合鼻音 /m/，微開一指發 /ɛ/，雙唇輕吐 /p/。' },
  { id: 'nw-niv', word: 'niv', onset: 'n', rime: 'iv', ipa: '/nɪv/', mouthTip: '舌尖頂上顎鼻音 /n/，短促 /ɪ/，上牙輕咬下唇震動 /v/。' },
  { id: 'nw-paf', word: 'paf', onset: 'p', rime: 'af', ipa: '/pæf/', mouthTip: '雙唇送氣 /p/，張大嘴 /æ/，上牙輕碰下唇吹氣 /f/。' },
  { id: 'nw-rov', word: 'rov', onset: 'r', rime: 'ov', ipa: '/rɑv/', mouthTip: '舌尖微捲不碰上顎發 /r/，張口 /ɑ/，輕咬下唇震動 /v/。' },
  { id: 'nw-tiv', word: 'tiv', onset: 't', rime: 'iv', ipa: '/tɪv/', mouthTip: '舌尖彈上顎 /t/，短促放鬆 /ɪ/，輕咬下唇震動收尾 /v/。' },
  { id: 'nw-vum', word: 'vum', onset: 'v', rime: 'um', ipa: '/vʌm/', mouthTip: '輕咬下唇震動 /v/，自然放鬆發 /ʌ/，雙唇閉合收鼻音 /m/。' },
  { id: 'nw-zup', word: 'zup', onset: 'z', rime: 'up', ipa: '/zʌp/', mouthTip: '牙齒微合震動 /z/，放鬆發 /ʌ/，雙唇輕閉送氣 /p/。' },
  { id: 'nw-yop', word: 'yop', onset: 'y', rime: 'op', ipa: '/jɑp/', mouthTip: '舌面抬起滑出 /j/，張口發圓潤 /ɑ/，雙唇輕吐 /p/。' }
];
