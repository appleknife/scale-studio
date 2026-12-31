// i18n.js — every word on the page, in English and Chinese.

const WORDS = {
  'app.sub': ['Scales & sight reading', '音阶与视奏'],
  'nav.scales': ['Scales', '音阶'],
  'nav.sight': ['Sight reading', '视奏'],
  'theme.dark': ['Dark', '深色'],
  'theme.light': ['Light', '浅色'],
  'scales.title': ['Which scale today?', '今天练哪个音阶？'],
  'scales.lead': [
    'Pick a key. You get both hands on the grand staff with the fingering, and a piano to hear it on or play along with.',
    '选一个调。大谱表上会显示双手的音符和指法，可以先听钢琴示范，也可以跟着节拍一起弹。',
  ],
  level: ['Level', '级别'],
  'level.1': ['Three major scales of your choice. One octave, any tempo, hands separately or together.', '自选三个大调音阶。一个八度，速度不限，分手或合手。'],
  'level.2': ['Three major scales of your choice. Two octaves at ♩ = 72, hands separately or together.', '自选三个大调音阶。两个八度，♩ = 72，分手或合手。'],
  'level.3': ['Prepare seven major scales; the judge picks three. Three octaves in duplet or triplet eighths at ♩ = 72, hands together.', '准备七个大调音阶，评委抽三个。三个八度，八分音符（二连或三连），♩ = 72，合手。'],
  'level.5': ['Prepare all fifteen major scales; the judge picks three. Four octaves in sixteenth notes at ♩ = 92–112, hands together.', '准备全部十五个大调音阶，评委抽三个。四个八度，十六分音符，♩ = 92–112，合手。'],
  'level.note': [
    'From the NYSSMA Manual. Scales are played from memory with no visual aid, up and down, hands in parallel motion.',
    '依据 NYSSMA 手册。音阶须背奏，不得看谱或提示，上行加下行，双手同向。',
  ],
  'level.minor': [
    'NYSSMA asks piano students for major scales only. The minors are here for your own practice.',
    'NYSSMA 钢琴只考大调音阶。小调供自己练习。',
  ],
  major: ['Major', '大调'],
  minor: ['Minor', '小调'],
  natural: ['Natural', '自然'],
  harmonic: ['Harmonic', '和声'],
  melodic: ['Melodic', '旋律'],
  'title.major': ['{k} major', '{k} 大调'],
  'title.natural': ['{k} natural minor', '{k} 自然小调'],
  'title.harmonic': ['{k} harmonic minor', '{k} 和声小调'],
  'title.melodic': ['{k} melodic minor', '{k} 旋律小调'],
  'sig.0': ['no sharps or flats', '无升降号'],
  'sig.sharp': ['{n} sharp', '{n} 个升号'],
  'sig.sharps': ['{n} sharps', '{n} 个升号'],
  'sig.flat': ['{n} flat', '{n} 个降号'],
  'sig.flats': ['{n} flats', '{n} 个降号'],
  'all.scales': ['All scales', '全部音阶'],
  spelling: ['Write it as {k}', '改写为 {k}'],
  octaves: ['Octaves', '八度'],
  hands: ['Hands', '手'],
  both: ['Both', '双手'],
  rh: ['Right', '右手'],
  lh: ['Left', '左手'],
  motion: ['Motion', '方向'],
  parallel: ['Parallel', '同向'],
  contrary: ['Contrary', '反向'],
  form: ['Form', '形式'],
  rhythm: ['Rhythm', '节奏'],
  triplet: ['Triplets', '三连音'],
  duplet: ['Duplets', '二连音'],
  fingers: ['Fingering', '指法'],
  tempo: ['Tempo', '速度'],
  slower: ['Slower', '慢一点'],
  faster: ['Faster', '快一点'],
  volume: ['Volume', '音量'],
  hear: ['Hear it', '听示范'],
  'hear.from': ['Hear from bar {n}', '从第 {n} 小节听'],
  along: ['Play along', '跟节拍弹'],
  'along.from': ['Play along from bar {n}', '从第 {n} 小节跟弹'],
  stop: ['Stop', '停止'],
  loading: ['Getting the piano ready…', '正在准备钢琴…'],
  counting: ['Count in…', '预备拍…'],
  'along.help': [
    'Play along counts you in for one bar, then keeps the beat and moves the line while you play. Tap a bar to start from there.',
    '“跟节拍弹”会先数一小节预备拍，然后打拍子并移动指示线，由你来弹。点一个小节可以从那里开始。',
  ],
  'fingers.help': [
    'This is the usual textbook fingering. NYSSMA requires standard, traditional fingering such as Hanon’s, so if your Hanon book shows something different, follow the book.',
    '这是教材上常用的指法。NYSSMA 要求使用标准传统指法（如哈农），如果与你的哈农教材不同，以教材为准。',
  ],
  'sight.title': ['Sight reading', '视奏'],
  'sight.lead': [
    'Eight bars you have never seen. Look it over, find the hand positions, then play without stopping.',
    '八小节全新的乐谱。先看一遍，找好手位，然后不停顿地弹完。',
  ],
  'sight.new': ['New passage', '换一段'],
  'sight.1': ['C and G. One hand at a time in five-finger patterns, seconds and thirds.', 'C、G 大调。每次一只手，五指位置，二度和三度。'],
  'sight.2': ['Adds F, 3/4, fourths and fifths. Hands together, one hand easier.', '增加 F 大调、3/4 拍、四度和五度。合手，其中一只手较简单。'],
  'sight.3': ['Adds B♭ and D, simple chords, slurs, eighth rests, p and f.', '增加降 B、D 大调，简单和弦，连线，八分休止符，p 和 f。'],
  'sight.4': ['Adds E♭, 6/8, two-note chords, ties, passing accidentals.', '增加降 E 大调、6/8 拍、双音、延音线和经过性临时记号。'],
  'sight.5': ['Adds A, three-note chords, dotted quarters, staccato, crescendos and ritards.', '增加 A 大调、三音和弦、附点四分音符、断奏、渐强渐弱和渐慢。'],
  'sight.6': ['Adds E and A♭, 5/4, 7/4 and changing meters, sixteenths, triplets, arpeggios, two-part counterpoint.', '增加 E、降 A 大调，5/4、7/4 和变换拍子，十六分音符，三连音，琶音，二声部对位。'],
  'sight.note': [
    'Keys, meters, tempos, rhythms, rests and markings follow the NYSSMA Manual’s piano sight-reading table. The passages are written by the app.',
    '调性、拍号、速度、节奏、休止符和表情记号依据 NYSSMA 手册的钢琴视奏标准表，乐谱由本应用生成。',
  ],
  speed: ['Speed', '速度'],
  full: ['As marked', '原速'],
  'aria.score': ['Music: {t}', '乐谱：{t}'],
  'aria.keys': ['Keyboard showing the keys of {t}', '键盘图：{t}'],
  'foot.private': ['Nothing is recorded or uploaded.', '不录音，不上传。'],
  'foot.credits': ['Piano sound and credits', '钢琴音源与致谢'],
};

let lang = 'en';
export function initLang() {
  try {
    lang = localStorage.getItem('pianoStudio.lang') === 'zh' ? 'zh' : 'en';
  } catch {
    /* private mode: English */
  }
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
}
export const getLang = () => lang;
export function setLang(next) {
  lang = next;
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  try {
    localStorage.setItem('pianoStudio.lang', lang);
  } catch {
    /* it lasts as long as the page */
  }
}

export function t(id, vars = {}) {
  const entry = WORDS[id];
  if (!entry) throw new Error('no words for ' + id);
  return entry[lang === 'zh' ? 1 : 0].replace(/\{(\w+)\}/g, (_, k) => vars[k]);
}
