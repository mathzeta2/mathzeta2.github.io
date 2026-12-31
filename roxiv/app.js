const papers=window.preprints;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=value=>String(value).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 search:'<circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5.2 5.2"/>',
 bookmark:'<path d="M6.5 3.2h11A1.5 1.5 0 0 1 19 4.7v16.1L12 16l-7 4.8V4.7a1.5 1.5 0 0 1 1.5-1.5Z"/>',
 globe:'<circle cx="12" cy="12" r="9.3"/><ellipse cx="12" cy="12" rx="4.2" ry="9.3"/><path d="M3 12h18"/>',
 moon:'<path d="M20.7 14.6a8.9 8.9 0 0 1-11.3-11.3 9 9 0 1 0 11.3 11.3Z"/>',
 sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 1v2.6M12 20.4V23M1 12h2.6m16.8 0H23M4.2 4.2 6 6m12 12 1.8 1.8m0-15.6L18 6M6 18l-1.8 1.8"/>',
 down:'<path d="m6.8 9.5 5.2 5.2 5.2-5.2"/>',
 left:'<path d="m14.7 6-6 6 6 6"/>',right:'<path d="m9.3 6 6 6-6 6"/>',
 sliders:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
 sort:'<path d="M3 6h18M3 12h12m-12 6h6"/>',
 pdf:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8.2 12h7.6M8.2 16h6"/>',
 code:'<path d="m6.5 6.5-5 5.5 5 5.5m11-11 5 5.5-5 5.5M14 4l-4 16"/>',
 cite:'<path d="M10 6H3v7h4c0 2.5-1 4-3 5l1 1.5c3-1 5-3.4 5-7V6Zm11 0h-7v7h4c0 2.5-1 4-3 5l1 1.5c3-1 5-3.4 5-7V6Z" fill="currentColor" stroke="none"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m4.5 12.5 5 5 10-11"/>',
 link:'<path d="M10.5 13.5a4.5 4.5 0 0 0 6.4 0l3.3-3.3a4.5 4.5 0 0 0-6.4-6.4l-2.6 2.6M13.5 10.5a4.5 4.5 0 0 0-6.4 0l-3.3 3.3a4.5 4.5 0 0 0 6.4 6.4l2.6-2.6"/>',
 download:'<path d="M12 2v13m-5-5 5 5 5-5M4 16v4h16v-4"/>',book:'<path d="M12 6c-4-3-8-2-10-2v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-2 0-6-1-10 2Zm0 0v14"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',fit:'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/>'
};
const ic=(n,s=18)=>`<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${icons[n]}</svg>`;
const label=s=>`aria-label="${esc(s)}" title="${esc(s)}"`;
function read(key,initial){try{return localStorage.getItem('roxiv.'+key)||initial}catch{return initial}}
function write(key,val){try{localStorage.setItem('roxiv.'+key,val);return true}catch{return false}}
let zh=read('language','en')==='zh';
let saved=new Set(); try{saved=new Set(JSON.parse(read('saved','[]')))}catch{}
const l=(en,cn)=>zh?cn:en, loc=a=>a[zh?1:0];
let query='',sortMode='new',topic='',year='',filterOpen=false,previous='/',view='archive',toastTimer,citing=null;
const doc=document.documentElement;
function date(p){return new Intl.DateTimeFormat(l('en-GB','zh-CN'),{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(p.posted+'T00:00:00Z'))}
const idLabel=p=>'RoXiv:'+p.id, paperRoute=p=>'#/abs/'+p.id, readerRoute=(p,page=1)=>'#/pdf/'+p.id+'/'+page;
const theme=()=>doc.dataset.theme==='dark';
function toast(s){
 clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('show');
 toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2450)
}
function shell(){
 doc.lang=l('en','zh-CN');
 $('.skip').textContent=l('Skip to content','跳至正文');
 $('#nav').innerHTML=[['archive','/',l('Archive','论文库')],['saved','/saved',l('Saved','收藏')],['about','/about',l('About','关于')]].map(([x,h,t])=>`<a href="#${h}" ${view===x||x==='archive'&&view==='paper'?'aria-current="page"':''}>${t}</a>`).join('');
 $('#tools').innerHTML=`<button class="language" data-action="language" ${label(l('切换至中文','Switch to English'))}>${ic('globe',18)}${l('中文','EN')}</button><button data-action="theme" class="iconbtn" ${label(theme()?l('Light mode','浅色模式'):l('Dark mode','深色模式'))}>${ic(theme()?'sun':'moon',20)}</button>`;
 $('#footer').innerHTML=`<div class="wrap foot-inner"><span>© 2026 Rowan Elwick</span><a href="#/about">${l('About RoXiv','关于 RoXiv')}</a></div>`;
}
const titleFor=p=>zh?p.zhTitle:p.title;
function saveLabel(p){return saved.has(p.id)?l('Remove from saved','取消收藏'):l('Save paper','收藏论文')}
function saveBtn(p){return `<button class="iconbtn save" data-action="save" aria-pressed="${saved.has(p.id)}" ${label(saveLabel(p))}>${ic('bookmark',23)}</button>`}
function meta(p){return `<div class="meta"><a class="identifier" href="${paperRoute(p)}">${idLabel(p)}<span>v${p.version}</span></a><i></i><time datetime="${p.posted}">${date(p)}</time><i></i><span>${p.pages}${l(' pages',' 页')}</span></div>`}
function actions(p,detail=false){return `<div class="actions">
 <a href="${readerRoute(p)}" class="button primary">${ic('pdf',17)}${l('Read PDF','阅读 PDF')}</a>
 <a class="button" href="${p.file}.tex" download ${label(l('Download LaTeX source','下载 LaTeX 源码'))}>${ic('code')}LaTeX</a>
 <button class="button" data-action="cite">${ic('cite',20)}${l('Cite','引用')}</button>
 ${detail?`<a class="button" href="${p.file}.pdf" download>${ic('download')}${l('Download PDF','下载 PDF')}</a>`:''}
 </div>`}
