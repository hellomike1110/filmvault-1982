/* 家庭观影档案 · app.js */
(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GENRES = ['动作','冒险','科幻','奇幻','剧情','喜剧','爱情','悬疑','惊悚','犯罪','战争','历史','传记','动画','家庭','恐怖','灾难','音乐','西部','运动','纪录'];
const CH = {later:'待观看电视剧',movie:'电影',watched:'已看电影', missed:'待解锁电影', tv:'电视剧'};
const CH_EN = {later:'TV WATCHLIST',watched:'CHAPTER 1 · WATCHED FILMS', missed:'CHAPTER 3 · WATCHLIST', tv:'CHAPTER 2 · TV SERIES'};
const CH_DESC = {later:'留到以后看的剧集。',
  watched:'本人与父亲的电影记录合并去重，按上映年份归档。',
  missed:'原有片单和年度影视推荐中还没看过的电影。',
  tv:'已收藏的电视剧，首播年份与播出跨度一并记录。'
};
const NOW_YEAR = new Date().getFullYear();

/* ---------------- 数据 ---------------- */
const BASE = (window.ARCHIVE || []).map((x, i) => ({...x, _order: i}));
let USER = {added: [], edits: {}, deleted: [], cache: {}, settings: {}};
let SERVER = false;
let ITEMS = [];

const aliases={
 '克里斯托弗·诺兰':'Christopher Nolan 诺蘭 諾蘭',
 '詹姆斯·卡梅隆':'James Cameron 卡麦隆','史蒂文·斯皮尔伯格':'Steven Spielberg 斯皮尔博格 史蒂芬斯皮尔伯格',
 '大卫·芬奇':'David Fincher','马丁·斯科塞斯':'Martin Scorsese 马丁斯科西斯','昆汀·塔伦蒂诺':'Quentin Tarantino 昆汀塔伦提诺',
 '丹尼斯·维伦纽瓦':'Denis Villeneuve 丹尼维伦纽瓦','雷德利·斯科特':'Ridley Scott 雷利斯科特',
 '彼得·杰克逊':'Peter Jackson','迈克尔·贝':'Michael Bay','吕克·贝松':'Luc Besson','盖·里奇':'Guy Ritchie',
 '宫崎骏':'Hayao Miyazaki 宮崎駿','吴宇森':'John Woo','李安':'Ang Lee','奉俊昊':'Bong Joon Ho','温子仁':'James Wan',
 '克林特·伊斯特伍德':'Clint Eastwood','蒂姆·波顿':'Tim Burton','韦斯·安德森':'Wes Anderson','扎克·施奈德':'Zack Snyder',
 '沃卓斯基':'Wachowski','安东尼·罗素':'Anthony Russo 罗素兄弟','乔·罗素':'Joe Russo','克里斯托弗·麦奎里':'Christopher McQuarrie',
 '史蒂文·索德伯格':'Steven Soderbergh','文斯·吉里根':'Vince Gilligan','布莱恩·德·帕尔马':'Brian De Palma','朴赞郁':'Park Chan Wook',
 '萨姆·门德斯':'Sam Mendes','乔治·米勒':'George Miller','罗兰·艾默里奇':'Roland Emmerich','大卫·阿耶':'David Ayer',
 '詹姆斯·曼高德':'James Mangold','阿方索·卡隆':'Alfonso Cuaron','乔恩·费儒':'Jon Favreau','达米恩·查泽雷':'Damien Chazelle'
};
function fold(v){return String(v||'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')}
function indexTitle(it){
 const other=Object.keys(aliases).filter(n=>(it.director||'').includes(n)).map(n=>aliases[n]);
 return [it.title,it.en,it.year,it.director,...it.cast,...it.genres,...other].map(fold);
}
function matches(x){return S.q.split(/\s+/).map(fold).every(t=>x._search.some(v=>v.includes(t)))}
function distinctFrames(x){
  const list=[...new Set(x.stills||[])];
  const patch=window.frameUpdates[x.id]||window.frameUpdates['annual-'+x.imdb];
  if(patch)for(const [i,url] of Object.entries(patch))list[+i]=url;
  return [...new Set(list.filter(Boolean))].slice(0,3)
}
function rebuild() {
  const del = new Set(USER.deleted);
  const extras=[];
  const saved=[...BASE,...USER.added];
  for(const a of highlights){
    if(a.type!=='movie'||a.year!==yearNow())continue;
    const id='pick-'+a.imdb;
    if(a.offList||del.has(id)||saved.some(x=>sameWork(a,{...x,...USER.edits[x.id]}))||extras.some(x=>sameWork(a,x)))continue;
    extras.push({...a,id,chapter:'missed',_pick:true});
  }
  ITEMS = [...BASE,...extras, ...USER.added.map((x, i) => ({...x, _order: 10000 + i, _user: true}))]
    .filter(x => !del.has(x.id))
    .map(x => {
      const e = USER.edits[x.id] || {};
      const c = USER.cache[x.id] || {};
      const it = {...x, ...e};
      if ((!it.stills || !it.stills.length) && c.stills && c.stills.length) it.stills = c.stills;
      if (!it.synopsis && c.synopsis) it.synopsis = c.synopsis;
      it.type = ['tv','later'].includes(it.chapter) ? 'tv' : (it.type || 'movie');
      it.genres = it.genres || [];
      it.cast = it.cast || [];
      it.stills=distinctFrames(it);
      it._search = indexTitle(it);
      return it;
    });
}
const byId = id => ITEMS.find(x => x.id === id)||annualList.find(x=>x.id===id);
let highlights=[], annualList=[], annualFilter='all', annualStamp='';
const yearNow=()=>new Date().getFullYear();
function sameWork(a,x){
  if(a.type!==x.type)return false;
  if(a.imdb && x.imdb)return a.imdb===x.imdb;
  const key=o=>(o.path||'').match(/^\/(?:movie|tv)\/\d+/)?.[0];
  if(key(a)&&key(x))return key(a)===key(x);
  return +x.year===a.year && [x.en,x.title].filter(Boolean).map(fold).some(n=>n && [fold(a.title),fold(a.en)].includes(n));
}
function drawAnnual(){
  const year=yearNow();
  $('#annualYear').textContent=year;
  const all=highlights.filter(a=>a.year===year).map(a=>{
    const found=ITEMS.filter(x=>sameWork(a,x));
    const seen=found.some(x=>x.chapter==='watched'||x.chapter==='tv');
    const local=found[0];
    return {...a,annual:true,seen,title:local?.title||a.title,poster:a.poster||local?.poster,
      synopsis:local?.synopsis||a.synopsis,stills:a.stills?.length?a.stills:local?.stills||[],
      genres:local?.genres||a.genres,director:local?.director||a.director,cast:local?.cast||a.cast};
  });
  $('#annualInfo').textContent='IMDb 7.5 分及以上 · 当年上映或首播 · 每类最多 12 部'+(annualStamp?' · 更新于 '+annualStamp:'');
  annualList=all.filter(a=>annualFilter==='all'||!a.seen);
  $('#annualToggle').textContent=annualFilter==='all'?'只看没看过的':'显示全部';
  $('#annualToggle').setAttribute('aria-pressed',String(annualFilter!=='all'));
  $('#annualRows').innerHTML=['movie','tv'].map((kind,i)=>{
    const rows=annualList.filter(x=>x.type===kind);
    const done=all.filter(x=>x.type===kind&&x.seen).length;
    return '<section class="group"><div class="group-head"><h3>'+(i?'电视剧':'电影')+'</h3><span class="gn">'+rows.length+' 部</span><span class="gsub">'+(done?'已看 '+done+' 部　·　':'')+'评分从高到低</span></div>'+
    (rows.length?gridHTML(rows):'<p class="muted">'+(done?'这一组已全部看过':'暂时没有符合门槛的作品，联网后会自动更新。')+'</p>')+'</section>';
  }).join('');
}
async function getAnnual(){
  try{
    const r=await fetch('annual/'+yearNow()+'.json',{cache:'no-store'});
    if(!r.ok)throw Error();
    const data=await r.json();
    if(data.year!==yearNow())return;
    if(annualStamp===data.updated&&highlights.length)return;
    highlights=data.items.map(x=>({...x,stills:distinctFrames(x)}));annualStamp=data.updated;
  }catch{if(highlights[0]?.year!==yearNow()){highlights=[];annualStamp=''}else return}
  rebuild();renderHero();render();drawAnnual();
  const requested=location.hash.slice(1);
  if(!CUR&&(requested.startsWith('annual-')||requested.startsWith('pick-'))&&byId(requested))openDetail(requested);
}
function setupAnnual(){
  $('#btnAnnual').onclick=()=>{
    $('#filters').classList.remove('open');$('#btnFilter').classList.remove('on');
    $('#annual').style.scrollMarginTop=($('#bar .bar-row').offsetHeight+$('#activeLine').offsetHeight+20)+'px';
    $('#annual').scrollIntoView({block:'start',behavior:'instant'});getAnnual();
  };
  $('#annualTop').onclick=()=>window.scrollTo({top:0,behavior:'instant'});
  $('#annualToggle').onclick=()=>{annualFilter=annualFilter==='all'?'new':'all';drawAnnual()};
  $('#annualRows').onclick=e=>{const m=e.target.closest('.m');if(m)openDetail(m.dataset.id)};
  drawAnnual();getAnnual();setInterval(getAnnual,120000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)getAnnual()});
}


