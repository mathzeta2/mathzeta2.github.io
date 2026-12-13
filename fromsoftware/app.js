'use strict';
const $ = id => document.getElementById(id);
const n = games.length;
const src = (g,i=0,small=false) => 'assets/'+g.id+i+(small?'s':'')+'.webp';
const pad = n => String(n).padStart(2,'0');
const icon = id => '<svg aria-hidden="true" class="icon"><use href="#i-'+id+'"/></svg>';
const wrap = (a,m) => ((a%m)+m)%m;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const hero = $('tour'), detail = $('detail'), viewer = $('viewer'), strip = $('strip');
const sceneLayer = $('scenes');
let selected = 0, page = 'tour', filter = -1, autoTimer = 0, galleryIndex=0, artList=[], openGame=0;
let activeColor=[239,202,128],feedbackTimer;
const yearOrder = games.map((_,i)=>i).sort((a,b)=>games[a].year-games[b].year);
const audioSelect = (game) => { if(typeof ambience!=='undefined') ambience.select(game) };
const ext = (url,label,cls='plink') => '<a class="'+cls+'" href="'+url+'" target="_blank" rel="noreferrer noopener">'+label+'</a>';
const filmURL = g => 'https://www.youtube.com/watch?v='+g.film;
const foot = '<footer class="notes"><span>非官方中文导览 · 图像与商标归各权利方所有</span><div>'+ext('https://www.fromsoftware.jp/ww/','FromSoftware 官网')+ext('assets/credits.txt','图片来源')+'</div></footer>';
function notice(message){
 const out=$('feedback');
 out.textContent=message; out.hidden=false; clearTimeout(feedbackTimer);
 feedbackTimer=setTimeout(()=>out.hidden=true,2800);
}
function setScene(g){
 const node=document.createElement('div');
 node.className='scene'; node.dataset.game=g.id;
 for(const [prop,v] of Object.entries({art:'url('+src(g)+')',h:g.h+'%',x:g.x+'%',y:g.y+'%',focus:g.focus+'%',fade1:Math.max(5,g.y-g.h/2+5)+'%',fade2:(g.y+g.h/2-10)+'%'}))node.style.setProperty('--'+prop,v);
 node.innerHTML='<div class="art-layer"><div class="landscape"><img alt="" fetchpriority="high" src="'+src(g)+'"></div></div>';
 const image=node.querySelector('img');
 const enter=()=>{
  if(g!==games[selected]||node.isConnected) return;
  sceneLayer.append(node);
  while(sceneLayer.children.length>3)sceneLayer.firstElementChild.remove();
  setTimeout(()=>{while(node.previousElementSibling) node.previousElementSibling.remove()},850);
 };
 if(sceneLayer.children.length===0 || image.complete)enter();
 else image.decode().then(enter,enter);
 document.documentElement.style.setProperty('--tone',g.tone);
 activeColor=g.tone.match(/[0-9a-f]{2}/ig).map(s=>parseInt(s,16));
}
function drawStrip(){
 strip.innerHTML=games.map((g,i)=>'<button class="tile" aria-label="'+g.title+'，'+(g.plan||g.year+' 年')+'" data-game="'+i+'"><figure><img src="'+src(g,0,true)+'" alt="" style="object-position:'+g.focus+'% center"></figure><span>'+g.title+'</span></button>').join('');
 $('total').textContent=pad(n);
}
function slideStrip(behavior='smooth'){
 if(hero.hidden)return;
 const tile=strip.children[selected];
 const a=strip.getBoundingClientRect(), b=tile.getBoundingClientRect();
 const w=tile.offsetWidth+parseFloat(getComputedStyle(strip).columnGap);
 if(b.left<a.left+5||b.right>a.right-5||selected===0){
  const centre=window.innerWidth<760 ? 0 : 1;
  strip.scrollTo({left:selected===0?0:Math.max(0,(selected-centre)*w),behavior:reduce.matches?'instant':behavior});
 }
}
function select(i,force=false){
 i=wrap(i,n);
 if(i===selected&&!force){slideStrip();return}
 selected=i;
 const g=games[i];
 setScene(g);
 const meta=(g.plan?'预计 ':'')+'<b>'+g.year+'</b>';
 const size={elden:7.25,ds3:6.15,blood:6.2,sekiro:7.1,ac6:4.74,night:6.06,ds1:6.7,ds2:6.36,demon:5.6,dusk:4.96,vigil:5.26}[g.id];
 const copy=$('copy');copy.classList.remove('in');
 copy.innerHTML='<p class="meta"><span class="rule"></span><span>'+meta+'</span><em></em>'+g.genre+'</p>'+
 '<h1 style="--size:'+size+'vw"><span class="main-title">'+g.en+'</span>'+(g.sub?'<small>'+g.sub+'</small>':'')+'</h1>'+
 '<p class="zh">'+g.title+'</p><p class="lead">'+g.lead.split('|').map(t=>'<span>'+t+'</span>').join('')+'</p>';
 void copy.offsetWidth;
 copy.classList.add('in');
 $('trailer').href=filmURL(g);$('trailer').title='在 YouTube 观看《'+g.title+'》官方预告';
 $('current').textContent=pad(i+1);$('progress').style.width=(i+1)/n*100+'%';
 [...strip.children].forEach((tile,k)=>{if(i===k)tile.setAttribute('aria-current','true');else tile.removeAttribute('aria-current')});
 slideStrip();audioSelect(g);
 for(const k of [i+1,i-1]){const t=new Image();t.fetchPriority='low';t.src=src(games[wrap(k,n)])}
}
$('prev').onclick=()=>select(selected-1);
$('next').onclick=()=>select(selected+1);
strip.onclick=e=>{const t=e.target.closest('.tile');if(t)select(+t.dataset.game)};
let lastScroll=0;
hero.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('#strip')&&Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
 const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
 if(Math.abs(d)<(e.deltaMode?1:18)||performance.now()-lastScroll<780)return;
 lastScroll=performance.now();select(selected+Math.sign(d));
},{passive:true});
function swipe(el,fn){
 let start=null;
 el.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||e.target.closest('button,a')){start=null;return}
  const a=e.touches[0];start=[a.clientX,a.clientY]
 },{passive:true});
 el.addEventListener('touchend',e=>{
  if(!start)return;const a=e.changedTouches[0],dx=start[0]-a.clientX,dy=start[1]-a.clientY;
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5) fn(Math.sign(dx));
  start=null;
 },{passive:true});
}
swipe($('stage'),delta=>select(selected+delta));
window.addEventListener('resize',()=>slideStrip('instant'));
function titleBlock(ch,en){return '<div class="section-title"><p class="meta"><i class="rule"></i>'+en+'</p><h1>'+ch+'</h1></div>'}
function drawYears(){
 $('years').innerHTML='<div class="pagesize">'+titleBlock('发行年表','Chronology')+
 '<div class="history"><div class="yearlist">'+yearOrder.map(k=>{
  const g=games[k];
  return '<button class="year" data-year="'+k+'"><span class="date">'+g.year+'</span><i></i><img loading="lazy" src="'+src(g,0,true)+'" alt=""><span class="y-name">'+g.title+(g.plan?'<small>待发售</small>':'')+'</span><span class="y-type">'+g.genre+'</span></button>'
 }).join('')+'</div><div class="preview"></div></div>'+foot+'</div>';
 const preview=document.querySelector('.preview');
 const showPreview=i=>{
  if(preview.dataset.id==i)return;
  document.querySelectorAll('.year').forEach(y=>y.classList.toggle('over',+y.dataset.year===i));
  const g=games[i];preview.dataset.id=i;
  preview.innerHTML='<button data-year="'+i+'"><figure><img src="'+src(g)+'" alt="'+g.title+'"></figure><p class="eyebrow">'+(g.plan||g.year+' 年')+'　 /　'+g.genre+'</p><h2>'+(g.full||g.title)+'</h2><p>'+g.lead.replace('|','')+'</p><span class="inline">'+icon('book')+'阅读作品档案</span></button>';
 };
 document.querySelectorAll('.year').forEach(btn=>{
  btn.onmouseenter=btn.onfocus=()=>showPreview(+btn.dataset.year);
 });
 showPreview(selected);
}
$('years').onclick=e=>{const btn=e.target.closest('[data-year]');if(btn)openDetail(+btn.dataset.year)};
function drawGallery(){
 const current = filter===-1?'全部作品':games[filter].title;
 $('gallery').innerHTML='<div class="pagesize"><div class="galleryHead">'+titleBlock('视觉画廊','Gallery')+
  '<div class="galleryTools"><div class="filter"><select id="choose" aria-label="筛选画廊作品"><option value="-1">全部作品</option>'+
  games.map((g,i)=>'<option value="'+i+'" '+(filter===i?'selected':'')+'>'+g.title+'</option>').join('')+
  '</select>'+icon('next')+'</div><button id="showAll" class="inline">'+icon('play')+'自动放映</button></div></div><div id="galleryGrid" aria-label="'+current+'"></div>'+foot+'</div>';
 $('choose').onchange=()=>{filter=Number($('choose').value);drawGrid();audioSelect(currentAudioGame())};
 $('showAll').onclick=()=>openArt(artList,0,true);
 drawGrid();
}
const groupFor=i=>games[i].captions.map((_,j)=>[i,j]);
function drawGrid(){
 artList=filter===-1?games.flatMap((g,i)=>groupFor(i)):groupFor(filter);
 const grid=$('galleryGrid');grid.setAttribute('aria-label',filter<0?'全部作品':games[filter].title);
 grid.classList.toggle('single',filter>=0);
 grid.innerHTML=artList.map(([i,j],index)=>{
  const g=games[i];
  return '<button class="still" data-still="'+index+'"><figure><img alt="" loading="lazy" src="'+src(g,j,true)+'"></figure><span>'+g.captions[j]+'</span><small>'+g.title+'</small></button>';
 }).join('');
 grid.onclick=e=>{const btn=e.target.closest('.still');if(btn)openArt(artList,+btn.dataset.still)};
}
function currentAudioGame(){
 return games[page==='gallery'&&filter!==-1?filter:selected];
}
function go(dest){
 page=dest;document.body.dataset.page=page;
 for(const id of ['tour','years','gallery']) $(id).hidden=id!==dest;
 document.querySelectorAll('nav button').forEach(btn=>btn.dataset.page===dest?btn.setAttribute('aria-current','page'):btn.removeAttribute('aria-current'));
 if(page==='years')drawYears();
 if(page==='gallery')drawGallery();
 if(page==='tour')slideStrip('instant');
 $(dest).scrollTop=0;
 audioSelect(currentAudioGame());
}
document.querySelectorAll('nav button').forEach(btn=>btn.onclick=()=>go(btn.dataset.page));
$('logo').onclick=()=>{go('tour');select(0)};
$('explore').onclick=()=>openDetail(selected);
function openDetail(index){
 const g=games[index];openGame=index;
 const mini=g.captions.map((desc,j)=>'<button data-enlarge="'+j+'" aria-label="放大，'+desc+'"><img src="'+src(g,j,true)+'" alt="'+desc+'"></button>').join('');
 detail.innerHTML='<div class="closepin"><button class="circle close" id="closeDetail" aria-label="关闭作品档案">'+icon('close')+'</button></div><article>'+
  '<div class="chapter-art"><img alt="'+g.captions[0]+'" src="'+src(g)+'" style="object-position:'+g.focus+'% center"><div><span>'+g.en+(g.sub?' · '+g.sub:'')+'</span><h2>'+g.title+'</h2></div></div>'+
  '<div class="story"><p class="meta"><span class="rule"></span>'+(g.plan||g.year+' 年')+'<em></em>'+g.genre+'</p>'+
  '<h2>'+g.theme+'</h2><p>'+g.story+'</p><h3>玩法特色</h3><p>'+g.play+'</p>'+
  '<h3>'+(g.plan?'预告看点':'漫游提示')+'</h3><p>'+g.note+'</p>'+
  '<div class="filmstrip">'+mini+'</div><p class="systems">'+(g.full?g.full+'<br>':'')+g.platform+'</p>'+
  '<div class="storylinks">'+ext(g.url,icon('link')+'作品官网')+ext(filmURL(g),icon('play')+'官方预告')+
  (page==='years'?'<button class="plink" id="jump">'+icon('compass')+'进入巡礼</button>':'')+'</div></div></article>';
 if(!detail.open)detail.showModal();
 detail.scrollTop=0;
 $('closeDetail').onclick=()=>detail.close();
 if($('jump'))$('jump').onclick=()=>{detail.close();go('tour');select(index)};
 detail.querySelectorAll('[data-enlarge]').forEach(btn=>btn.onclick=()=>openArt(groupFor(index),+btn.dataset.enlarge));
 audioSelect(g);
}
detail.onclose=()=>audioSelect(games[selected]);
detail.onclick=e=>{if(e.target===detail)detail.close()};
let slides=[], artToken=0;
function openArt(entries,index,auto=false){
 slides=entries;viewer.showModal();showArt(index);
 if(auto)toggleAuto();
}
function showArt(index){
 galleryIndex=wrap(index,slides.length);
 const [i,j]=slides[galleryIndex], g=games[i];
 const token=++artToken;
 const now=new Image(), wrapArt=$('bigArt');
 now.alt=g.captions[j];now.src=src(g,j);
 const present=()=>{
  if(token!==artToken || !viewer.open)return;
  wrapArt.append(now);
  setTimeout(()=>{while(now.previousElementSibling)now.previousElementSibling.remove()},530);
 };
 if(now.complete)present(); else now.onload=present;
 $('caption').innerHTML='<span>'+g.title+'</span><h2>'+g.captions[j]+'</h2>';
 $('imageCount').textContent=pad(galleryIndex+1)+'  /  '+pad(slides.length);
 audioSelect(g);
 const [m,l]=slides[wrap(galleryIndex+1,slides.length)]; const nextArt=new Image();nextArt.src=src(games[m],l);
 if(autoTimer)restartAuto();
}
function restartAuto(){
 clearInterval(autoTimer);autoTimer=setInterval(()=>{if(!document.hidden)showArt(galleryIndex+1)},6000);
}
function toggleAuto(){
 if(autoTimer){clearInterval(autoTimer);autoTimer=0}else restartAuto();
 const btn=$('auto');btn.innerHTML=icon(autoTimer?'pause':'play');btn.setAttribute('aria-pressed',!!autoTimer);
 btn.title=autoTimer?'暂停放映':'自动放映';btn.setAttribute('aria-label',btn.title);
}
$('auto').onclick=toggleAuto;
$('clean').onclick=$('bigArt').onclick=()=>viewer.classList.toggle('quiet');
$('exit').onclick=()=>viewer.close();
$('backArt').onclick=()=>showArt(galleryIndex-1);$('forwardArt').onclick=()=>showArt(galleryIndex+1);
swipe($('screen'),d=>showArt(galleryIndex+d));
viewer.onclose=()=>{
 if(autoTimer)toggleAuto();
 viewer.classList.remove('quiet');$('bigArt').textContent='';
 audioSelect(detail.open?games[openGame]:currentAudioGame());
};
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey||e.target.tagName==='SELECT'||e.defaultPrevented)return;
 let step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
 if(viewer.open){
  if(step){e.preventDefault();showArt(galleryIndex+step)}
  if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();toggleAuto()}
  if(e.key==='Tab')viewer.classList.remove('quiet');
  return;
 }
 if(detail.open)return;
 if(e.key==='Escape'&&page!=='tour')go('tour');
 if(page==='tour'&&step){e.preventDefault();select(selected+step);if(strip.contains(document.activeElement))strip.children[selected].focus({preventScroll:true})}
});
const audioButton=$('audio');
audioButton.onclick=async()=>{
 audioButton.disabled=true;
 try{
  const on=await ambience.toggle(currentAudioGame());
  audioButton.setAttribute('aria-pressed',on);audioButton.title=on?'关闭环境音':'开启环境音';
 }catch(err){notice('当前浏览器无法开启环境音')}
 finally{audioButton.disabled=false}
};
const fs=$('full');
function updateFull(){
 const on=document.fullscreenElement||document.webkitFullscreenElement;
 fs.innerHTML=icon(on?'small':'full');fs.title=on?'退出全屏':'进入全屏';fs.setAttribute('aria-label',fs.title);
}
document.addEventListener('fullscreenchange',updateFull);document.addEventListener('webkitfullscreenchange',updateFull);
function expandView(){
 if(page==='gallery') openArt(artList,0);
 else if(page==='years'){
  const chosen=Number(document.querySelector('.preview').dataset.id);
  openArt(yearOrder.map(k=>[k,0]),yearOrder.indexOf(chosen));
 }
 else openArt(games.map((_,index)=>[index,0]),selected);
}
fs.onclick=async()=>{
 const el=document.documentElement;
 if(document.fullscreenElement||document.webkitFullscreenElement){
  try{ await (document.exitFullscreen||document.webkitExitFullscreen).call(document) }
  catch{notice('按 Esc 退出全屏')}
  return;
 }
 if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled) return expandView();
 try{
  await (el.requestFullscreen||el.webkitRequestFullscreen).call(el);
 }catch{
  expandView();
 }
};
if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled){
 fs.title='沉浸看图';fs.setAttribute('aria-label',fs.title);
}
drawStrip();select(0,true);
function alignPoster(){
 if(!hero.hidden){
  const feature=document.querySelector('.feature');
  document.documentElement.style.setProperty('--copy-start',feature.offsetTop+'px');
 }
}
const framing=new ResizeObserver(alignPoster);
framing.observe(document.querySelector('.feature'));
framing.observe($('stage'));
alignPoster();
// Ambient motes, kept separate from the still artwork.
(()=>{
 const el=$('dust'),ctx=el.getContext('2d');
 let w=0,h=0,particles=[],last=0,t=0;
 const fit=()=>{
  const scale=Math.min(1.5,devicePixelRatio||1); w=innerWidth;h=innerHeight;
  el.width=w*scale;el.height=h*scale;ctx.setTransform(scale,0,0,scale,0,0);
  particles=Array.from({length:Math.min(126,Math.round(w*h/9800))},()=>({
   x:Math.random()*w,y:Math.random()*h,phase:Math.random()*6.28,speed:3+Math.random()*10,r:Math.random()**2*1.35+.36
  }));
 };
 const frame=now=>{
  requestAnimationFrame(frame);
  if(reduce.matches||document.hidden||detail.open||viewer.open||now-last<32)return;
  const d=Math.min((now-last)/1000,.1);last=now;t+=d;
  ctx.clearRect(0,0,w,h);
  const rgb=activeColor.join(',');
  ctx.fillStyle='rgb('+rgb+')';ctx.shadowColor='rgb('+rgb+')';
  for(const p of particles){
   p.x+=d*(2+Math.sin(t*.28+p.phase)*5);p.y-=d*p.speed;
   if(p.y<0||p.x>w){p.x=Math.random()*w;p.y=h}
   let lit=Math.sin(p.phase+t*p.speed*.09);
   ctx.globalAlpha=(.36+.26*lit)*Math.min(1,p.y/(h*.16),(h-p.y)/(h*.24));
   ctx.shadowBlur=p.r>1?6:0;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.67,p.r*1.05,.6,0,Math.PI*2);ctx.fill();
  }
 };
 if(ctx){fit();addEventListener('resize',fit);requestAnimationFrame(frame)}
})();