function cover(p){return `<a class="cover" href="${readerRoute(p)}" ${label(l('Read PDF','阅读 PDF'))}><img src="${p.cover}" alt="${l('First page of the preprint','预印本首页')}" width="489" height="691"></a>`}
function card(p){return `<article class="record" data-id="${p.id}">
 ${cover(p)}
 <div class="record-body">
 ${saveBtn(p)}${meta(p)}
 <h3><a href="${paperRoute(p)}">${titleFor(p)}</a></h3>
 ${zh?`<p class="origtitle" lang="en">${p.title}</p>`:''}
 <p class="summary">${loc(p.summary)} <a class="more" href="${paperRoute(p)}">${l("Full abstract","完整摘要")}</a></p>
 ${actions(p)}</div></article>`}
function archive(){
 const isSaved=view==='saved';
 const placeholder=l('Search by title, abstract, or keyword','搜索标题、摘要或关键词');
 $('#main').innerHTML=`<div class="mast ${isSaved?'smallmast':''}"><div class="wrap mast-inner">
  <div class="art" aria-hidden="true"></div>
  <div class="intro">
  <div class="eyebrow">${isSaved?l('Reading list','阅读清单'):l('Personal preprint archive','个人预印本库')}</div>
  <h1>${isSaved?l('Saved papers','收藏论文'):'Rowan Elwick'}</h1>
  <p>${isSaved?l('Bookmarks are stored in this browser.','收藏仅保存在当前浏览器。'):l('Partial differential equations and fluid dynamics.','偏微分方程与流体力学。')}</p>
  <div class="searchbox" role="search">${ic('search',21)}<input type="search" autocomplete="off" spellcheck="false" id="query" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(query)}"><button data-action="clear" class="iconbtn" ${label(l('Clear search','清空搜索'))} hidden>${ic('close',18)}</button><kbd>/</kbd></div>
  </div></div></div>
  <section class="wrap library" aria-labelledby="paperHeading">
   <div class="librarybar">
    <h2 id="paperHeading">${l('Papers','论文')} <span class="count" id="count"></span></h2>
    <div class="controls">
     <button data-action="filter" class="filterBtn" aria-label="${l('Filters','筛选')}" aria-controls="filters" aria-expanded="${filterOpen}">${ic('sliders')}<span>${l('Filters','筛选')}</span><b id="filterCount"></b></button>
     <span class="divider"></span>
     <div class="sort-wrap">
      <button data-action="sort" aria-expanded="false" aria-controls="sortMenu">${ic('sort',18)}<span id="sortText"></span>${ic('down',16)}</button>
      <div class="pop" id="sortMenu" hidden></div>
     </div></div>
   </div>
   <div class="filters" id="filters" ${filterOpen?'':'hidden'}></div>
   <div id="results" aria-live="polite"></div>
  </section>`;
 $('#query').addEventListener('input',e=>{query=e.target.value;results()});
 renderFilters();results()
}
function renderFilters(){
 const allYears=[...new Set(papers.map(p=>p.posted.slice(0,4)))].sort().reverse();
 const topics=new Map(papers.flatMap(p=>p.topics.map(t=>[t[0],loc(t)])));
 const buttons=(mode,v,options)=>options.map(([key,txt])=>`<button data-action="${mode}" data-opt="${esc(key)}" aria-pressed="${key===v}">${txt}</button>`).join('');
 $('#filters').innerHTML=`<div><strong>${l('Topic','主题')}</strong>${buttons('topic',topic,[['',l('All','全部')],...topics])}</div><div><strong>${l('Year','年份')}</strong>${buttons('year',year,[['',l('All','全部')],...allYears.map(y=>[y,y])])}</div>`;
 const n=Number(!!topic)+Number(!!year);
 $('#filterCount').textContent=n?n:'';
 const choices={new:l('Newest first','最新优先'),old:l('Oldest first','最早优先'),title:l('Title A–Z','按英文标题')};
 $('#sortText').textContent=choices[sortMode];
 $('#sortMenu').innerHTML=Object.entries(choices).map(([k,name])=>`<button data-action="sortby" data-opt="${k}" aria-pressed="${k===sortMode}">${name}${k===sortMode?ic('check',16):''}</button>`).join('');
}
function results(){
 const q=query.toLowerCase().trim().split(/\s+/).filter(Boolean),isSaved=view==='saved';
 const matches=papers.filter(p=>{
 if(isSaved&&!saved.has(p.id)||year&&!p.posted.startsWith(year)||topic&&!p.topics.some(a=>a[0]===topic))return false;
 const hay=[p.title,p.zhTitle,p.author,p.posted,idLabel(p),'v'+p.version,...p.msc,...p.topics.flat(),...p.keywords.flat(),...p.summary,...p.abstract,...p.abstractEnd,...p.contents.flat()].join(' ').replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').toLowerCase();
 return q.every(w=>hay.includes(w))}).sort((a,b)=>sortMode==='title'?a.title.localeCompare(b.title):sortMode==='new'?b.posted.localeCompare(a.posted):a.posted.localeCompare(b.posted));
 const noSaved=isSaved&&!saved.size;
 $('#count').textContent=matches.length;
 $('#results').innerHTML=matches.length?matches.map(card).join(''):`<div class="empty">${ic(noSaved?'bookmark':'search',30)}<h3>${noSaved?l("No saved papers yet","还没有收藏论文"):l("No papers found","未找到匹配论文")}</h3><p>${noSaved?l("Select the bookmark on a paper to keep it here.","点击论文旁的书签，即可将其保存在这里。"):l("Try a different title, keyword, or archive ID.","请尝试其他标题、关键词或论文编号。")}</p>${noSaved?`<a href="#/" class="button">${l('Browse the archive','浏览论文库')}</a>`:`<button class="button" data-action="reset">${l('Clear search and filters','清空搜索与筛选')}</button>`}</div>`;
 $('[data-action=clear]').hidden=!query;$('.searchbox kbd').hidden=!!query;
}
function detail(p){
 const back=previous==='/saved';
 $('#main').innerHTML=`<section class="wrap subpage paper" data-id="${p.id}">
 <a class="back" href="#${back?'/saved':'/'}">${ic('left',16)}${back?l('Saved papers','收藏论文'):l('All papers','全部论文')}</a>
 <div class="detailgrid"><div class="detailbody">
 ${saveBtn(p)}${meta(p)}
 <h1>${titleFor(p)}</h1>${zh?`<p class="origtitle" lang="en">${p.title}</p>`:''}
 <p class="by"><a href="#/about">${p.author}</a></p>
 ${actions(p,true)}
 <h2>${l('Abstract','摘要')}</h2>
 <div class="abstract"><p>${loc(p.abstract)}</p><p>${loc(p.abstractEnd)}</p></div>
 <div class="tags">${p.keywords.map(k=>`<a href="#/?q=${encodeURIComponent(loc(k))}">${loc(k)}</a>`).join('')}</div>
 <dl><dt>MSC 2020</dt><dd>${p.msc.join(' · ')}</dd><dt>${l("Version","版本")}</dt><dd>v${p.version} · ${date(p)} · ${l("Preprint","预印本")}</dd></dl>
 </div><aside class="paper-aside"><h2>${l("In this paper","论文目录")}</h2>${outline(p)}</aside></div></section>`
}
function outline(p){return `<nav class="outline" aria-label="${l('Table of contents','目录')}">${p.contents.map(([n,en,cn])=>`<a href="${readerRoute(p,n)}"><span>${l(en,cn)}</span><span>${n}</span></a>`).join('')}</nav>`}
function about(){
 $('#main').innerHTML=`<section class="wrap subpage about"><div class="abouthead"><div class="eyebrow">${l('About the archive','关于论文库')}</div><h1>RoXiv</h1><div class="art" aria-hidden="true"></div></div>
 <div class="about-text">
 <h2>Rowan Elwick</h2>
 <p>${l('Rowan Elwick is a pen name for mathematical work on partial differential equations and fluid dynamics. This collection focuses on the two-dimensional Euler equations, inviscid damping and the motion of vortex patches.','Rowan Elwick 是用于发表偏微分方程和流体力学研究的笔名。这里收录的工作主要涉及二维 Euler 方程、无黏阻尼与涡斑演化。')}</p>
 <h2>${l('The archive','关于 RoXiv')}</h2>
 <p>${l('RoXiv is a personal preprint archive. Each entry pairs a readable PDF with its LaTeX source and a citation. A RoXiv number identifies a version in this collection only. RoXiv is independent of arXiv.','RoXiv 是个人预印本库，每篇论文均提供 PDF、LaTeX 源码和引用信息。RoXiv 编号只用于本库的论文记录。本站与 arXiv 无隶属关系。')}</p>
 <p>${l('These manuscripts are preprints. Their inclusion here does not imply peer review. The Couette flow manuscript describes the role of AI in its development on page 25.','本站收录预印本，收录不代表通过同行评审。Couette 流论文第 25 页说明了 AI 在推导、核验和写作中的作用。')}</p>
 <a class="button primary" href="#/">${ic('book')}${l('Browse papers','浏览论文')}</a>
 </div></section>`;
}


