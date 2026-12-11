'use strict';
const DATA=JSON.parse(document.getElementById('pitch-data').textContent);
const $=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll('[role="tab"]')];
const panels=[...document.querySelectorAll('[role="tabpanel"]')];
const mmss=s=>Math.floor(Math.max(0,s)/60)+':'+String(Math.floor(Math.max(0,s)%60)).padStart(2,'0');
let current=0,readAll=false,deckOnly=false,demoInTab=false;
const mobileReaderQuery=window.matchMedia('(max-width:800px), (max-width:1100px) and (hover:none) and (pointer:coarse)');
let mobileReader=false,desktopReadingState=null,mobilePitchPosition=null,readerFrame=0;
function activateTab(id,focus=false){
  const selected=tabs.find(t=>t.id===id)||tabs[0];
  const enteringPitch=$('panel-pitch').hidden&&selected.id==='tab-pitch';
  if(mobileReader&&!$('panel-pitch').hidden&&selected.id!=='tab-pitch'){
    mobilePitchPosition={slide:current,scrollY:window.scrollY};
  }
  tabs.forEach(t=>{const on=t===selected;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;});
  panels.forEach(p=>p.hidden=p.id!==selected.getAttribute('aria-controls'));
  document.body.classList.toggle('mobile-pitch',mobileReader&&!$('panel-pitch').hidden);
  const returningToPitch=demoInTab&&selected.id==='tab-pitch';
  if(returningToPitch)current=DATA.demoSlide-1;
  placeDemo(selected.id==='tab-demo',selected.id==='tab-demo'||selected.id==='tab-pitch');
  if(returningToPitch)showSlide(current,!mobileReader);
  if(selected.id!=='tab-pitch'&&selected.id!=='tab-demo')pauseDeckVideos();
  if(mobileReader&&returningToPitch){
    measureReader();
    window.scrollTo({top:0,behavior:'instant'});
  }else if(mobileReader&&enteringPitch&&mobilePitchPosition){
    showSlide(mobilePitchPosition.slide,false);
    measureReader();
    window.scrollTo({top:mobilePitchPosition.scrollY,behavior:'instant'});
  }else window.scrollTo(0,0);
  queueReaderUpdate();
  if(focus)selected.focus();
  if(selected.id==='tab-questions'&&focus)$('search').focus();
}
tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>activateTab(tab.id));
  tab.addEventListener('keydown',ev=>{
    let n=null;
    if(ev.key==='ArrowRight')n=(i+1)%tabs.length;
    if(ev.key==='ArrowLeft')n=(i-1+tabs.length)%tabs.length;
    if(ev.key==='Home')n=0;if(ev.key==='End')n=tabs.length-1;
    if(n!==null){ev.preventDefault();ev.stopPropagation();activateTab(tabs[n].id,true);}
  });
});
const blocks=[...document.querySelectorAll('.scriptblock')];
const media=[...document.querySelectorAll('.slidemedia')];
const deckVideos=[...document.querySelectorAll('.demo-video')];
if(DATA.localDemo){
  let localDemoUrl=null;
  document.querySelectorAll('[data-local-demo-input]').forEach(input=>input.addEventListener('change',()=>{
    const file=input.files?.[0];if(!file)return;
    if(localDemoUrl)URL.revokeObjectURL(localDemoUrl);
    localDemoUrl=URL.createObjectURL(file);
    deckVideos.forEach(video=>{video.pause();video.src=localDemoUrl;video.load();});
    document.querySelectorAll('[data-local-demo-status]').forEach(status=>status.textContent=file.name+' is ready.');
  }));
}
const demoMedia=document.querySelector('.demo-slide');
const demoHome=demoMedia?.parentElement;
const demoNextSibling=demoMedia?.nextSibling;
const demoTabStage=$('demo-tab-stage');
const jumps=[...document.querySelectorAll('.jump button')];
const ASSETS_BASE=DATA.assetsBase||'pitch-assets';
const filesDialog=$('presentation-files-dialog');
const filesButton=$('open-presentation-files');
if(filesDialog&&filesButton){
  filesButton.addEventListener('click',()=>filesDialog.showModal());
  filesDialog.querySelector('.files-close').addEventListener('click',()=>filesDialog.close());
  filesDialog.addEventListener('click',event=>{
    const rect=filesDialog.getBoundingClientRect();
    if(event.target===filesDialog&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))filesDialog.close();
  });
  filesDialog.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const focusable=[...filesDialog.querySelectorAll('a[href],button:not([disabled])')];
    const first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  filesDialog.addEventListener('close',()=>{
    const target=filesButton.getClientRects().length?filesButton:tabs.find(tab=>tab.getAttribute('aria-selected')==='true');
    target?.focus({preventScroll:true});
  });
}
const roomKey=name=>DATA.storagePrefix?DATA.storagePrefix+':'+name:null;
const PRESENTER_KEY=roomKey('presenter')||'kairos-pitch-presenter-v1';
function setPresenter(key,persist=false){
  const chosen=Object.hasOwn(DATA.presenters,key)?key:DATA.defaultPresenter;
  const person=DATA.presenters[chosen],script=DATA.scripts[chosen];
  $('presenter').value=chosen;
  $('presenter-summary').textContent=person.name+' presenting';
  $('spoken-total').textContent=script.words;
  blocks.forEach((block,i)=>{
    const section=script.slides[i];
    block.querySelector('.speaker').textContent=section.speaker;
    block.querySelector('.say').replaceChildren(...section.paragraphs.map(text=>{
      const paragraph=document.createElement('p');paragraph.textContent=text;return paragraph;
    }));
    block.querySelector('.delivery-note').textContent=section.cue;
    block.querySelector('.spoken-words').textContent=section.words+' spoken words';
  });
  const scriptUrl=(DATA.scriptUrls&&DATA.scriptUrls[chosen])||null;
  document.querySelectorAll('.presenter-script').forEach(link=>{
    if(DATA.scriptUrls){link.hidden=!scriptUrl;if(scriptUrl)link.href=scriptUrl;}else link.href=ASSETS_BASE+'/pitch-script-'+chosen+'.md';
    link.textContent='Download '+person.name+'’s script ↓';
  });
  document.querySelectorAll('[data-file-script]').forEach(link=>{
    if(DATA.scriptUrls){link.hidden=!scriptUrl;if(scriptUrl)link.href=scriptUrl;}else link.href=ASSETS_BASE+'/pitch-script-'+chosen+'.md';
    link.querySelector('[data-file-script-name]').textContent='For '+person.name;
  });
  if(persist){try{localStorage.setItem(PRESENTER_KEY,chosen);}catch{}}
  queueReaderUpdate();
}
let savedPresenter=DATA.defaultPresenter;
try{savedPresenter=localStorage.getItem(PRESENTER_KEY)||savedPresenter;}catch{}
setPresenter(savedPresenter);
$('presenter').addEventListener('change',()=>setPresenter($('presenter').value,true));
const LAST=DATA.slides.at(-1).end;
let elapsed=0,startedAt=null,interval=null;
function seconds(){return elapsed+(startedAt===null?0:(performance.now()-startedAt)/1000);}
function pauseDeckVideos(){deckVideos.forEach(video=>video.pause());}
function placeDemo(inTab,visible){
  if(!demoMedia||!demoTabStage)return;
  const destination=inTab?demoTabStage:demoHome;
  const before=inTab?null:demoNextSibling;
  const video=deckVideos[0];
  const playing=!video.paused&&!video.ended,position=video.currentTime;
  if(demoMedia.parentElement!==destination){
    if(typeof destination.moveBefore==='function')destination.moveBefore(demoMedia,before);
    else destination.insertBefore(demoMedia,before);
    if(video.readyState>0&&Math.abs(video.currentTime-position)>.01)video.currentTime=position;
    if(playing&&visible&&video.paused)video.play().catch(()=>{});
  }
  demoInTab=inTab;
  demoMedia.hidden=!inTab&&current!==DATA.demoSlide-1;
}
function paintClock(){
  const t=seconds();$('clock').textContent=mmss(t);
  if(DATA.timingSet===false)return;
  $('meterfill').style.width=Math.min(100,100*t/LAST)+'%';
  $('meterfill').classList.toggle('over',t>LAST);
  const planned=DATA.slides.findIndex(s=>t>=s.start&&t<s.end);
  const status=$('clock-status');status.classList.remove('late');
  if(t===0){status.textContent='Ready. Start the clock when you begin speaking.';return;}
  if(t>=LAST){const over=Math.ceil(t-LAST);status.textContent=over>0?'Past the planning time by '+over+'s. Finish the thought, then take questions.':'Planning time reached. Finish the thought, then take questions.';status.classList.add('late');return;}
  if(planned===current){status.textContent='On the planned slide · '+Math.max(0,Math.ceil(DATA.slides[current].end-t))+'s until the next section.';}
  else if(planned>current){status.textContent='The planning clock is on slide '+(planned+1)+'. Keep a natural pace and use the short route if needed.';status.classList.add('late');}
  else{status.textContent='You are ahead of the plan. Leave room for the receipt moment.';}
}
function showSlide(n,scroll=true){
  const previous=current;
  current=Math.max(0,Math.min(DATA.slides.length-1,n));
  media.forEach(item=>{
    if(item===demoMedia&&demoInTab){item.hidden=false;return;}
    item.hidden=Number(item.dataset.slide)!==current+1;
    if(item.hidden)item.querySelectorAll('video').forEach(video=>video.pause());
  });
  blocks.forEach((b,i)=>b.hidden=!readAll&&i!==current);
  jumps.forEach((b,i)=>b.setAttribute('aria-current',String(i===current)));
  $('prev').disabled=current===0;$('next').disabled=current===DATA.slides.length-1;
  $('current-label').textContent='Slide '+(current+1)+' of '+DATA.slides.length;
  if(DATA.slides[current].is_demo)$('current-label').textContent+=DATA.demoPlaceholder?' · Demo':' · demo recording';
  $('mobile-prev').disabled=current===0;
  $('mobile-next').disabled=current===DATA.slides.length-1;
  $('mobile-position').textContent='Slide '+(current+1)+' of '+DATA.slides.length;
  paintClock();
  if(mobileReader&&scroll&&previous!==current){
    window.scrollTo({top:0,behavior:'instant'});
    if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof $('script-paper').animate==='function'){
      $('script-paper').getAnimations?.().forEach(animation=>animation.cancel());
      $('script-paper').animate([
        {opacity:.85,transform:'translateX('+(current>previous?24:-24)+'px)'},
        {opacity:1,transform:'translateX(0)'}
      ],{duration:160,easing:'ease-out'});
    }
  }
  if(readAll&&scroll)blocks[current].scrollIntoView({behavior:'smooth',block:'start'});
}
$('prev').addEventListener('click',()=>showSlide(current-1));
$('next').addEventListener('click',()=>showSlide(current+1));
$('mobile-prev').addEventListener('click',()=>showSlide(current-1));
$('mobile-next').addEventListener('click',()=>showSlide(current+1));
jumps.forEach((b,i)=>b.addEventListener('click',()=>showSlide(i)));
function toggleClock(){
  if(startedAt!==null){elapsed=seconds();startedAt=null;clearInterval(interval);$('clock-toggle').textContent='Resume';}
  else{startedAt=performance.now();interval=setInterval(paintClock,200);$('clock-toggle').textContent='Pause';}
  paintClock();
}
$('clock-toggle').addEventListener('click',toggleClock);
$('clock-reset').addEventListener('click',()=>{elapsed=0;startedAt=null;clearInterval(interval);$('clock-toggle').textContent='Start';paintClock();});
function setReadAll(on,scroll=true){
  readAll=mobileReader?false:on;$('script-paper').classList.toggle('readall',readAll);
  $('one-slide').classList.toggle('on',!readAll);$('read-through').classList.toggle('on',readAll);
  $('one-slide').setAttribute('aria-pressed',String(!readAll));$('read-through').setAttribute('aria-pressed',String(readAll));
  showSlide(current,scroll);
  queueReaderUpdate();
}
$('one-slide').addEventListener('click',()=>setReadAll(false));
$('read-through').addEventListener('click',()=>setReadAll(true));
$('deck-mode').addEventListener('click',()=>{
  if(mobileReader)return;
  deckOnly=!deckOnly;document.body.classList.toggle('deckonly',deckOnly);
  $('deck-mode').textContent=deckOnly?'Show script':'Deck only';
  $('deck-mode').setAttribute('aria-pressed',String(deckOnly));
});
$('fullscreen').addEventListener('click',async()=>{
  if(mobileReader)return;
  try{if(document.fullscreenElement)await document.exitFullscreen();else await $('deck-view').requestFullscreen();}
  catch{deckOnly=true;document.body.classList.add('deckonly');$('deck-mode').textContent='Show script';$('deck-mode').setAttribute('aria-pressed','true');}
});
showSlide(0);

