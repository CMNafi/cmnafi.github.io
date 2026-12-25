import {caption,chapter,format,matches,rate,seconds,type Filter} from './model';
import {drawFlat} from './flat';

const one=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!;
const all=<E extends HTMLElement=HTMLButtonElement>(s:string)=>Array.from(document.querySelectorAll<E>(s));
const flat=one<HTMLCanvasElement>('#flat'), canvas=one<HTMLCanvasElement>('#world');
const viewer=one('.viewer'), modal=one<HTMLDialogElement>('dialog');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const query=()=>Math.max(0,matches.findIndex(m=>m.id===new URL(location.href).searchParams.get('match')));
let index=query(),stage=0,playing=false,filter:Filter='all',t=0,time=0,angle=0;
let render:ReturnType<typeof import('./stage')['createStage']>|undefined;
let last=0,raf=0,finished=false,drag:{x:number;start:number;id:number}|null=null;
const play=one<HTMLButtonElement>('[data-play]'), jump=one<HTMLButtonElement>('[data-jump]'), toggle=one('[data-view]');
const next=one<HTMLButtonElement>('[data-next]'), back=one<HTMLButtonElement>('[data-back]');
const tabs=all('[data-stage]'),picks=all<HTMLAnchorElement>('[data-match]');
const reset=one('[data-reset]');
function button(){
  play.querySelector('span')!.textContent=playing?'Pause':stage===0?'Play story':finished?'Replay story':t>=1?'Play scene':'Resume';
  play.querySelector('path')!.setAttribute('d',playing?'M4 3H8V17H4ZM12 3H16V17H12Z':'M4 2L17 10 4 18Z');
  play.setAttribute('aria-pressed',String(playing));
}
function pause(){playing=false;last=0;button();refresh()}
function updateStats(){
  const m=matches[index], boundaries=m.fours!==null&&m.sixes!==null;
  if(!boundaries)filter='runs';
  const counts={four:m.fours??0,six:m.sixes??0};
  all('[data-filter]').forEach(b=>{
    const key=b.dataset.filter as Filter;
    b.hidden=!boundaries&&key!=='runs';
    b.setAttribute('aria-pressed',String(key===filter));
    if(key==='four'||key==='six')b.querySelector('span')!.textContent=String(counts[key]);
  });
  const sum=counts.four*4+counts.six*6;
  one('[data-total]').textContent=filter==='runs'?m.runs+' runs in gold · '+m.balls+' balls in blue · SR '+rate(m):
    (filter==='all'?sum:filter==='four'?counts.four*4:counts.six*6)+' of '+m.runs+' runs · Strike rate '+rate(m);
  one('[data-note]').textContent=filter==='runs'?'One dot per run and one per ball faced.':caption(m);
}
function show(i:number,auto=false){
  stage=i;playing=auto;angle=0;finished=false;filter='all';t=auto?0:1;time=0;last=0;
  const m=matches[index],copy=chapter(m,i);
  document.body.dataset.scene=String(i);
  one('[data-num]').textContent=String(index+1).padStart(2,'0');
  one('[data-event]').textContent=format(m)+' · '+m.competition;
  one('[data-runs]').textContent=String(m.runs);
  one('[data-star]').hidden=!m.notOut;
  one('[data-balls]').textContent=String(m.balls);
  one('[data-heading]').textContent=copy.title;
  one('[data-text]').textContent=copy.text;
  one('[data-team]').textContent=m.team;
  one('.stats').hidden=i!==4;
  jump.innerHTML=i===4?'Next story <span>→</span>':'See innings <span>↗</span>';
  back.disabled=i===0;
  next.setAttribute('aria-label',i===4?'Next story':'Next scene');
  tabs.forEach((b,j)=>{
    if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
    b.classList.toggle('past',j<i);
  });
  picks.forEach((a,j)=>{
    if(index===j)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
  });
  updateStats();button();refresh();
  if(!reduced.matches&&viewer.animate){
    viewer.animate([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:370,easing:'ease-out'});
    one('.words').animate([{opacity:.42},{opacity:1}],{duration:390});
  }
}
function select(i:number,scene=0,push=true){
  index=i;
  if(push){
    const u=new URL(location.href);u.searchParams.set('match',matches[i].id);
    if(u.href!==location.href)history.pushState({},'',u);
  }
  show(scene);
}
function simple(on:boolean){
  canvas.hidden=on;flat.hidden=!on;reset.hidden=on;toggle.hidden=!render;
  toggle.querySelector('span')!.textContent=on?'3D view':'2D view';
  viewer.tabIndex=on?-1:0;
  viewer.setAttribute('aria-label',on?'Illustrated scene':'3D scene. Drag or use left and right arrows to rotate. Home resets the camera.');
  viewer.classList.toggle('plan',on);
  refresh();
}
function refresh(){if(!raf&&!document.hidden&&!modal.open)raf=requestAnimationFrame(frame)}
function frame(now:number){
  raf=0;if(document.hidden||modal.open)return;
  // The poses are seekable. Keep the clock independent of render speed and
  // discard suspended time on pause, scene changes and background tabs.
  const dt=last?Math.max(0,now-last)/1000:0;last=now;
  if(playing&&stage>0){
    t=Math.min(1,t+dt/seconds[stage]);
    if(t===1){
      if(stage===4){playing=false;finished=true;button()}
      else show(stage+1,true);
    }
  }
  const still=reduced.matches;
  if(!still&&(playing||stage===0))time+=dt;
  tabs[stage].style.setProperty('--fill',100*t+'%');
  if(!canvas.hidden&&render){
    try{render(matches[index],stage,still?1:t,time,filter,angle,still)}
    catch(e){console.warn('Switching to the illustrated view',e);render=undefined;simple(true)}
  }
  if(!flat.hidden)drawFlat(flat,matches[index],stage,still?1:t,time,filter,angle);
  if(playing||(!reduced.matches&&stage===0&&time<3))refresh();
}
function advance(){
  if(stage===4)select((index+1)%matches.length);
  else show(stage+1,playing);
}
function run(){
  if(playing)return pause();
  if(stage===0||finished)return show(1,true);
  if(t>=1)t=0;
  last=0;playing=true;button();refresh();
}
back.onclick=()=>show(Math.max(0,stage-1),playing&&stage>1);
next.onclick=advance;
play.onclick=run;
jump.onclick=()=>stage===4?advance():show(4,true);
tabs.forEach((b,i)=>b.onclick=()=>show(i,playing&&i!==0));
picks.forEach((a,i)=>a.onclick=e=>{
  if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault(); select(i,stage===4?4:0);
  if(scrollY>80)scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});
});
all('[data-filter]').forEach(b=>b.onclick=()=>{
  filter=b.dataset.filter as Filter;playing=false;t=1;finished=false;
  updateStats();button();refresh();
});
one('[data-book]').onclick=()=>{pause();modal.showModal()};
one('[data-close]').onclick=()=>modal.close();
modal.addEventListener('close',refresh);
all('[data-pick]').forEach((b,i)=>b.onclick=()=>{modal.close();select(i,4)});
toggle.onclick=()=>simple(!canvas.hidden);
reset.onclick=viewer.ondblclick=()=>{angle=0;refresh()};
viewer.onpointerdown=e=>{
  if(canvas.hidden||e.button!==0)return;
  viewer.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,start:angle};
};
viewer.onpointermove=e=>{
  if(drag&&drag.id===e.pointerId){
    angle=drag.start-(e.clientX-drag.x)*.008;
    if(stage===1)angle=Math.max(-.52,Math.min(.79,angle));
    refresh();
  }
};
viewer.onlostpointercapture=()=>drag=null;
document.addEventListener('keydown',e=>{
  if(modal.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape')return pause();
  if(e.target===viewer&&e.key==='Home'){e.preventDefault();angle=0;refresh();return}
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  e.preventDefault();
  const dir=e.key==='ArrowRight'?1:-1;
  if(e.target===viewer){angle+=dir*.15;refresh();return}
  if(picks.includes(e.target as HTMLAnchorElement)){
    select((index+dir+matches.length)%matches.length,stage===4?4:0);
    picks[index].focus();return;
  }
  if(dir>0)advance();else back.click();
  if(tabs.includes(e.target as HTMLButtonElement))tabs[stage].focus();
});
window.addEventListener('popstate',()=>select(query(),0,false));
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(playing)pause();last=0}else refresh()});
reduced.addEventListener('change',()=>{pause();refresh()});
new ResizeObserver(refresh).observe(viewer);
canvas.addEventListener('webglcontextlost',()=>{render=undefined;simple(true)});
one('.timeline').hidden=one('.actions').hidden=one('[data-book]').hidden=false;
simple(true);
show(0);
if(canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})){
  import('./stage').then(({createStage})=>{render=createStage(canvas);simple(false)}).catch(()=>simple(true));
}
