// A guided time trial. Both map projections represent the same lap. Distances
// are in metres and velocities are in m/s until they reach the instruments.
const metres=1120;
const storageKey='cmnafi.circuit.best.v1';
const wrap=(x:number)=>(x%1+1)%1;
const formatTime=(s:number)=>{
  const ms=Math.round(s*1000);
  return Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
};
type Pedal='gas'|'brake';
type Paint=(position:number,speed:number,braking:boolean,slipping:boolean,slowDown:boolean)=>void;
const one=<T extends HTMLElement>(s:string)=>document.querySelector<T>(s)!;

export class CircuitRace {
  active=false;
  private distance=0;
  private speed=0;
  private elapsed=0;
  private lap=1;
  private best=Infinity;
  private frame=0;
  private last=0;
  private lastLap=0;
  private auto=false;
  private paused=false;
  private start=0;
  private limits:number[]=[];
  private inputs=new Map<string,Pedal>();
  private throttlePulse=0;
  private brakePulse=0;
  private clock=one('[data-clock]');
  private counter=one('[data-lap-count]');
  private record=one('[data-best]');
  private gear=one('[data-gear]');
  private note=one('.instructions');
  private bar=one('.lap-meter i');
  private autoButton=one<HTMLButtonElement>('[data-auto]');
  private pedals=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-input]'));
  private leds=Array.from(document.querySelectorAll<SVGElement>('[data-rpm]'));
  private speedometers=Array.from(document.querySelectorAll('[data-speed]'));
  private paint:Paint;
  constructor(paint:Paint){
    this.paint=paint;
    try {
      const value=Number(localStorage.getItem(storageKey));
      if(Number.isFinite(value)&&value>0)this.best=value;
    }catch{}
    this.autoButton.onclick=()=>this.toggleAuto();
    one('[data-reset]').onclick=()=>this.reset();
    for(const el of this.pedals){
      const pedal=el.dataset.input as Pedal;
      el.oncontextmenu=e=>e.preventDefault();
      el.onpointerdown=e=>{
        if(e.button!==0 || !this.active)return;
        el.setPointerCapture(e.pointerId);
        this.press('p'+e.pointerId,pedal);
      };
      el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>this.release('p'+e.pointerId);
      el.onclick=e=>{if(e.detail===0){this.press('click',pedal);this.release('click')}};
    }
    const keys:Record<string,Pedal>={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake'};
    document.addEventListener('keydown',e=>{
      if(!this.active||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
      if(keys[e.code]){
        e.preventDefault();
        if(!e.repeat)this.press(e.code,keys[e.code]);
      }else if(e.code==='KeyR'&&!e.repeat)this.reset();
      else if(e.code==='Escape')this.pause();
    });
    document.addEventListener('keyup',e=>this.release(e.code));
    window.addEventListener('blur',()=>this.pause());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause()});
  }
  setTrack(path:SVGPathElement,length:number,grid:number){
    this.start=1-grid/length;
    // Curvature sampled once per circuit, never in the animation loop.
    // Use the angle swept by a short section to estimate the grip limit.
    const count=450;
    const points=Array.from({length:count},(_,i)=>path.getPointAtLength(wrap(this.start+i/count)*length));
    this.limits=points.map((p,i)=>{
      const a=points[(i+count-4)%count],b=points[(i+4)%count];
      const theta=Math.atan2(b.y-p.y,b.x-p.x)-Math.atan2(p.y-a.y,p.x-a.x);
      const curvature=Math.abs(2*Math.sin(theta/2))/(metres*4/count);
      return Math.min(92,Math.max(31,Math.sqrt(44/Math.max(.001,curvature))));
    });
    if(this.active)this.render();
  }
  enter(){
    this.active=true;
    this.reset();
  }
  leave(){
    this.pause();
    this.active=false;
  }
  private setAuto(value:boolean){
    this.auto=value;
    this.autoButton.setAttribute('aria-pressed',String(value));
    this.autoButton.textContent=value?'Pause':'Auto';
  }
  private toggleAuto(){
    if(!this.active)return;
    if(this.auto){this.pause();return}
    this.clearInputs();
    this.setAuto(true);
    this.startEngine();
  }
  private clearInputs(){
    this.inputs.clear();
    this.throttlePulse=this.brakePulse=0;
    this.pedals.forEach(el=>el.classList.remove('held'));
  }
  pause(){
    if(!this.active)return;
    cancelAnimationFrame(this.frame);
    this.frame=0;
    this.paused=true;
    this.clearInputs();
    this.setAuto(false);
    this.note.textContent='Paused. Use Gas or Auto to resume.';
  }
  private reset(){
    this.pause();
    this.distance=this.speed=this.elapsed=this.lastLap=0;
    this.lap=1;
    this.record.textContent=this.best===Infinity?'–:––.–––':formatTime(this.best);
    this.note.textContent=matchMedia('(pointer: coarse)').matches?
      'Hold Gas to drive. Brake on red, or tap Auto.':
      'Hold ↑ to drive and ↓ to brake. Steering is automatic.';
    this.render();
  }
  private press(id:string,pedal:Pedal){
    this.setAuto(false);
    this.inputs.set(id,pedal);
    if(pedal==='gas')this.throttlePulse=.18;
    else this.brakePulse=.16;
    this.pedals.find(el=>el.dataset.input===pedal)?.classList.add('held');
    this.startEngine();
  }
  private release(id:string){
    const pedal=this.inputs.get(id);
    if(!pedal)return;
    this.inputs.delete(id);
    if(![...this.inputs.values()].includes(pedal))this.pedals.find(el=>el.dataset.input===pedal)?.classList.remove('held');
  }
  private startEngine(){
    if(this.frame)return;
    this.paused=false;
    this.last=performance.now();
    this.note.textContent=this.auto?'Auto driving · Take control with Gas or Brake.':'Brake when the line turns red. The car steers for you.';
    this.frame=requestAnimationFrame(this.tick);
  }
  private tick=(now:number)=>{
    if(!this.active||this.paused)return;
    const dt=Math.min(.08,Math.max(0,(now-this.last)/1000));
    this.last=now;
    const n=this.limits.length;
    const i=Math.floor(this.distance/metres*n)%n;
    const grip=this.limits[i];
    const pressed=[...this.inputs.values()];
    let brake=pressed.includes('brake')||this.brakePulse>0;
    let gas=pressed.includes('gas')||this.throttlePulse>0;
    // Work back from the next apex. Give a human driver a short reaction window.
    let safe=91,advisory=91;
    for(let k=0;k<50;k+=2){
      const apex=this.limits[(i+k)%n]*.97;
      const ahead=k*metres/n;
      safe=Math.min(safe,Math.sqrt(apex*apex+2*32*ahead));
      advisory=Math.min(advisory,Math.sqrt(apex*apex+2*32*Math.max(0,ahead-this.speed*.38)));
    }
    if(this.auto){
      gas=this.speed<safe-.4;
      brake=this.speed>safe+.6;
    }
    this.throttlePulse-=dt;
    this.brakePulse-=dt;
    const slip=this.speed>grip+4;
    const acceleration=brake?-38:gas?12.8:-3.4;
    const drag=.0015*this.speed*this.speed;
    const loss=slip?Math.min(48,18+(this.speed-grip)*1.4):0;
    const previous=this.speed;
    this.speed=Math.max(0,Math.min(92,this.speed+(acceleration-drag-loss)*dt));
    const travel=(previous+this.speed)*.5*dt;
    if(this.elapsed>0||travel>0)this.elapsed+=dt;
    this.distance+=travel;
    if(this.distance>=metres){
      this.distance-=metres;
      const leftover=dt*this.distance/travel;
      this.lastLap=this.elapsed-leftover;
      this.lap++;
      this.elapsed=leftover;
      const record=this.lastLap<this.best;
      if(record){
        this.best=this.lastLap;
        this.record.textContent=formatTime(this.best);
        try{localStorage.setItem(storageKey,String(this.best))}catch{}
      }
      this.note.textContent=(record?'Personal best · ':'Last lap · ')+formatTime(this.lastLap);
    }
    this.render(brake,slip,this.speed>advisory+1);
    this.frame=requestAnimationFrame(this.tick);
  };
  private render(braking=false,slipping=false,slowDown=false){
    const progress=this.distance/metres,kmh=Math.round(this.speed*3.6);
    this.paint(this.start+progress,kmh,braking,slipping,slowDown);
    this.bar.style.transform='scaleX('+progress+')';
    this.clock.textContent=formatTime(this.elapsed);
    this.counter.textContent=String(this.lap).padStart(2,'0');
    const gear=Math.min(8,1+Math.floor(kmh/42));
    this.gear.textContent=String(gear);
    this.speedometers.forEach(el=>el.textContent=String(kmh));
    const revs=kmh?(kmh-(gear-1)*42)/42*10+6:0;
    this.leds.forEach((el,i)=>el.style.opacity=i<revs?'1':'.16');
  }
}