/* ---------------- 状态 ---------------- */
const S = {tab: 'all', q: '', years: new Set(), genres: new Set(), sort: 'year-desc'};
let VISIBLE = [];

function inTab(x) { return S.tab === 'all' || S.tab===x.type || x.chapter === S.tab; }
function passFilters(x, skip) {
  const score=+$('#score').value;
  if(score<0?x.rating:score>0&&!(x.rating>=score))return false;
  if (!inTab(x)) return false;
  if (S.q && !matches(x)) return false;
  if (skip !== 'years' && S.years.size && !S.years.has(x.year)) return false;
  if (skip !== 'genres' && S.genres.size && !x.genres.some(g => S.genres.has(g))) return false;
  return true;
}
function sorter(a, b) {
  switch (S.sort) {
    case 'year-asc': return a.year - b.year || (b.rating || 0) - (a.rating || 0);
    case 'rating': return (b.rating || 0) - (a.rating || 0) || b.year - a.year;
    case 'added': return (b.addedAt || b._order) - (a.addedAt || a._order);
    case 'title': return a.title.localeCompare(b.title, 'zh-CN');
    default: return b.year - a.year || (b.rating || 0) - (a.rating || 0);
  }
}

/* ---------------- 渲染：卡片 ---------------- */
function posterHTML(x) {
  const fb = `<div class="fallback"><b>${esc(x.title)}</b><em>${esc(x.en || '')} · ${x.year || ''}</em></div>`;
  return x.poster ? `<img src="${esc(x.poster)}" alt="${esc(x.title)}" loading="lazy" decoding="async" onerror="this.outerHTML=this.nextElementSibling.innerHTML"><template>${fb}</template>` : fb;
}
function cardHTML(x, i) {
  const sub = x.annual ? [x.date.slice(5).replace('-','月')+'日'+(x.type==='tv'?'首播':'上映'),x.genres[0]].filter(Boolean).join(' · ') : x.type === 'tv' ? (x.run || x.year) : [x.year, x.genres[0]].filter(Boolean).join(' · ');
  const badge = x.rating ? `<span class="badge">★ ${Number(x.rating).toFixed(1)}</span>` : '';
  const tb = x.chapter==='later'?'<span class="badge tv">待观看</span>':x.chapter === 'tv' ? '<span class="badge tv">剧集</span>' : (x._user && Date.now() - (x.addedAt || 0) < 7 * 864e5 ? '<span class="badge new">NEW</span>' : '');
  return `<article class="m" data-id="${x.id}" style="animation-delay:${Math.min(i, 24) * 18}ms">
    <div class="pw">${badge}${tb}${posterHTML(x)}</div>
    <div class="mt" title="${esc(x.title)}">${x.annual?'<span>'+esc(x.title)+'</span>'+(x.seen?'<b class="seen">看过</b>':''):esc(x.title)}</div>
    <div class="ms">${esc(!x.annual && S.q && x.director ? sub+" · "+x.director : sub)}</div></article>`;
}
function gridHTML(list, startIdx = 0) { return `<div class="grid">${list.map((x, i) => cardHTML(x, startIdx + i)).join('')}</div>`; }