// Desktop Read through follows the script. Mobile always keeps one page selected.
function measureReader(){
  if(!mobileReader)return;
  const root=document.documentElement;
  const header=Math.ceil(document.querySelector('.top').getBoundingClientRect().height);
  const preview=Math.ceil($('deck-view').getBoundingClientRect().height);
  root.style.setProperty('--reader-header',header+'px');
  root.style.setProperty('--reader-preview',preview+'px');
}
function queueReaderUpdate(){
  if(mobileReader){measureReader();return;}
  if(!readAll||deckOnly||readerFrame||$('panel-pitch').hidden)return;
  readerFrame=requestAnimationFrame(()=>{
    readerFrame=0;
    if(mobileReader||!readAll||deckOnly||$('panel-pitch').hidden)return;
    const header=document.querySelector('.top').getBoundingClientRect().bottom;
    const readingLine=header+24;
    let active=0;
    for(let i=0;i<blocks.length;i++){
      if(blocks[i].getBoundingClientRect().top<=readingLine)active=i;
      else break;
    }
    const atEnd=$('script-paper').getBoundingClientRect().bottom<=window.innerHeight&&blocks[0].getBoundingClientRect().top<readingLine;
    if(atEnd)active=blocks.length-1;
    if(active!==current)showSlide(active,false);
  });
}
function setMobileReader(){
  const on=mobileReaderQuery.matches;
  if(on===mobileReader){queueReaderUpdate();return;}
  if(on)desktopReadingState={readAll,deckOnly};
  mobileReader=on;
  document.body.classList.toggle('mobile-reader',on);
  document.body.classList.toggle('mobile-pitch',on&&!$('panel-pitch').hidden);
  document.documentElement.classList.toggle('mobile-reader-page',on);
  deckOnly=on?false:desktopReadingState.deckOnly;
  document.body.classList.toggle('deckonly',deckOnly);
  $('deck-mode').textContent=deckOnly?'Show script':'Deck only';
  $('deck-mode').setAttribute('aria-pressed',String(deckOnly));
  setReadAll(on?false:desktopReadingState.readAll,false);
  if(on){measureReader();queueReaderUpdate();}
  else{
    cancelAnimationFrame(readerFrame);readerFrame=0;
    document.documentElement.style.removeProperty('--reader-header');
    document.documentElement.style.removeProperty('--reader-preview');
    desktopReadingState=null;
    mobilePitchPosition=null;
  }
}
mobileReaderQuery.addEventListener('change',setMobileReader);
window.addEventListener('scroll',queueReaderUpdate,{passive:true});
window.addEventListener('resize',queueReaderUpdate,{passive:true});
window.visualViewport?.addEventListener('resize',queueReaderUpdate,{passive:true});
if(typeof ResizeObserver==='function'){
  const readerObserver=new ResizeObserver(queueReaderUpdate);
  [document.querySelector('.top'),$('deck-view'),$('script-paper')].forEach(element=>readerObserver.observe(element));
}
setMobileReader();

