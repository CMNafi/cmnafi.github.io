import { CircuitRace } from './circuitRace';
import { stops } from '../data/circuit';

const maps=Array.from(document.querySelectorAll<SVGSVGElement>('.track'));
const cards=Array.from(document.querySelectorAll<HTMLElement>('.details article'));
const steps=Array.from(document.querySelectorAll<HTMLElement>('.progress i'));
const mobile=matchMedia('(max-width:760px)');
const still=matchMedia('(prefers-reduced-motion:reduce)');
const tour=document.querySelector<HTMLButtonElement>('.lap')!;
const directory=document.querySelector<HTMLDialogElement>('#directory')!;
const wipe=document.querySelector<HTMLElement>('.wipe')!;
const buttons=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-step]'));
const routes=document.querySelectorAll<SVGAElement>('[data-stop]');
const count=stops.length;
let selected=-1,position=0,frame=0,timer=0,running=false,leaving=false;
let length=0,grid=0,stopsAt:number[]=[];
const race=new CircuitRace(paint);
const modeButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-mode]'));
const track=document.querySelector<HTMLElement>('.map')!;
const selector=document.querySelector<HTMLElement>('.selector')!;
const controls=document.querySelector<HTMLElement>('.cockpit')!;
const compactSpeed=document.querySelector<HTMLElement>('.compact-speed')!;

let path:SVGPathElement,car:SVGGElement,trail:SVGUseElement,guide:SVGUseElement;
const wrap=(v:number)=>((v%1)+1)%1;

function highlight(i:number) {
  if (selected===i) return;
  selected=i;
  cards.forEach((card,j)=>{
    card.hidden=i!==j;
    steps[j].className=i===j?'current':j<i?'visited':'';
  });
  routes.forEach(el=>{
    if(Number(el.dataset.stop)===i)el.setAttribute('aria-current','location');
    else el.removeAttribute('aria-current');
  });
}
function paint(v:number,speed=0,braking=false,slipping=false,slowDown=false) {
  position=wrap(v);
  const distance=length*position;
  const p=path.getPointAtLength(distance);
  const ahead=path.getPointAtLength(wrap(position+5/length)*length);
  const behind=path.getPointAtLength(wrap(position-5/length)*length);
  const angle=Math.atan2(ahead.y-behind.y,ahead.x-behind.x)*180/Math.PI;
  car.setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+angle+')');
  car.classList.toggle('braking',braking);
  car.classList.toggle('slipping',slipping && !still.matches);
  document.body.classList.toggle('slow-down',slowDown);
  document.body.classList.toggle('on-grid',race.active&&speed===0);
  if(race.active){
    const space=mobile.matches?22:36;
    const lookAhead=space*(1.35+speed/170);
    guide.setAttribute('stroke-dasharray',lookAhead+' '+(length-lookAhead));
    guide.setAttribute('stroke-dashoffset',String(-distance-space));
  }
  const tail=(mobile.matches ? .55 : 1)*(speed>0?Math.min(118,25+speed*.31):0);
  trail.setAttribute('stroke-dasharray',tail+' '+(length-tail));
  trail.setAttribute('stroke-dashoffset',String(tail-distance));
  trail.style.opacity=tail>0?'.75':'0';
}
function stopLap(){
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  running=false;
  tour.setAttribute('aria-pressed','false');
  tour.querySelector('span')!.textContent='Play story';
  tour.setAttribute('aria-label','Play story');
  tour.querySelector('path')!.setAttribute('d','M3 1L15 8L3 15Z');
}
function move(i:number,duration=600,done?:()=>void,direction=0) {
  cancelAnimationFrame(frame);
  highlight(i);
  const origin=position;
  const destination=wrap(stopsAt[i]-grid/length);
  let delta=wrap(destination-origin);
  if(delta>.001 && (direction<0 || (!direction && delta>.5)))delta--;
  const instant=still.matches||!duration||Math.abs(delta)<.001;
  const start=performance.now();
  function update(now:number) {
    const t=instant?1:Math.min(1,Math.max(0,(now-start)/duration));
    paint(origin+delta*t*t*(3-2*t),Math.round(240*4*t*(1-t)),t>.72&&t<.96);
    if(t<1)frame=requestAnimationFrame(update);
    else done?.();
  }
  update(start);
}
function setup(){
  const svg=maps[mobile.matches?1:0];
  path=svg.querySelector('[data-lap]')!;
  car=svg.querySelector('[data-car]')!;
  trail=svg.querySelector('[data-trail]')!;
  guide=svg.querySelector('[data-guide]')!;
  length=path.getTotalLength();
  let sum=0;
  stopsAt=Array.from(svg.querySelectorAll<SVGPathElement>('[data-segment]'),p=>{
    const start=sum/length;
    sum+=p.getTotalLength();
    return start;
  });
  svg.classList.add('ready');
  grid=mobile.matches?23:46;
  race.setTrack(path,length,grid);
  if(race.active)return;
  stopLap();
  move(Math.max(0,selected),0);
}
function changeMode(racing:boolean){
  if(leaving||race.active===racing)return;
  stopLap();
  document.body.classList.toggle('racing',racing);
  selector.hidden=racing;
  compactSpeed.hidden=controls.hidden=!racing;
  track.inert=racing;
  modeButtons.forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='race')===racing)));
  if(racing)race.enter();
  else{
    race.leave();
    move(selected,460);
  }
}
modeButtons.forEach(b=>b.onclick=()=>changeMode(b.dataset.mode==='race'));