function render() {
  const list = ITEMS.filter(x => passFilters(x)).sort(sorter);
  VISIBLE = [];
  const main = $('#main');
  main.classList.toggle('searching',!!S.q);
  if(S.q){
    VISIBLE=list;
    const all=ITEMS.filter(matches).length;
    main.innerHTML=(all>list.length?'<button id="globalSearch">清除筛选，查看全部 '+all+' 部匹配作品</button>':'')+
    (list.length?gridHTML(list):'<div class="empty"><b>没有找到匹配作品</b>试试片名中的几个字或导演姓氏</div>');
    if($('#globalSearch'))$('#globalSearch').onclick=()=>{S.years.clear();S.genres.clear();S.tab='all';$('#score').value='0';render()};
    renderChrome();return;
  }
  if (!list.length) {
    main.innerHTML = `<div class="empty"><b>没有找到符合条件的影片</b>试试换个关键词，或清除年份 / 类型筛选。</div>`;
    renderChrome(); return;
  }
  const byYear = S.sort === 'year-desc' || S.sort === 'year-asc';
  const chapters = S.tab === 'all' ? ['watched', 'tv', 'later', 'missed'] : S.tab==='movie'?['watched','missed']:S.tab==='tv'?['tv','later']:[S.tab];
  let html = '', idx = 0;
  for (const ch of chapters) {
    const part = list.filter(x => x.chapter === ch);
    if (!part.length) continue;
    if (S.tab === 'all' || true) html += `<section class="chapter-banner"><div class="eyebrow">${CH_EN[ch]}</div><h2>${CH[ch]} <span class="muted" style="font-size:.55em">${part.length} 部</span></h2><p>${CH_DESC[ch]}</p></section>`;
    if (byYear && ch === 'watched') {
      const groups = new Map();
      part.forEach(x => { if (!groups.has(x.year)) groups.set(x.year, []); groups.get(x.year).push(x); });
      for (const [y, g] of groups) {
        const avg = g.filter(x => x.rating).reduce((s, x, _, a) => s + x.rating / a.length, 0);
        html += `<section class="group"><div class="group-head"><h3>${y}</h3><span class="gn">ANNUAL COLLECTION · ${g.length} ${g.length > 1 ? 'FILMS' : 'FILM'}</span><span class="gsub">${avg ? '平均评分 ' + avg.toFixed(1) : ''}</span></div>${gridHTML(g, idx)}</section>`;
        VISIBLE.push(...g); idx += g.length;
      }
    } else {
      html += `<section class="group">${gridHTML(part, idx)}</section>`;
      VISIBLE.push(...part); idx += part.length;
    }
  }
  main.innerHTML = html;
  renderChrome();
}