// All scripts, slide visuals and navigation code are already in this document.
// A swipe changes local visibility only; it never changes the URL or fetches data.
let swipe=null,swipeFrame=0;
const swipeSurface=$('main'),swipePaper=$('script-paper');
const swipeControl='a,button,input,select,textarea,video,audio,summary,[contenteditable]:not([contenteditable="false"])';
const hasSelection=()=>Boolean(window.getSelection()?.toString());
const reducedSwipeMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function resetSwipeVisual(settle=false){
  cancelAnimationFrame(swipeFrame);swipeFrame=0;
  const transform=swipePaper.style.transform;
  swipePaper.style.removeProperty('transform');
  document.body.classList.remove('swiping');
  if(settle&&transform&&!reducedSwipeMotion.matches&&typeof swipePaper.animate==='function'){
    swipePaper.animate([{transform},{transform:'translateX(0)'}],{duration:140,easing:'ease-out'});
  }
}
function cancelSwipe(){swipe=null;resetSwipeVisual();}
function beginSwipe(x,y,id,input,time,target){
  if(!mobileReader||$('panel-pitch').hidden||target.closest(swipeControl)||hasSelection()||
     x<16||x>window.innerWidth-16)return;
  cancelSwipe();
  swipePaper.getAnimations?.().forEach(animation=>animation.cancel());
  swipe={id,input,x,y,time,dx:0,horizontal:false};
}
function moveSwipe(x,y){
  if(!swipe)return;
  const dx=x-swipe.x,dy=Math.abs(y-swipe.y),distance=Math.abs(dx);
  // A little diagonal drift is normal. Only lock vertical when it clearly wins.
  if(!swipe.horizontal&&dy>12&&dy>distance*1.2){cancelSwipe();return;}
  if(!swipe.horizontal&&distance>8&&distance>dy*1.15){
    swipe.horizontal=true;document.body.classList.add('swiping');
  }
  swipe.dx=dx;
  if(swipe.horizontal&&!swipeFrame&&!reducedSwipeMotion.matches){
    swipeFrame=requestAnimationFrame(()=>{
      swipeFrame=0;if(!swipe)return;
      const atEdge=swipe.dx>0?current===0:current===DATA.slides.length-1;
      const travel=Math.max(-120,Math.min(120,swipe.dx*(atEdge?.2:1)));
      swipePaper.style.transform='translate3d('+travel+'px,0,0)';
    });
  }
}
function finishSwipe(x,y,time){
  const start=swipe;swipe=null;
  if(!start||!mobileReader||$('panel-pitch').hidden||hasSelection()){resetSwipeVisual(true);return;}
  const dx=x-start.x,dy=Math.abs(y-start.y),distance=Math.abs(dx);
  const threshold=Math.max(28,Math.min(44,window.innerWidth*.08));
  const quickFlick=distance>=18&&distance/Math.max(1,time-start.time)>=.35;
  const next=Math.max(0,Math.min(DATA.slides.length-1,current+(dx<0?1:-1)));
  const advance=start.horizontal&&distance>dy*1.1&&(distance>=threshold||quickFlick)&&next!==current;
  resetSwipeVisual(!advance);
  if(advance)showSlide(next);
}
// Touch events keep a slightly diagonal swipe from turning into a scroll before
// release. Pointer events cover pens and touch browsers without Touch Events.
swipeSurface.addEventListener('touchstart',event=>{
  if(event.touches.length!==1){cancelSwipe();return;}
  const touch=event.touches[0];
  beginSwipe(touch.clientX,touch.clientY,touch.identifier,'touch',event.timeStamp,event.target);
},{passive:true});
swipeSurface.addEventListener('touchmove',event=>{
  if(!swipe||swipe.input!=='touch')return;
  if(event.touches.length!==1){cancelSwipe();return;}
  const touch=event.touches[0];if(touch.identifier!==swipe.id)return;
  moveSwipe(touch.clientX,touch.clientY);
  if(swipe?.horizontal&&event.cancelable)event.preventDefault();
},{passive:false});
swipeSurface.addEventListener('touchend',event=>{
  if(!swipe||swipe.input!=='touch')return;
  const touch=[...event.changedTouches].find(t=>t.identifier===swipe.id);
  if(touch)finishSwipe(touch.clientX,touch.clientY,event.timeStamp);
},{passive:true});
swipeSurface.addEventListener('touchcancel',cancelSwipe,{passive:true});
swipeSurface.addEventListener('pointerdown',event=>{
  if(!event.isPrimary){cancelSwipe();return;}
  if(event.pointerType==='touch'&&'ontouchstart' in window)return;
  if(['touch','pen'].includes(event.pointerType))beginSwipe(event.clientX,event.clientY,event.pointerId,'pointer',event.timeStamp,event.target);
},{passive:true});
window.addEventListener('pointerdown',event=>{if(!event.isPrimary)cancelSwipe();},{passive:true});
window.addEventListener('pointermove',event=>{
  if(swipe?.input==='pointer'&&event.pointerId===swipe.id)moveSwipe(event.clientX,event.clientY);
},{passive:true});
window.addEventListener('pointerup',event=>{
  if(swipe?.input==='pointer'&&event.pointerId===swipe.id)finishSwipe(event.clientX,event.clientY,event.timeStamp);
},{passive:true});
window.addEventListener('pointercancel',()=>{if(swipe?.input==='pointer')cancelSwipe();},{passive:true});
window.addEventListener('blur',cancelSwipe);
document.addEventListener('visibilitychange',cancelSwipe);
mobileReaderQuery.addEventListener('change',cancelSwipe);