function preview(i:number,dir=0){
  if(leaving||race.active)return;
  stopLap();
  move(i,510,undefined,dir);
}
function navigate(event:MouseEvent,i:number) {
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button!==0)return;
  event.preventDefault();
  if(leaving)return;
  if(race.active)changeMode(false);
  stopLap();leaving=true;
  directory.close();
  history.replaceState({...history.state,circuitTurn:i},'');
  try{sessionStorage.setItem('cmnafi.circuit.turn',String(i))}catch{}
  move(i,520,()=>{
    const open=()=>location.assign(stops[i].path);
    if(still.matches||!wipe.animate){open();return}
    const animation=wipe.animate([{transform:'translateX(-180%)'},{transform:'translateX(0)'}],{duration:310,easing:'cubic-bezier(.33,.05,.5,1)',fill:'forwards'});
    animation.onfinish=open;
  });
}
function lap(){
  if(leaving||race.active)return;
  if(running){stopLap();move(selected,260);return}
  running=true;
  tour.setAttribute('aria-pressed','true');
  tour.querySelector('span')!.textContent='Pause';
  tour.setAttribute('aria-label','Pause story');
  tour.querySelector('path')!.setAttribute('d','M2 2H14V14H2Z');
  let remaining=count;
  function next(){
    if(!running)return;
    if(remaining--<=0){stopLap();return}
    move((selected+1)%count,1080,()=>{
      if(running)timer=window.setTimeout(next,4000);
    },1);
  }
  next();
}
routes.forEach(a=>{
  const i=Number(a.dataset.stop);
  a.addEventListener('pointerenter',e=>{
    if(!running&&!race.active&&e.pointerType==='mouse'&&selected!==i)preview(i);
  });
  a.addEventListener('focus',()=>{if(a.matches(':focus-visible')&&selected!==i)preview(i)});
  a.addEventListener('click',e=>navigate(e,i));
});
cards.forEach((card,i)=>card.querySelector('a')!.addEventListener('click',e=>navigate(e,i)));
buttons.forEach(b=>b.onclick=()=>{
  const step=Number(b.dataset.step);
  preview((selected+step+count)%count,step);
});
tour.onclick=lap;
document.querySelector<HTMLButtonElement>('.index')!.onclick=()=>{if(race.active)race.pause();else{stopLap();move(selected,0)}directory.showModal()};
directory.querySelector('button')!.onclick=()=>directory.close();
directory.querySelectorAll<HTMLAnchorElement>('[data-link]').forEach(a=>a.onclick=e=>navigate(e,Number(a.dataset.link)));
directory.addEventListener('click',e=>{
  if(e.target!==directory)return;
  const box=directory.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)directory.close();
});
document.addEventListener('keydown',e=>{
  if(leaving||race.active||directory.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'){stopLap();move(selected,0);return}
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();
  const step=e.key==='ArrowLeft'?-1:1;
  preview((selected+step+count)%count,step);
  if((e.target as Element)?.closest('[data-stop],.details')){
    maps[mobile.matches?1:0].querySelector<SVGAElement>('[data-stop="'+selected+'"]')!.focus();
  }
});
mobile.addEventListener('change',()=>{if(!leaving)setup()});
still.addEventListener('change',()=>{if(!leaving)setup()});
window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  wipe.getAnimations().forEach(a=>a.cancel());
  leaving=false;changeMode(false);setup();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stopLap();move(selected,0)}});
let initial=0;
try{
  const back=(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type==='back_forward';
  const from=new URL(document.referrer||location.origin);
  if(back)initial=Number(history.state?.circuitTurn)||0;
  else
  if(from.origin===location.origin&&from.pathname!=='/'){
    const found=stops.findIndex(s=>from.pathname.startsWith(s.path));
    initial=from.pathname.startsWith('/play/cricket')?4:found>=0?found:Number(sessionStorage.getItem('cmnafi.circuit.turn'))||0;
  }
}catch{}
highlight(stops[initial]?initial:0);
setup();
if(!still.matches){
  position=wrap(position-.155);
  move(selected,1420,undefined,1);
}