/* ---------------- 渲染：筛选条 ---------------- */
function renderChrome() {
  // tabs counts
  $$('#tabs button').forEach(b => {
    const t = b.dataset.tab;
    const n = ITEMS.filter(x => (!S.q || matches(x)) && (t === 'all' || t===x.type || x.chapter === t)).length;
    b.innerHTML = `${t === 'all' ? '全部' : CH[t]}<i>${n}</i>`;
    b.classList.toggle('on', t === S.tab);
  });
  // years
  const pool = ITEMS.filter(x => passFilters(x, 'years'));
  const cnt = {};
  pool.forEach(x => cnt[x.year] = (cnt[x.year] || 0) + 1);
  const allYears = ITEMS.map(x => x.year).filter(Boolean);
  const minY = Math.min(1982, ...allYears), maxY = Math.max(NOW_YEAR, ...allYears);
  let yh = '';
  for (let y = maxY; y >= minY; y--) yh += `<button class="chip ${S.years.has(y) ? 'on' : ''} ${cnt[y] ? '' : 'zero'}" data-y="${y}">${y}<i>${cnt[y] || 0} 部</i></button>`;
  $('#years').innerHTML = yh;
  const decs = [];
  for (let d = Math.floor(maxY / 10) * 10; d >= Math.floor(minY / 10) * 10; d -= 10) decs.push(d);
  $('#decades').innerHTML = decs.map(d => `<button data-d="${d}">${String(d).slice(2)}年代</button>`).join('');
  // genres
  const gpool = ITEMS.filter(x => passFilters(x, 'genres'));
  const gc = {};
  gpool.forEach(x => x.genres.forEach(g => gc[g] = (gc[g] || 0) + 1));
  $('#genres').innerHTML = GENRES.filter(g => gc[g] || S.genres.has(g)).sort((a, b) => (gc[b] || 0) - (gc[a] || 0))
    .map(g => `<button class="chip ${S.genres.has(g) ? 'on' : ''}" data-g="${g}">${g}<i>${gc[g] || 0}</i></button>`).join('');
  // active tags
  const n = S.years.size + S.genres.size;
  $('#filterBadge').textContent = n || '';
  const tags = [];
  if (+$('#score').value) tags.push('<span class="tag">'+$('#score').selectedOptions[0].text+'<button data-rscore>✕</button></span>');
  [...S.years].sort((a, b) => b - a).forEach(y => tags.push(`<span class="tag">${y} 年<button data-ry="${y}">✕</button></span>`));
  [...S.genres].forEach(g => tags.push(`<span class="tag">${g}<button data-rg="${g}">✕</button></span>`));
  if (S.q) tags.push(`<span class="tag">“${esc(S.q)}”<button data-rq>✕</button></span>`);
  const total = VISIBLE.length;
  $('#activeLine').innerHTML = tags.length ? `<span>共 ${total} 部</span>${tags.join('')}<button class="link" data-rall>全部清除</button>` : '';
}