const cards=[...document.querySelectorAll('.qcard')];
const normalise=s=>s.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/\s+/g,' ');
const questionMap=new Map(DATA.questions.map(q=>[q.id,q]));
cards.forEach(c=>{const q=questionMap.get(c.dataset.id);c.dataset.search=normalise(q.question+' '+q.answer+' '+q.category);});
const STAR_KEY=roomKey('stars')||'kairos-cleva-prepitch-stars-v1';
let stars=new Set(),priorityOnly=false,starredOnly=false;
try{const saved=JSON.parse(localStorage.getItem(STAR_KEY)||'[]');if(Array.isArray(saved))stars=new Set(saved.filter(x=>questionMap.has(x)));}catch{}
function paintStars(){
  cards.forEach(c=>{const on=stars.has(c.dataset.id);c.classList.toggle('starred',on);const b=c.querySelector('.star');b.textContent=on?'★':'☆';b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',(on?'Unstar: ':'Star: ')+questionMap.get(c.dataset.id).question);});
  $('star-count').textContent=stars.size;
}
cards.forEach(c=>c.querySelector('.star').addEventListener('click',()=>{
  const id=c.dataset.id;if(stars.has(id))stars.delete(id);else stars.add(id);
  try{localStorage.setItem(STAR_KEY,JSON.stringify([...stars]));}catch{}
  paintStars();if(starredOnly)filterQuestions();
}));
function filterQuestions(){
  const query=normalise($('search').value.trim());const words=query.split(' ').filter(Boolean);
  const category=$('category').value;let count=0;
  cards.forEach(c=>{
    const q=questionMap.get(c.dataset.id);
    const hit=(!category||q.category===category)&&(!priorityOnly||q.priority)&&(!starredOnly||stars.has(q.id))&&words.every(w=>c.dataset.search.includes(w));
    c.hidden=!hit;if(hit)count++;
    if(query)c.querySelector('details').open=hit;
  });
  $('question-count').textContent=count+' of '+DATA.questions.length+' questions';
  $('empty').hidden=count!==0;$('clear-search').hidden=!query;
}
$('search').addEventListener('input',filterQuestions);$('category').addEventListener('change',filterQuestions);
$('clear-search').addEventListener('click',()=>{$('search').value='';filterQuestions();$('search').focus();});
$('priority-filter').addEventListener('click',()=>{priorityOnly=!priorityOnly;$('priority-filter').setAttribute('aria-pressed',String(priorityOnly));filterQuestions();});
$('star-filter').addEventListener('click',()=>{starredOnly=!starredOnly;$('star-filter').setAttribute('aria-pressed',String(starredOnly));filterQuestions();});
$('clear-filters').addEventListener('click',()=>{
  $('search').value='';$('category').value='';priorityOnly=false;starredOnly=false;
  $('priority-filter').setAttribute('aria-pressed','false');$('star-filter').setAttribute('aria-pressed','false');
  cards.forEach(c=>c.querySelector('details').open=false);filterQuestions();
});
$('expand-answers').addEventListener('click',()=>{
  const visible=cards.filter(c=>!c.hidden);const open=visible.some(c=>!c.querySelector('details').open);
  visible.forEach(c=>c.querySelector('details').open=open);$('expand-answers').textContent=open?'Collapse answers':'Expand answers';
});
paintStars();filterQuestions();
document.querySelectorAll('[data-priority-link]').forEach(b=>b.addEventListener('click',()=>{
  activateTab('tab-questions');priorityOnly=true;$('priority-filter').setAttribute('aria-pressed','true');filterQuestions();window.scrollTo(0,0);
}));

let demoElapsed=0,demoStart=null,demoInterval=null;
function paintDemo(){const t=demoElapsed+(demoStart===null?0:(performance.now()-demoStart)/1000);$('demo-clock').textContent=mmss(t);}
$('demo-start')?.addEventListener('click',()=>{
  if(demoStart!==null){demoElapsed+=(performance.now()-demoStart)/1000;demoStart=null;clearInterval(demoInterval);$('demo-start').textContent='Resume';}
  else{demoStart=performance.now();demoInterval=setInterval(paintDemo,200);$('demo-start').textContent='Pause';}paintDemo();
});
$('demo-reset')?.addEventListener('click',()=>{demoElapsed=0;demoStart=null;clearInterval(demoInterval);$('demo-start').textContent='Start';paintDemo();});
const checks=[...document.querySelectorAll('[data-check]')];const CHECK_KEY=roomKey('checks')||'kairos-shared-pitch-checks-v3';
try{const saved=JSON.parse(localStorage.getItem(CHECK_KEY)||'{}');checks.forEach(c=>c.checked=saved[c.dataset.check]===true);}catch{}
checks.forEach(c=>c.addEventListener('change',()=>{try{localStorage.setItem(CHECK_KEY,JSON.stringify(Object.fromEntries(checks.map(x=>[x.dataset.check,x.checked]))));}catch{}}));
$('print').addEventListener('click',()=>window.print());
let printOpen=[];
window.addEventListener('beforeprint',()=>{printOpen=[...document.querySelectorAll('details')].map(d=>[d,d.open]);printOpen.forEach(([d])=>d.open=true);});
window.addEventListener('afterprint',()=>printOpen.forEach(([d,open])=>d.open=open));
document.addEventListener('keydown',ev=>{
  if(filesDialog?.open)return;
  const editable=/^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO)$/.test(ev.target.tagName)||ev.target.isContentEditable;
  if(ev.key==='Escape'&&ev.target===$('search')){$('search').value='';filterQuestions();return;}
  if(editable||ev.altKey||ev.ctrlKey||ev.metaKey)return;
  if(ev.key==='/'){ev.preventDefault();activateTab('tab-questions');$('search').focus();return;}
  if($('panel-pitch').hidden)return;
  if(ev.key==='ArrowRight'||ev.key==='PageDown'){ev.preventDefault();showSlide(current+1);}
  if(ev.key==='ArrowLeft'||ev.key==='PageUp'){ev.preventDefault();showSlide(current-1);}
});
if(location.hash==='#questions')activateTab('tab-questions');
if(location.hash==='#demo')activateTab('tab-demo');
