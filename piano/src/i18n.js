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
  'level.1': ['One octave, any tempo, hands separately or together.', '一个八度，速度不限，分手或合手。'],
  'level.2': ['Two octaves in eighth notes at ♩ = 72, hands separately or together.', '两个八度，八分音符，♩ = 72，分手或合手。'],
  'level.3': ['Three octaves in triplets at ♩ = 72, hands together.', '三个八度，三连音，♩ = 72，合手。'],
  'level.5': ['Four octaves in sixteenth notes from ♩ = 92, hands together.', '四个八度，十六分音符，♩ = 92 起，合手。'],
  'level.note': [
    'NYSSMA asks for major scales, from memory. How many to prepare depends on the level and the Manual’s edition, so check with your teacher.',
    'NYSSMA 要求背奏大调音阶。需要准备几个，视级别和手册版本而定，请向老师确认。',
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
    'This is the usual textbook fingering. If your teacher has marked a different one, use theirs.',
    '这是教材上常用的指法。如果老师标了别的指法，以老师的为准。',
  ],
  'sight.title': ['Sight reading', '视奏'],
  'sight.lead': [
    'Eight bars you have never seen. Look it over, find the hand positions, then play without stopping.',
    '八小节全新的乐谱。先看一遍，找好手位，然后不停顿地弹完。',
  ],
  'sight.new': ['New passage', '换一段'],
  'sight.1': ['One hand at a time, each in a five-finger position.', '每次只用一只手，保持五指位置。'],
  'sight.2': ['Hands together in five-finger positions, left hand holding.', '合手，五指位置，左手弹长音。'],
  'sight.3': ['Both hands move about, two-note chords, dotted rhythms, rests.', '双手开始移动，出现双音、附点节奏和休止符。'],
  'sight.4': ['Broken chords in the left hand, 6/8, and accidentals.', '左手分解和弦，6/8 拍，临时升降号。'],
  'sight.5': ['Alberti bass and full chords under sixteenth notes.', '左手阿尔贝蒂低音与三和弦，右手十六分音符。'],
  'sight.6': ['Thirds and sixths in the right hand, triplets, syncopation, harder keys.', '右手三度和六度，三连音，切分节奏，更难的调。'],
  'sight.note': [
    'Levels I–VI are Scale Studio’s own steps, arranged in the usual piano order. They are not the NYSSMA Manual’s sight-reading table.',
    '第一到六级是 Scale Studio 按常见钢琴学习顺序自行安排的，并非 NYSSMA 手册中的视奏标准表。',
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