function renderHero() {
  const watched = ITEMS.filter(x => x.chapter === 'watched');
  const tv = ITEMS.filter(x => x.chapter === 'tv');
  const missed = ITEMS.filter(x => x.chapter === 'missed');
  const years = ITEMS.map(x => x.year).filter(Boolean);
  const hours = Math.round([...watched].reduce((s, x) => s + (x.runtime || 115), 0) / 60);
  $('#yearSpan').textContent = `${Math.min(...years)}—${Math.max(NOW_YEAR, ...years)}`;
  $('#stats').innerHTML = [
    [watched.length, '已看电影'], [tv.length, '看过的电视剧'], [missed.length, '待解锁电影'], [hours.toLocaleString(), '小时银幕时光']
  ].map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('');
  const withP = ITEMS.filter(x => x.poster);
  const pick = shuffle([...withP]).slice(0, 32);
  $('#heroWall').innerHTML = pick.map(x => `<img src="${esc(x.poster)}" alt="" loading="lazy">`).join('');
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------------- 详情卡片 ---------------- */
let CUR = null;
function openDetail(id) {
  const x = byId(id); if (!x) return;
  CUR = id;
  const kind = x.annual?'年度影视推荐 · '+(x.type==='tv'?'电视剧':'电影')+(x.seen?' · 看过':''):x.chapter==='later'?'TV SERIES · 待观看':x.chapter === 'tv' ? 'TV SERIES · 电视剧' : x.chapter === 'missed' ? 'MUST-WATCH · 待解锁电影' : 'FILM · 已看电影';
  const meta = [
    x.rating ? `<span class="pill score">★ ${x.source==='TMDB'?'TMDB':'IMDb'} ${Number(x.rating).toFixed(1)}</span>` : '',
    x.myRating ? `<span class="pill score">我的评分 ${x.myRating}</span>` : '',
    `<span class="pill">${x.type === 'tv' ? esc(x.run || x.year) : x.year}</span>`,
    x.country ? `<span class="pill">${esc(x.country)}</span>` : '',
    x.runtime ? `<span class="pill">${x.runtime} 分钟${x.type === 'tv' ? ' / 集' : ''}</span>` : '',
    ...x.genres.map(g => `<span class="pill g" data-genre="${g}">${g}</span>`)
  ].join('');
  const people = [
    x.type==='movie'&&studioKey(x)?`<div><span>出品</span>${esc(studioTitle(studioKey(x)))}</div>`:'',
    x.director ? `<div><span>${x.type === 'tv' ? '主创' : '导演'}</span>${esc(x.director)}</div>` : '',
    x.cast.length ? `<div><span>主演</span>${x.cast.map(esc).join(' / ')}</div>` : ''
  ].join('');
  $('#detailBody').innerHTML = `
    <div class="d-hero">
      <div class="d-bg" style="background-image:url('${esc(x.poster || '')}')"></div>
      <div class="d-poster">${posterHTML(x)}</div>
      <div class="d-info">
        <div class="d-kind">${kind}</div>
        <h2>${esc(x.title)}</h2>
        <div class="d-en">${esc(x.en || '')}</div>
        ${x.tagline ? `<p class="d-tagline">「${esc(x.tagline)}」</p>` : ''}
        <div class="d-meta">${meta}</div>
        <div class="d-people">${people}</div>
      </div>
    </div>
    <div class="d-body">
      <div class="d-sec">剧照与宣传图 STILLS</div>
      <div class="stills" id="stills"></div>
      <div class="stills-note" id="stillsNote"></div>
      <div class="d-sec">故事简介 STORY</div>
      <p class="d-syn">${esc(x.synopsis || '暂无简介。可以点击下方「编辑」自己写一段，或在设置中填入 TMDB 密钥后自动获取。')}</p>
      ${x.note ? `<div class="d-sec">家庭笔记 NOTES</div><p class="d-syn">${esc(x.note)}</p>` : ''}
      <div class="d-actions"><button id="share" class="btn gold small">分享这部作品</button>
        <a class="btn ghost small" target="_blank" rel="noopener" href="https://search.douban.com/movie/subject_search?search_text=${encodeURIComponent(x.title)}">豆瓣</a>
        <a class="btn ghost small" target="_blank" rel="noopener" href="https://www.imdb.com/find/?q=${encodeURIComponent((x.en || x.title) + ' ' + (x.year || ''))}">IMDb</a>
        <span class="sp"></span>
      </div>
    </div>`;
  if(x.annual)$('#detailBody .d-actions a[href*="imdb"]').href='https://www.imdb.com/title/'+x.imdb+'/';
  show('#detail');
  $('#detail').scrollTop = 0;
  loadStills(x); history.replaceState(null,"","#"+id);
}
function stillsHTML(list) {
  return list.slice(0, 3).map(u => `<div class="still" data-full="${esc(u)}"><img src="${esc(u)}" alt="剧照" loading="lazy" onerror="this.parentNode.remove()"></div>`).join('');
}
async function loadStills(x) {
  const box = $('#stills'), note = $('#stillsNote');
  if (x.stills && x.stills.length) { box.innerHTML = stillsHTML(x.stills); return; }
}
let TN = {pool: 'movie', pick: null, timer: null};
function openTonight() {
  panel(`<div class="tonight">
    <div class="eyebrow">TONIGHT'S FEATURE</div>
    <h2 style="margin-top:8px">今晚看什么？</h2>
    <div class="seg center" id="tnPool">
      <button data-v="movie" class="${TN.pool === 'movie' ? 'on' : ''}">重温电影</button>
      <button data-v="tv" class="${TN.pool === 'tv' ? 'on' : ''}">重温一部剧</button>
    </div>
    <div class="reel" id="reel"></div>
    <h3 id="tnTitle">&nbsp;</h3>
    <p id="tnSub">&nbsp;</p>
    <div class="row" style="justify-content:center">
      <button class="btn gold" id="tnSpin">🎲 抽一部</button>
      <button class="btn ghost" id="tnOpen" disabled>查看详情</button>
    </div></div>`);
  $('#tnPool').onclick = e => { const b = e.target.closest('button'); if (!b) return; TN.pool = b.dataset.v; $$('#tnPool button').forEach(x => x.classList.toggle('on', x === b)); spin(); };
  $('#tnSpin').onclick = spin;
  $('#tnOpen').onclick = () => { if (TN.pick) { hide('#panel'); openDetail(TN.pick.id); } };
  spin();
}
function spin() {
  clearTimeout(TN.timer);
  TN.pick = null;
  $('#tnTitle').textContent = $('#tnSub').textContent = ' ';
  const pool = ITEMS.filter(x => x.type === TN.pool);
  if (!pool.length) return;
  const reel = $('#reel'); reel.classList.add('spinning');
  $('#tnOpen').disabled = true; $('#tnSpin').disabled = true;
  let n = 0; const total = 16;
  const tick = () => {
    const x = pool[Math.random() * pool.length | 0];
    reel.innerHTML = `<img src="${esc(x.poster)}" alt="">`;
    if (++n < total) TN.timer = setTimeout(tick, 40 + n * n * 1.6);
    else {
      reel.classList.remove('spinning'); TN.pick = x;
      $('#tnTitle').textContent = x.title;
      $('#tnSub').textContent = [x.en, x.year, x.rating ? '★ ' + x.rating : '', x.genres.join(' / ')].filter(Boolean).join(' · ') + (x.tagline ? `  「${x.tagline}」` : '');
      $('#tnOpen').disabled = false; $('#tnSpin').disabled = false; $('#tnSpin').textContent = '🎲 再抽一次';
    }
  };
  tick();
}

/* ---------------- 观影统计 ---------------- */
function top(arr, n) { const c = {}; arr.forEach(k => k && (c[k] = (c[k] || 0) + 1)); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n); }
function hbars(list, clickAttr) {
  const max = Math.max(1, ...list.map(x => x[1]));
  return list.map(([k, v]) => `<div class="hbar"><span class="n" ${clickAttr}="${esc(k)}">${esc(k)}</span><span class="t"><i style="width:${v / max * 100}%"></i></span><em>${v}</em></div>`).join('');
}
const studioData=window.filmStudios;
function studioKey(x){
 const raw=(x.studio||studioData.credits[x.id]?.[0]||'').trim();
 const key=Object.keys(studioData.labels).find(k=>[k,studioData.labels[k]].some(n=>n.toLowerCase()===raw.toLowerCase()));
 return key||raw;
}
function studioTitle(k){return Object.hasOwn(studioData.labels,k)?studioData.labels[k]:k}
function studioSource(x){
 const entry=studioData.credits[x.id];
 return entry && entry[0]===studioKey(x)?entry[1]:'';
}
function studioGroups(films){
 const groups=new Map();
 for(const x of films){
   const name=studioKey(x);
   if(!groups.has(name))groups.set(name,[]);
   groups.get(name).push(x);
 }
 return [...groups].sort(([a,x],[b,y])=>!a?1:!b?-1:y.length-x.length||studioTitle(a).localeCompare(studioTitle(b),'zh-CN'));
}
function studioChart(groups,total){
 const max=Math.max(1,...groups.map(g=>g[1].length));
 const count=groups.filter(g=>g[0]).length;
 const pending=groups.find(g=>!g[0])?.[1].length||0;
 return `<section class="chart-card studio" id="studioChart">
 <div class="studioHead"><h4>电影公司 · 已看电影</h4><span>${count} 家　·　${total} 部${pending?'　·　'+pending+' 部待核实':''}</span></div>
 <p>每部电影只计一家主要出品公司，保留上映时的厂牌。联合出品主次不明时按资料列名顺序取首家。点公司名查看片单。</p>
 <div class="studioRows">${groups.map(([k,films])=>{
 const label=studioTitle(k)||'待核实';
 return `<details class="studioGroup"><summary><span class="studioLabel">${esc(label)}${k&&k!==label?'<small>'+esc(k)+'</small>':''}</span><span class="studioTrack"><i style="width:${films.length/max*100}%"></i></span><b>${films.length} 部</b><span class="studioPct">${(100*films.length/total).toFixed(1)}%</span></summary>
 <div class="studioFilms">${films.slice().sort((a,b)=>b.year-a.year).map(x=>`<div><button data-open="${esc(x.id)}">${esc(x.title)} <small>${x.year}</small></button>${studioSource(x)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(studioSource(x))+'">资料</a>':''}</div>`).join('')}</div></details>`;
 }).join('')}</div>
 ${groups.length>10?`<button class="btn ghost small" id="moreStudios" aria-expanded="false">展开其余 ${groups.length-10} 项</button>`:''}</section>`;
}

