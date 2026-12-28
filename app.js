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
  try { localStorage.setItem('toeic700.' + key, JSON.stringify(value)); return true; }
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
let currentSpeech;
function stopSpeech() {
  if (!currentSpeech) return;
  currentSpeech = null;
  window.speechSynthesis?.cancel();
}
function bindPronunciation(word) {
  const button = $('#pronounce');
  const message = $('#speechMessage');
  const synth = window.speechSynthesis;
  button.setAttribute('aria-label', '播放英文發音 ' + word);
  button.onclick = () => {
    message.textContent = '';
    if (!synth || !window.SpeechSynthesisUtterance) {
      message.textContent = '此瀏覽器不支援語音朗讀，請換用其他瀏覽器。';
      return;
    }
    stopSpeech();
    const speech = new SpeechSynthesisUtterance(word);
    currentSpeech = speech;
    speech.lang = 'en-US';
    speech.rate = 0.9;
    const finish = failed => {
      if (currentSpeech !== speech) return;
      currentSpeech = null;
      button.classList.remove('playing');
      if (failed) message.textContent = '無法播放，請確認裝置有可用的英文語音，或換用其他瀏覽器。';
    };
    speech.onend = () => finish(false);
    speech.onerror = () => finish(true);
    try {
      const voices = synth.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang));
      const voice = voices.find(v => /^en[-_]US$/i.test(v.lang)) || voices[0];
      if (voice) {
        speech.voice = voice;
        speech.lang = voice.lang;
      }
      button.classList.add('playing');
      synth.speak(speech);
    } catch { finish(true); }
  };
}
window.addEventListener('pagehide', stopSpeech);

function card() {
  stopSpeech();
  const w = words[index];
  const num = n => String(n).padStart(2,'0');
  view.innerHTML = `<div class="row counter">單字卡 <span><b>${num(index+1)}</b> / ${num(words.length)}</span>
    <div class="track"><i style="width:${100*(index+1)/words.length}%"></i></div>
    <button id="pronounce" type="button"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/></svg>發音</button></div>
    <div id="speechMessage" role="status"></div>
    <button id="card" class="paper ${back?'back':''}">
      ${back ? details(w) : $('#art').innerHTML + `<span class="word" lang="en">${w.word}</span><span class="pos">${w.pos}</span>`}
      <span class="hint">${icon('flip')} 點擊卡片${back?'回到正面':'查看解釋'}</span>
    </button>
    ${back ? attribution(w) : ""}
    ${back && !w.example ? '<button id="retryExample">補查例句</button>' : ""}
    <div class="actions">
      <button id="prev">${icon('prev')}上一張</button>
      <button id="mark" class="${known.has(w.id)?'correct':'primary'}" aria-pressed="${known.has(w.id)}">${icon('check')}${known.has(w.id)?'已熟記':'標記熟記'}</button>
      <button id="add" class="errorBtn" ${missed.has(w.id)?'disabled':''}>${icon('book')}${missed.has(w.id)?'已加入錯題本':'加入錯題本'}</button>
      <button id="next">下一張${icon('next')}</button>
    </div><div class="shortcuts"><kbd>←</kbd><kbd>→</kbd> 切換單字 <kbd>Space</kbd> 翻牌</div>`;
  bindPronunciation(w.word);
  if ($('#retryExample')) $('#retryExample').onclick = () => {
    const raw = custom.find(c=>c.id===w.id);
    if (!raw) return;
    $('#newWord').click();
    editingId = raw.id;
    $('#english').value = raw.word;
    $('#english').readOnly = true;
    $('#chinese').value = raw.meaning;
    $('#editTitle').textContent = '補查例句';
    preview.querySelector('button').textContent = '更新單字卡';
    lookup.requestSubmit();
  };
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
  if (editor.open || !$('#card') || e.altKey || e.metaKey || e.ctrlKey) return;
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
      ${details(question)}${attribution(question)}<div class="row">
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
  stopSpeech();
  mode = next;
  modes.forEach(b => b.setAttribute('aria-pressed',b.dataset.mode === (next==='review'?'book':next)));
  if (mode === 'cards') card();
  else if (mode === 'book') book();
  else quiz();
}

