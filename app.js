const $ = selector => document.querySelector(selector);
const view = $('#view');
const modes = [...document.querySelectorAll('nav button')];
const paths = {
  cards:'M7 5h13v16H7z M4 17V2h13',
  quiz:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  book:'M5 3h14v18l-7-5-7 5z',
  moon:'M21 14A9 9 0 0 1 10 3 9 9 0 1 0 21 14Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  prev:'M20 12H4m7-7-7 7 7 7',next:'M4 12h16m-7-7 7 7-7 7',
  check:'M3 12l6 6L21 6',
  flip:'M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6M21 14a9 9 0 0 1-16 4l-2-3m0 6v-6h6'
};
function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('toeic700.' + key)) ?? fallback; }
  catch { $('#warning').hidden = false; return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('toeic700.' + key, JSON.stringify(value)); }
  catch { $('#warning').hidden = false; }
}
function setTheme(dark) {
  document.documentElement.classList.toggle('dark',dark);
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon');
  $('#theme').setAttribute('aria-label', dark ? '切換淺色模式' : '切換深色模式');
}
setTheme(read('dark',false) === true);
$('#theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  setTheme(dark);
  save('dark',dark);
};

let words = [], known, missed, mode = 'cards', index = 0, back = false, question;
function progress() {
  $('#known').textContent = known.size;
  $('#total').textContent = words.length;
  $('#missed').textContent = missed.size;
}
function toggle(set,id) {
  if (set.has(id)) set.delete(id);
  else set.add(id);
  save(set === known ? 'known' : 'missed',[...set]);
  progress();
}
function details(w) {
  return `<span class="details"><small lang="en">${w.word} · ${w.pos}</small>
    <strong>${w.meaning}</strong><span lang="en">${w.example}</span>
    <small>${w.exampleZh}</small><span class="tip"><b>考點提示</b>${w.tip}</span></span>`;
}
function card() {
  const w = words[index];
  const num = n => String(n).padStart(2,'0');
  view.innerHTML = `<div class="row counter">單字卡 <span><b>${num(index+1)}</b> / ${num(words.length)}</span>
    <div class="track"><i style="width:${100*(index+1)/words.length}%"></i></div></div>
    <button id="card" class="paper ${back?'back':''}">
      ${back ? details(w) : $('#art').innerHTML + `<span class="word" lang="en">${w.word}</span><span class="pos">${w.pos}</span>`}
      <span class="hint">${icon('flip')} 點擊卡片${back?'回到正面':'查看解釋'}</span>
    </button>
    <div class="actions">
      <button id="prev">${icon('prev')}上一張</button>
      <button id="mark" class="${known.has(w.id)?'correct':'primary'}" aria-pressed="${known.has(w.id)}">${icon('check')}${known.has(w.id)?'已熟記':'標記熟記'}</button>
      <button id="add" class="errorBtn" ${missed.has(w.id)?'disabled':''}>${icon('book')}${missed.has(w.id)?'已加入錯題本':'加入錯題本'}</button>
      <button id="next">下一張${icon('next')}</button>
    </div><div class="shortcuts"><kbd>←</kbd><kbd>→</kbd> 切換單字 <kbd>Space</kbd> 翻牌</div>`;
  $('#card').onclick = () => { back = !back; card(); $('#card').classList.add('turn'); $('#card').focus({preventScroll:true}); };
  $('#prev').onclick = () => move(-1);
  $('#next').onclick = () => move(1);
  $('#mark').onclick = () => { toggle(known,w.id); card(); $('#mark').focus({preventScroll:true}); };
  $('#add').onclick = () => { toggle(missed,w.id); card(); };
}
function move(step) {
  index = (index + step + words.length) % words.length;
  back = false;
  card();
}
document.addEventListener('keydown', e => {
  if (!$('#card') || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    move(e.key === 'ArrowLeft' ? -1 : 1);
  } else if (e.code === 'Space' && (e.target === document.body || e.target === $('#card'))) {
    e.preventDefault();
    if (!e.repeat) $('#card').click();
  }
});
function shuffled(items) {
  const a = [...items];
  for (let i=a.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}
function mistakes() {
  return words.filter(w => missed.has(w.id));
}
function book() {
  view.innerHTML = `<div class="row"><h2>錯題本（${missed.size}）</h2>
    ${missed.size?'<button class="primary" id="review">只考錯題</button>':''}</div>` +
    (missed.size ? mistakes().map(w => `<div class="entry"><span><b lang="en">${w.word}</b><small>${w.pos}</small></span>${w.meaning}</div>`).join('') :
    '<div class="panel">目前沒有錯題。抽考答錯的單字會自動加入這裡。</div>');
  if (missed.size) $('#review').onclick = () => switchMode('review');
}
function quiz() {
  const review = mode === 'review';
  const pool = review ? mistakes() : words;
  if (!pool.length) return switchMode('book');
  question = shuffled(pool.length > 1 ? pool.filter(w => w !== question) : pool)[0];
  const other = new Set(words.map(w => w.meaning));
  other.delete(question.meaning);
  const choices = shuffled([question.meaning,...shuffled(other).slice(0,3)]);
  view.innerHTML = `<div class="row"><h2>${review?'只考錯題':'隨機抽考'}</h2>
    ${review?'<button id="return">返回錯題本</button>':''}</div>
    <div class="panel"><span class="word" lang="en">${question.word}</span> <i>${question.pos}</i>
    <div>請選出正確的中文解釋</div><div class="options">
    ${choices.map((c,i) => `<button><b>${'ABCD'[i]}</b>${c}</button>`).join('')}
    </div><div id="result"></div></div>`;
  if (review) $('#return').onclick = () => switchMode('book');
  const buttons = [...view.querySelectorAll('.options button')];
  buttons.forEach((btn,i) => btn.onclick = () => {
    const ok = choices[i] === question.meaning;
    buttons.forEach((b,j) => {
      b.disabled = true;
      if (choices[j] === question.meaning) b.className = 'correct';
    });
    if (!ok) {
      btn.className = 'wrong';
      if (!missed.has(question.id)) toggle(missed,question.id);
    }
    $('#result').innerHTML = `<div class="feedback">
      <b class="${ok?'good':'bad'}">${ok?'答對了！':'答錯了，已加入錯題本。正確答案如下'}</b>
      ${details(question)}<div class="row">
      ${review && ok?'<button id="remove">移出錯題本</button>':''}
      <button class="primary" id="again">下一題 ${icon('next')}</button></div></div>`;
    if ($('#remove')) $('#remove').onclick = () => {
      toggle(missed,question.id);
      $('#remove').disabled = true;
      $('#remove').textContent = '已移出';
      if (!missed.size) $('#again').textContent = '完成複習';
    };
    $('#again').onclick = quiz;
    $('#result').scrollIntoView({block:'nearest'});
  });
}
function switchMode(next) {
  mode = next;
  modes.forEach(b => b.setAttribute('aria-pressed',b.dataset.mode === (next==='review'?'book':next)));
  if (mode === 'cards') card();
  else if (mode === 'book') book();
  else quiz();
}
const fields = ['word','pos','meaning','example','exampleZh','tip'];
async function init() {
  for (const b of modes) {
    b.disabled = true;
    b.innerHTML = icon(b.dataset.mode) + b.textContent;
  }
  try {
    const response = await fetch('./words.json');
    if (!response.ok) throw Error('HTTP ' + response.status);
    const data = await response.json();
    const ids = new Set();
    for (const w of data) {
      if (!(Number.isSafeInteger(w.id) || (typeof w.id === 'string' && w.id.trim())) ||
          ids.has(w.id) || fields.some(k => typeof w[k] !== 'string' || !w[k].trim()))
        throw Error('請檢查欄位與單字編號');
      ids.add(w.id);
      for (const k of fields) w[k] = w[k].trim().replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    }
    if (new Set(data.map(w => w.meaning)).size < 4) throw Error('至少需要四種不同中文解釋');
    words = data;
    const restore = key => {
      const list = read(key,[]);
      return new Set(Array.isArray(list) ? list.filter(id => ids.has(id)) : []);
    };
    known = restore('known');
    missed = restore('missed');
    progress();
    modes.forEach(b => { b.disabled = false; b.onclick = () => switchMode(b.dataset.mode); });
    switchMode('cards');
  } catch (err) {
    view.textContent = '無法載入單字。請透過 HTTP 開啟網頁，並檢查 words.json。' + err.message;
  }
}
init();