function openStats() {
  const W = ITEMS.filter(x => x.chapter === 'watched'), T = ITEMS.filter(x => x.chapter === 'tv'), seen = [...W, ...T];
  const groups=studioGroups(W);
  const rated = W.filter(x => x.rating);
  const avg = rated.reduce((s, x) => s + x.rating, 0) / (rated.length || 1);
  const ys = W.map(x => x.year);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const per = {}; W.forEach(x => per[x.year] = (per[x.year] || 0) + 1);
  const maxPer = Math.max(...Object.values(per));
  const peak = Object.entries(per).sort((a, b) => b[1] - a[1])[0];
  let bars = '';
  for (let y = minY; y <= maxY; y++) bars += `<div data-sy="${y}" data-t="${y} 年 · ${per[y] || 0} 部" style="height:${(per[y] || 0) / maxPer * 100}%"></div>`;
  const dec = top(W.map(x => Math.floor(x.year / 10) * 10 + ' 年代'), 10).sort((a, b) => a[0].localeCompare(b[0]));
  const best = [...rated].sort((a, b) => b.rating - a.rating).slice(0, 10);
  const hours = Math.round(W.reduce((s, x) => s + (x.runtime || 115), 0) / 60);
  panel(`<h2>观影统计</h2><p class="muted">数据范围：已看电影 ${W.length} 部 + 电视剧 ${T.length} 部。点击图表可直接跳到对应影片。</p>
    <div class="kpis">
      <div class="kpi"><b>${seen.length}</b><span>看过的影视作品</span></div>
      <div class="kpi"><b>${hours.toLocaleString()}</b><span>小时电影时光（约 ${Math.round(hours / 24)} 天）</span></div>
      <div class="kpi"><b>${avg.toFixed(2)}</b><span>看过电影的平均评分 分</span></div>
      <div class="kpi"><b>${peak[0]}</b><span>收藏最多的年份（${peak[1]} 部）</span></div>
      <div class="kpi"><b>${new Set(W.map(x => x.director).filter(Boolean)).size}</b><span>位不同的导演</span></div>
      <button class="kpi" id="studioJump"><b>${groups.filter(g=>g[0]).length}</b><span>家电影出品公司</span></button>
    </div>
    <div class="chart-card"><h4>按上映年份 · 已看电影</h4><div class="bars">${bars}</div><div class="bars-x"><span>${minY}</span><span>${Math.round((minY + maxY) / 2)}</span><span>${maxY}</span></div></div>
    <div class="two">
      <div class="chart-card"><h4>最爱的类型</h4>${hbars(top(seen.flatMap(x => x.genres), 10), 'data-sg')}</div>
      <div class="chart-card"><h4>年代分布</h4>${hbars(dec, 'data-none')}</div>
      <div class="chart-card"><h4>看得最多的导演</h4>${hbars(top(W.map(x => x.director), 10), 'data-sq')}</div>
      <div class="chart-card"><h4>出镜最多的演员</h4>${hbars(top(seen.flatMap(x => x.cast), 10), 'data-sq')}</div>
    </div>
    ${studioChart(groups,W.length)}
    <div class="chart-card"><h4>评分最高的十部</h4><div class="collage">${best.map(x => `<img src="${esc(x.poster)}" title="${esc(x.title)} ★${x.rating}" data-open="${x.id}">`).join('')}</div></div>`);
  $('#studioJump').onclick=()=>$('#studioChart').scrollIntoView({block:'start'});
  const more=$('#moreStudios');
  if(more)more.onclick=()=>{
    const on=$('.studioRows').classList.toggle('expanded');
    more.textContent=on?'收起公司列表':'展开其余 '+(groups.length-10)+' 项';
    more.setAttribute('aria-expanded',String(on));
    if(!on)$('#studioChart').scrollIntoView({block:'start'});
  };
}