// Custom entries are stored as plain text. Escape only the copy used by the card views.
let references = [], custom = [], revision = 0;
const editor = $('#editor'), lookup = $('#lookup'), preview = $('#preview');
const clean = text => text.normalize('NFKC').trim().replace(/\s+/g,' ');
const keyOf = text => clean(text).toLowerCase().replaceAll('’',"'");
function displayWord(w) {
  const copy = {...w};
  for (const k of fields) copy[k] = w[k].trim().replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return copy;
}
function restoreCustom(ids) {
  const saved = read('custom',[]);
  if (!Array.isArray(saved)) return;
  for (const w of saved) {
    if (typeof w?.id !== 'string' || !w.id.startsWith('local-') || ids.has(w.id) ||
        fields.some(k=>typeof w[k] !== 'string' || (!w[k].trim() && !['example','exampleZh'].includes(k)))) continue;
    repairExample(w);
    custom.push(w);
    words.push(displayWord(w));
    ids.add(w.id);
  }
}
const grammar = {
  noun:['n.','名詞作主詞時，注意單複數與動詞的一致性，並確認是否可數。'],
  verb:['v.','動詞放在 can、must 等情態助動詞之後時使用原形。'],
  adjective:['adj.','形容詞可用於描述名詞。注意 be、seem 等連綴動詞後的形容詞用法。'],
  adverb:['adv.','副詞常用來修飾動詞、形容詞或其他副詞。'],
  preposition:['prep.','介系詞後的動詞通常要用動名詞形式。'],
  conjunction:['conj.','先判斷前後語意是並列、因果還是轉折。']
};
function blankExample(word,part) {
  const [pos,tip] = grammar[part] || ['詞性待確認',
    '遮住中文，回想「' + word + '」的意思，再遮住英文練習拼寫。'];
  return {pos,tip,example:'',exampleZh:'',source:'暫無例句，可先存卡，之後在卡片上重新查詢'};
}
function matchingReferences(word,meaning) {
  const matches = w => w.meaning.split('、').includes(meaning);
  return references.filter(w=>keyOf(w.word)===keyOf(word))
    .sort((a,b)=>Number(matches(b))-Number(matches(a)));
}
function repairExample(w) {
  if (w.example !== 'I added “'+w.word+'” to my vocabulary list.') return;
  const ref = matchingReferences(w.word,w.meaning).find(r=>r.meaning.split('、').includes(w.meaning));
  if (ref) {
    w.example = ref.example;
    if (w.tip===grammar.adverb[1]) w.tip = ref.tip;
  } else w.example = '';
  if (w.exampleZh==='我把「'+w.word+'」（'+w.meaning+'）加入了單字表。') w.exampleZh = ref?.exampleZh || '';
}
async function getJSON(url,ms) {
  const response = await fetch(url,{signal:AbortSignal.timeout(ms),credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('查詢失敗');
  return response.json();
}
async function dictionary(word) {
  const results = [], parts = new Set(), seen = new Set();
  const term = keyOf(word);
  function usable(text) {
    if (typeof text!=='string' || !text.trim() || new TextEncoder().encode(text).length>500) return false;
    const sentence = keyOf(text);
    const i = sentence.indexOf(term);
    if (i<0 || /[a-z]/.test(sentence[i-1]||'') || /[a-z]/.test(sentence[i+term.length]||'') ||
        sentence===term || seen.has(sentence)) return false;
    seen.add(sentence);
    return true;
  }
  try {
    const entries = await getJSON('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(word),5000);
    for (const entry of entries) for (const group of entry.meanings) {
      const part = group.partOfSpeech;
      if (grammar[part]) parts.add(part);
      for (const def of group.definitions) {
        if (!usable(def.example)) continue;
        results.push({...blankExample(word,part),example:def.example,
          source:'Free Dictionary API 字典例句',url:entry.sourceUrls?.[0]});
        if (results.length===5) return results;
      }
    }
  } catch { /* Try the sentence corpus independently. */ }
  if (results.length) return results;
  const part = parts.size===1 ? [...parts][0] : undefined;
  try {
    const data = await getJSON('https://api.tatoeba.org/v1/sentences?lang=eng&sort=relevance&limit=50&q='+encodeURIComponent('='+term),5000);
    for (const row of data.data) {
      if (row.is_unapproved || !Number.isSafeInteger(row.id) || !row.owner ||
          !['CC BY 2.0 FR','CC0 1.0'].includes(row.license) || !usable(row.text)) continue;
      const credit = {id:row.id,author:String(row.owner),license:row.license};
      results.push({...blankExample(word,part),example:row.text,credit,source:'Tatoeba · '+credit.author+' · '+credit.license});
      if (results.length===5) break;
    }
  } catch { /* Saving a card without an example is still possible. */ }
  return results.length ? results : [blankExample(word,part)];
}
function attribution(w) {
  const c = w.credit;
  if (!c || !Number.isSafeInteger(c.id) || !['CC BY 2.0 FR','CC0 1.0'].includes(c.license)) return '';
  const author = String(c.author).replaceAll('&','&amp;').replaceAll('<','&lt;');
  const license = c.license==='CC0 1.0' ? 'publicdomain/zero/1.0/' : 'licenses/by/2.0/fr/';
  return '<small>例句來源：<a target="_blank" rel="noreferrer" href="https://tatoeba.org/en/sentences/show/'+c.id+'">Tatoeba #'+c.id+' · '+author+'</a> · <a href="https://creativecommons.org/'+license+'" target="_blank" rel="noreferrer">'+c.license+'</a>（含翻譯或改寫）</small>';
}
let selectedCredit, editingId;
function invalidate() {
  revision++;
  preview.hidden = true;
  $('#notice').textContent = '';
  lookup.querySelector('button').disabled = false;
}
function clearDraft() {
  editingId = selectedCredit = undefined;
  $('#english').readOnly = false;
  $('#editTitle').textContent = '新增單字';
  preview.querySelector('button').textContent = '加入單字卡';
  invalidate();
  $('#english').value = '';
  $('#chinese').value = '';
  preview.reset();
  $('#sense').replaceChildren();
  $('#sense').onchange = null;
}
$('#newWord').onclick = () => {
  clearDraft();
  editor.showModal();
  editor.scrollTop = 0;
  $('#english').focus();
};
$('#closeEdit').onclick = () => editor.close();
editor.onclose = clearDraft;
lookup.oninput = invalidate;
function notice(message) {
  $('#notice').textContent = message;
  $('#notice').scrollIntoView({block:'nearest'});
}
async function showSense(item) {
  const token = ++revision;
  preview.hidden = true;
  if (item.example && !item.exampleZh) {
    notice('正在翻譯字典例句…');
    try {
      const data = await getJSON('https://api.mymemory.translated.net/get?langpair=en%7Czh-TW&q='+encodeURIComponent(item.example),5000);
      const zh = data.responseData?.translatedText;
      if (Number(data.responseStatus)===200 && !data.quotaFinished && typeof zh==='string' &&
          /[\u3400-\u9fff]/.test(zh) && zh.length<=500) {
        item.exampleZh = zh;
        item.source += '、MyMemory 機器翻譯';
      }
    } catch { /* Keep the example available in the selector if translation fails. */ }
  }
  if (token!==revision || !editor.open) return;
  selectedCredit = item.credit;
  const warning = item.example && !item.exampleZh ? '翻譯暫時無法取得，已保留英文原句。' : '';
  for (const k of ['pos','example','exampleZh','tip']) $('#'+k).value = item[k];
  preview.hidden = false;
  notice(item.source + '。' + warning + '請確認符合你的中文意思，以下欄位都可修改。');
  if (typeof item.url==='string' && /^https:\/\/en\.wiktionary\.org\//.test(item.url)) {
    const link = document.createElement('a');
    link.href = item.url;
    link.textContent = '查看詞條來源';
    link.target = '_blank';
    link.rel = 'noreferrer';
    $('#notice').append(link);
  }
  $('#notice').scrollIntoView({block:'start'});
}
lookup.onsubmit = async e => {
  e.preventDefault();
  invalidate();
  const word = clean($('#english').value), meaning = clean($('#chinese').value);
  if (!/^[a-zA-Z][a-zA-Z0-9 .’'\-]*$/.test(word) || !/[\u3400-\u9fff]/.test(meaning))
    return notice('請輸入英文單字或片語，以及中文意思。');
  const key = keyOf(word);
  if (words.some(w=>w.id!==editingId && keyOf(w.word)===key)) return notice('這個英文已在單字卡中，請勿重複新增。');
  const token = revision;
  let items = matchingReferences(word,meaning).map(w=>({...w,source:'內建雙語例句'}));
  if (!items.length && $('#online').checked) {
    lookup.querySelector('button').disabled = true;
    notice('正在查詢詞性與例句…');
    try { items = await dictionary(word); } catch { items = []; }
  }
  if (token!==revision || !editor.open) return;
  lookup.querySelector('button').disabled = false;
  if (!items.length) items = [blankExample(word)];
  const select = $('#sense');
  select.replaceChildren(...items.map((item,i)=>new Option(item.pos+' · '+(item.meaning || item.example),String(i))));
  $('#senseLabel').hidden = items.length===1;
  select.onchange = () => showSense(items[select.selectedIndex]);
  await showSense(items[0]);
};
preview.onsubmit = e => {
  e.preventDefault();
  if (preview.hidden) return;
  const entry = {id:editingId ?? 'local-'+(crypto.randomUUID?.() ?? Date.now().toString(36)),word:clean($('#english').value),meaning:clean($('#chinese').value)};
  for (const k of ['pos','example','exampleZh','tip']) entry[k] = $('#'+k).value.trim();
  if (!entry.pos || !entry.tip) return notice('請確認詞性與提示。');
  if (entry.exampleZh && !entry.example) return notice('請填寫與翻譯對應的英文例句。');
  if (selectedCredit && entry.example) entry.credit = selectedCredit;
  const next = editingId ? custom.map(c=>c.id===editingId ? entry : c) : [...custom,entry];
  if (!save('custom',next)) return notice('儲存失敗，請確認瀏覽器允許儲存且空間足夠。');
  custom = next;
  if (editingId) {
    index = words.findIndex(w=>w.id===editingId);
    words[index] = displayWord(entry);
  } else index = words.push(displayWord(entry))-1;
  progress();
  editor.close();
  back = true;
  switchMode('cards');
  $('#card').focus();
};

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

    }
    if (new Set(data.map(w => w.meaning)).size < 4) throw Error('至少需要四種不同中文解釋');
    references = data.filter(w=>w.reference);
    words = data.filter(w=>!w.reference).map(displayWord);
    if (new Set(words.map(w=>w.meaning)).size < 4) throw Error('至少需要四種不同中文解釋');
    restoreCustom(ids);
    $('#newWord').disabled = false;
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