function citation(p,format){
 if(format==='text')return `${p.author}. “${p.title}.” RoXiv, ${p.id}v${p.version}, ${p.posted}. Preprint.`;
 return `@misc{${p.citeKey},
  author = {Elwick, Rowan},
  title  = {The sharp vorticity threshold for inviscid damping near planar {Couette} flow},
  year   = {${p.posted.slice(0,4)}},
  note   = {Preprint, RoXiv:${p.id}v${p.version}}
}`
}
function showCite(p,format='bib'){
 citing=p;
 const dlg=$('#cite');
 dlg.innerHTML=`<div class="dialogbar"><h2 id="citeTitle">${l('Cite this paper','引用论文')}</h2><button class="iconbtn" data-action="dismiss" ${label(l('Close','关闭'))}>${ic('close',22)}</button></div>
 <div class="switcher"><button data-action="citeformat" data-opt="bib" aria-pressed="${format==='bib'}">BibTeX</button><button data-action="citeformat" data-opt="text" aria-pressed="${format==='text'}">${l('Plain text','纯文本')}</button></div>
 <pre tabindex="0" id="citeText">${esc(citation(p,format))}</pre>
 <div class="dialogactions"><button class="button" data-action="bibfile">${ic('download')}${l('Save .bib','下载 .bib')}</button><button data-action="copy" class="button primary">${ic('copy',16)}${l('Copy','复制')}</button></div>`;
 dlg.setAttribute('aria-labelledby','citeTitle');if(!dlg.open)dlg.showModal()
}
async function copyCite(){
 let ok=false;try{await navigator.clipboard.writeText($('#citeText').textContent);ok=true}catch{
 const range=document.createRange();range.selectNodeContents($('#citeText'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
 try{ok=document.execCommand('copy')}catch{}if(ok)sel.removeAllRanges()
 }
 const btn=$('[data-action=copy]');
 btn.innerHTML=ok?ic('check')+l('Copied','已复制'):l('Press Ctrl/Cmd + C','按 Ctrl/Cmd + C');
 setTimeout(()=>btn.innerHTML=ic('copy',16)+l('Copy','复制'),2200)
}
function closeSort(){if($('#sortMenu')){$('#sortMenu').hidden=true;$('[data-action=sort]').setAttribute('aria-expanded','false')}}
function reset(){query='';topic='';year='';filterOpen=false}
document.addEventListener('click',e=>{
 if(!e.target.closest('.sort-wrap'))closeSort();
 if(e.target===$('#cite')){const r=$('#cite').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#cite').close()}
 const nav=e.target.closest('#nav a,.brand');
 if(nav){reset();previous='/';if(location.hash===nav.hash){route();window.scrollTo(0,0)}}
 const btn=e.target.closest('[data-action]');if(!btn)return;
 const action=btn.dataset.action, key=btn.dataset.opt;
 const p=papers.find(p=>p.id===btn.closest('[data-id]')?.dataset.id);
 switch(action){
 case 'theme':doc.dataset.theme=theme()?'light':'dark';write('theme',doc.dataset.theme);shell();break;
 case 'language':zh=!zh;write('language',l('en','zh'));route(false);break;
 case 'save':{
 const has=saved.has(p.id);if(has)saved.delete(p.id);else saved.add(p.id);
 const durable=write('saved',JSON.stringify([...saved]));
 btn.setAttribute('aria-pressed',String(!has));btn.title=saveLabel(p);btn.setAttribute('aria-label',saveLabel(p));
 toast(has?l("Removed from saved","已取消收藏"):durable?l("Saved to this browser","已收藏在本浏览器"):l("Saved for this session","已收藏到当前会话"));
 if(view==='saved')results();break;}
 case 'cite':showCite(p);break;
 case 'dismiss':$('#cite').close();break;
 case 'citeformat':showCite(citing,key);$('[data-action=citeformat][data-opt='+key+']').focus();break;
 case 'copy':copyCite();break;
 case 'bibfile':{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([citation(citing,'bib')+'\n'],{type:'application/x-bibtex'}));a.download=citing.citeKey+'.bib';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break}
 case 'clear':query='';$('#query').value='';results();$('#query').focus();break;
 case 'reset':reset();archive();$('#query').focus();break;
 case 'filter':filterOpen=!filterOpen;$('#filters').hidden=!filterOpen;btn.setAttribute('aria-expanded',String(filterOpen));break;
 case 'topic':case 'year': if(action==='topic')topic=key;else year=key;renderFilters();results();$('[data-action='+action+'][aria-pressed=true]').focus();break;
 case 'sort':$('#sortMenu').hidden=!$('#sortMenu').hidden;btn.setAttribute('aria-expanded',String(!$('#sortMenu').hidden));break;
 case 'sortby':sortMode=key;closeSort();renderFilters();results();$('[data-action=sort]').focus();break;
 }
});
document.addEventListener('keydown',e=>{
 if($('#cite').open)return;
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&$('#query')&&e.target.tagName!=='INPUT'){e.preventDefault();$('#query').focus()}
 if(e.key==='Escape'){closeSort();if(e.target===$('#query')&&!query)$('#query').blur()}
});
let reader;
function route(scroll=true){
 if(location.hash==='#main')history.replaceState(null,'','#/')
 const [path,qs]=(location.hash.slice(1)||'/').split('?'),[,section,id,page]=path.split('/');
 const p=papers.find(x=>x.id===id);
 if(reader&&section==='pdf'&&p===reader.p){reader.go(+page||1,false);return}
 if(reader){reader.stop();reader=null}
 if($('#cite').open)$('#cite').close();
 view=section==='about'?'about':section==='saved'?'saved':p&&section==='abs'?'paper':p&&section==='pdf'?'reader':'archive';
 document.body.classList.toggle('reading',view==='reader');
 document.title=(view==='reader'||view==='paper'?titleFor(p)+' · RoXiv':view==='about'?l('About','关于')+' · RoXiv':view==='saved'?l('Saved papers','收藏论文')+' · RoXiv':'RoXiv — Rowan Elwick');
 shell();
 if(scroll)window.scrollTo({top:0,behavior:'instant'});
 if(view==='about')about();
 else if(view==='paper')detail(p);
 else if(view==='reader')reader=startReader(p,+page||1);
 else{
 previous=view==='saved'?'/saved':'/';
 if(qs){reset();query=new URLSearchParams(qs).get('q')||''}
 archive();
 }
}
$('.skip').addEventListener('click',e=>{e.preventDefault();$('#main').focus()});
window.addEventListener('hashchange',()=>route());
function startReader(p,initial){
 let current=0,book=null,dead=false,scale=1,job=null,stamp=0,resizeTimer;
 const pageURL=n=>readerRoute(p,n);
 $('#main').innerHTML=`<section class="viewer">
 <header class="readhead"><a class="back" href="${paperRoute(p)}">${ic('left')}<span>${idLabel(p)}</span></a><div class="reader-title">${p.title}</div><a href="${p.file}.pdf" download class="button primary" ${label(l('Download PDF','下载 PDF'))}>${ic('download')}<span>${l('Download PDF','下载 PDF')}</span></a></header>
 <div class="readtools"><button class="iconbtn" id="toggleOutline" aria-expanded="false" ${label(l('Contents','目录'))}>${ic('list',20)}</button><div class="pagenav">
 <button class="iconbtn" id="prev" ${label(l('Previous page','上一页'))}>${ic('left')}</button>
 <input type="number" min="1" max="${p.pages}" aria-label="${l('Page','页码')}" id="currentPage" inputmode="numeric"> / ${p.pages}
 <button class="iconbtn" id="next" ${label(l('Next page','下一页'))}>${ic('right')}</button></div>
 <div class="zoom"><button class="iconbtn" id="minus" ${label(l('Zoom out','缩小'))}>${ic('minus')}</button><button id="resetZoom" ${label(l('Fit width','适应宽度'))}>100%</button><button class="iconbtn" id="plus" ${label(l('Zoom in','放大'))}>${ic('plus')}</button></div></div>
 <div class="stage"><aside id="drawer" hidden>${outline(p)}</aside><div id="sheetBox" tabindex="0"><div id="sheet"></div><p id="message" role="status">${l('Loading PDF…','正在载入 PDF…')}</p></div></div></section>`;
 const box=$('#sheetBox'),sheet=$('#sheet'),msg=$('#message');
 function toggle(show){$('#drawer').hidden=!show;$('#toggleOutline').setAttribute('aria-expanded',String(show));clearTimeout(resizeTimer);resizeTimer=setTimeout(render,80)}
 $('#toggleOutline').onclick=()=>toggle($('#drawer').hidden);
 $('#drawer').onclick=e=>{if(e.target.closest('a')&&window.innerWidth<900)toggle(false)};
 const input=$('#currentPage');
 input.onchange=()=>go(+input.value||current);input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
 $('#prev').onclick=()=>go(current-1);$('#next').onclick=()=>go(current+1);
 function setZoom(s){scale=Math.max(.6,Math.min(3,s));$('#resetZoom').textContent=Math.round(100*scale)+'%';$('#plus').disabled=scale>=3;$('#minus').disabled=scale<=.6;render()}
 $('#plus').onclick=()=>setZoom(scale+.2);$('#minus').onclick=()=>setZoom(scale-.2);$('#resetZoom').onclick=()=>setZoom(1);
 function go(n,update=true){
 n=Number.isFinite(n)?Math.max(1,Math.min(p.pages,Math.floor(n))):1;
 input.value=n;
 if(update)history.replaceState(null,'',pageURL(n));
 if(n===current)return;
 current=n;$('#prev').disabled=n<=1;$('#next').disabled=n>=p.pages;
 $$('#drawer a').forEach(a=>a.classList.toggle('selected',a.hash===pageURL(n)));
 box.scrollTop=0;box.scrollLeft=0;render();
 }
 function onKey(e){if(e.target.tagName==='INPUT')return;
 if(e.key==='ArrowLeft')go(current-1);if(e.key==='ArrowRight')go(current+1);
 if(e.key==='Escape'){if(!$('#drawer').hidden)toggle(false);else location.hash=paperRoute(p)}}
 function onResize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(render,120)}
 window.addEventListener('resize',onResize);window.addEventListener('keydown',onKey);
 function failed(){if(dead)return;sheet.replaceChildren();msg.hidden=false;msg.innerHTML=`${l('The browser preview could not load.','浏览器预览暂时不可用。')} <a href="${p.file}.pdf" target="_blank" rel="noopener">${l('Open original PDF','打开原始 PDF')}</a>`}
 async function render(){
 if(!book||dead)return;
 const id=++stamp;
 job?.cancel();job=null;
 try{
 const pg=await book.getPage(current);if(dead||id!==stamp)return;
 const base=pg.getViewport({scale:1}),width=Math.min(900,box.clientWidth-(window.innerWidth<650?12:56))*scale;
 const viewport=pg.getViewport({scale:width/base.width}), dpr=Math.min(2.25,Math.max(1.4,devicePixelRatio),2650/width);
 const canvas=document.createElement('canvas');canvas.width=Math.floor(viewport.width*dpr);canvas.height=Math.floor(viewport.height*dpr);
 canvas.setAttribute('aria-label',l('Page ','第 ')+current+(zh?' 页':''));
 const task=pg.render({canvasContext:canvas.getContext('2d'),viewport,transform:[dpr,0,0,dpr,0,0]});job=task;await task.promise;
 if(dead||id!==stamp)return;job=null;
 sheet.style.width=viewport.width+'px';sheet.style.height=viewport.height+'px';sheet.style.setProperty('--total-scale-factor',viewport.scale);
 sheet.replaceChildren(canvas);msg.hidden=true;
 const layer=document.createElement('div');layer.className='textLayer';sheet.append(layer);
 const text=new lib.TextLayer({textContentSource:pg.streamTextContent(),container:layer,viewport});
 text.render().catch(()=>layer.remove());
 }catch(e){if(!dead&&id===stamp&&e.name!=='RenderingCancelledException')failed()}
 }
 let lib;go(initial,false);
 (async()=>{try{
 lib=await import('./assets/pdfjs/pdf.min.js');if(dead)return;
 lib.GlobalWorkerOptions.workerSrc=new URL('./assets/pdfjs/pdf.worker.min.js',import.meta.url).href;
 book=await lib.getDocument({url:new URL(p.file+'.pdf',document.baseURI).href,isEvalSupported:false}).promise;
 if(dead){book.destroy();return}render();
 }catch{failed()}})();
 return {p,go,stop(){dead=true;job?.cancel();book?.destroy();clearTimeout(resizeTimer);window.removeEventListener('resize',onResize);window.removeEventListener('keydown',onKey)}};
}
route();