/* ---------------- 年度回顾 ---------------- */
function openReview(year) {
  const W = ITEMS.filter(x => x.chapter === 'watched' || x.chapter === 'tv');
  const years = [...new Set(W.map(x => x.year))].sort((a, b) => b - a);
  year = year || years.find(y => W.filter(x => x.year === y).length >= 5) || years[0];
  const L = W.filter(x => x.year === year).sort((a, b) => (b.rating || 0) - (a.rating || 0));
  const best = L[0];
  const rated = L.filter(x => x.rating);
  const g = top(L.flatMap(x => x.genres), 3);
  const idx = years.indexOf(year);
  panel(`<h2>年度回顾</h2><p class="muted">选一个年份，看看那一年上映的电影里，我们家都看了哪些。</p>
    <div class="review-pick">
      <button class="btn ghost small" data-ry2="${years[idx + 1] || ''}" ${years[idx + 1] ? '' : 'disabled'}>‹ ${years[idx + 1] || ''}</button>
      <select class="sel" id="rvSel">${years.map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>
      <button class="btn ghost small" data-ry2="${years[idx - 1] || ''}" ${years[idx - 1] ? '' : 'disabled'}>${years[idx - 1] || ''} ›</button>
    </div>
    <div class="review-card">
      <div class="rl">FAMILY CINEMA · YEAR IN REVIEW</div>
      <div class="ry">${year}</div>
      <div class="review-facts">
        <div><b>${L.length}</b><span>部影视作品</span></div>
        <div><b>${rated.length ? (rated.reduce((s, x) => s + x.rating, 0) / rated.length).toFixed(1) : '—'}</b><span>平均评分 分</span></div>
        <div><b>${g.map(x => x[0]).join(' · ') || '—'}</b><span>当年最常看的类型</span></div>
      </div>
      ${best ? `<div class="review-best"><img src="${esc(best.poster)}" data-open="${best.id}" style="cursor:pointer"><div><div class="rl">年度最高分</div><h3 style="font:600 24px var(--serif);margin:6px 0">${esc(best.title)} <span class="muted" style="font-size:14px">★ ${best.rating || '—'}</span></h3><p class="muted" style="margin:0;font-size:13px;line-height:1.8">${esc(best.synopsis || '')}</p></div></div>` : ''}
      <div class="collage">${L.map(x => `<img src="${esc(x.poster)}" title="${esc(x.title)}" data-open="${x.id}" loading="lazy">`).join('')}</div>
    </div>`);
  $('#rvSel').onchange = e => openReview(+e.target.value);
}

/* ---------------- 设置 ---------------- */
function show(sel) { $(sel).hidden = false; document.body.style.overflow = 'hidden'; }
function hide(sel) {
  $(sel).hidden = true;
  if (sel === "#detail"){CUR=null;history.replaceState(null,"",location.pathname);}
  if ($$('.overlay').every(o => o.hidden)) document.body.style.overflow = '';
}
function panel(html) { $('#panelBody').innerHTML = html; show('#panel'); $('#panel').scrollTop = 0; }
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600); }
function setYears(arr, on) { arr.forEach(y => on ? S.years.add(y) : S.years.delete(y)); }
function step(dir) {
  if (!CUR) return;
  const list=byId(CUR)?.annual?annualList:VISIBLE;
  const i = list.findIndex(x => x.id === CUR);
  const n = list[(i + dir + list.length) % list.length];
  if (n) openDetail(n.id);
}
function filterBy(fn) { ['#detail', '#panel'].forEach(hide); fn(); render(); $('#filters').classList.add('open'); $('#btnFilter').classList.add('on'); $('#bar').scrollIntoView({behavior: 'smooth'}); }

function bind() {
  $('#main').addEventListener('click', e => { const m = e.target.closest('.m'); if (m) openDetail(m.dataset.id); });
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.tab = b.dataset.tab; render(); };
  const q=$('#q');
  let composing=false;
  function query(submit=false){
    const value=q.value.trim().toLowerCase();
    if(value!==S.q){S.q=value;render()}
    if(submit){
      q.blur();$('#filters').classList.remove('open');$('#btnFilter').classList.remove('on');
      $('#bar').scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  q.oncompositionstart=()=>{composing=true};
  q.oncompositionend=()=>{composing=false;query()};
  q.oninput=e=>{if(!composing&&!e.isComposing)query()};
  q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!composing&&e.keyCode!==229){e.preventDefault();query(true)}};
  $('#lookup').onclick=()=>query(true);
  $('.search svg').onclick=()=>q.focus();
  $('#activeLine').setAttribute('aria-live','polite');
  $('#score').onchange=render;
  $('#sort').onchange = e => { S.sort = e.target.value; render(); };
  $('#btnFilter').onclick = () => { $('#filters').classList.toggle('open'); $('#btnFilter').classList.toggle('on'); };
  $('#years').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const y = +b.dataset.y; S.years.has(y) ? S.years.delete(y) : S.years.add(y); render(); };
  $('#decades').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = +b.dataset.d;
    const ys = Array.from({length: 10}, (_, i) => d + i);
    setYears(ys, !ys.every(y => S.years.has(y) || !ITEMS.some(x => x.year === y))); render();
  };
  $('#genres').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const g = b.dataset.g; S.genres.has(g) ? S.genres.delete(g) : S.genres.add(g); render(); };
  $('#clearYears').onclick = () => { S.years.clear(); render(); };
  $('#clearGenres').onclick = () => { S.genres.clear(); render(); };
  $('#activeLine').onclick = e => {
    const t = e.target;
    if ('rscore' in t.dataset) $('#score').value='0'; else if (t.dataset.ry) S.years.delete(+t.dataset.ry);
    else if (t.dataset.rg) S.genres.delete(t.dataset.rg);
    else if ('rq' in t.dataset) { S.q = ''; $('#q').value = ''; }
    else if ('rall' in t.dataset) { $('#score').value='0'; S.years.clear(); S.genres.clear(); S.q = ''; $('#q').value = ''; }
    else return;
    render();
  };
  $('#btnStats').onclick=openStats;
  $('#btnTonight').onclick = openTonight;
  $('#btnReview').onclick = () => openReview();
  
  $('#dPrev').onclick = () => step(-1);
  $('#dNext').onclick = () => step(1);
  // 全局委托
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.matches('.overlay')) return hide('#' + t.id);
    const close = t.closest('[data-close]'); if (close) return hide('#' + close.closest('.overlay').id);
    const st = t.closest('.still[data-full]');
    if (st) { const lb = document.createElement('div'); lb.className = 'lightbox'; lb.innerHTML = `<img src="${esc(st.dataset.full.replace('/w780/', '/original/'))}" onerror="this.src='${esc(st.dataset.full)}'">`; lb.onclick = () => lb.remove(); document.body.append(lb); return; }
    if (t.dataset.genre) return filterBy(() => { S.genres = new Set([t.dataset.genre]); S.years.clear(); S.tab = 'all'; });
    if (t.dataset.sg) return filterBy(() => { S.genres = new Set([t.dataset.sg]); S.years.clear(); });
    if (t.dataset.sy) return filterBy(() => { S.years = new Set([+t.dataset.sy]); S.genres.clear(); S.tab = 'watched'; });
    if (t.dataset.sq) { hide('#panel'); S.q = t.dataset.sq.toLowerCase(); $('#q').value = t.dataset.sq; render(); $('#bar').scrollIntoView({behavior: 'smooth'}); return; }
    if (t.dataset.open) { hide('#panel'); return openDetail(t.dataset.open); }
    if (t.dataset.ry2) return openReview(+t.dataset.ry2);
  });
  document.addEventListener('keydown', e => {
    if (document.querySelector('.lightbox') && e.key === 'Escape') return document.querySelector('.lightbox').remove();
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === 'Escape') { for (const id of ['#panel', '#detail']) if (!$(id).hidden) return hide(id); }
    if (typing) return;
    if (e.key === '/') { e.preventDefault(); $('#q').focus(); $('#bar').scrollIntoView({behavior: 'smooth'}); }
    if (!$('#detail').hidden && $('#panel').hidden) { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); }
  });
}

(async function init() {
  rebuild(); renderHero(); bind(); render();
  function deep(){const id=location.hash.slice(1);if(byId(id))openDetail(id)}
  window.onhashchange=deep;
  setupAnnual();
  if(!location.hash.startsWith('#annual-'))deep();
  let start;
  const d=$('#detailBody');
  d.ontouchstart=e=>start=e.touches.length===1?e.touches[0]:null;
  d.ontouchend=e=>{if(!start)return;const t=e.changedTouches[0],dx=t.clientX-start.clientX;if(Math.abs(dx)>65&&Math.abs(dx)>2*Math.abs(t.clientY-start.clientY))step(dx<0?1:-1);start=null};
  d.onclick=async e=>{if(e.target.id!=='share')return;
  try{if(navigator.share)return await navigator.share({url:location.href,title:byId(CUR).title});await navigator.clipboard.writeText(location.href);toast('已复制影片链接')}catch(err){if(err.name!=='AbortError')prompt('复制影片链接',location.href)}};
  $('#up').onclick=()=>$('#bar').scrollIntoView();
  window.addEventListener('scroll',()=>$('#up').hidden=scrollY<850);
})();
})();
