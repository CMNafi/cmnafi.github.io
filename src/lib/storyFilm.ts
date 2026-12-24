const count=1450;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
type Dot={x:number,y:number,warm:boolean};

// Allocate particles by path length so the shapes keep an even visual weight.
function sample(svg:SVGSVGElement):Dot[]{
  const inverse=svg.getCTM()!.inverse();
  let total=0;
  const paths=Array.from(svg.querySelectorAll<SVGGeometryElement>('g path,g circle,g ellipse,g rect')).map(path=>{
    const start=total;
    total+=path.getTotalLength();
    return {path,start,end:total,transform:inverse.multiply(path.getCTM()!)};
  });
  let k=0;
  return Array.from({length:count},(_,i)=>{
    const length=total*i/count;
    while(length>paths[k].end)k++;
    const {path,start,transform}=paths[k];
    const {x,y}=path.getPointAtLength(length-start).matrixTransform(transform);
    return {x,y,warm:path.classList.contains('gold')};
  });
}
function portrait():Dot[]{
  return Array.from({length:count},(_,i)=>{
    const a=i*2*Math.PI/count*5;
    const r=119+Math.floor(i*5/count)*8+6*Math.cos(3*a+i/count*7);
    return {x:200+r*Math.cos(a),y:160+r*Math.sin(a),warm:i>count*.8};
  });
}
class StoryFilm extends HTMLElement {
  stop=()=>{};
  connectedCallback(){
    // Astro may insert the element before the incoming page's CSS is ready.
    const start=requestAnimationFrame(()=>this.mount());
    this.stop=()=>cancelAnimationFrame(start);
  }
  disconnectedCallback(){this.stop()}
  mount(){
    const canvas=this.querySelector('canvas')!;
    const ctx=canvas.getContext('2d')!;
    const image=this.querySelector('img')!;
    const stage=this.querySelector<HTMLElement>('.stage')!;
    const meter=this.querySelector<HTMLElement>('.meter span')!;
    const sections=Array.from(this.querySelectorAll('section'));
    const tabs=Array.from(this.querySelectorAll<HTMLAnchorElement>('nav a'));
    const prev=this.querySelector('a[data-prev]')!,next=this.querySelector('a[data-next]')!;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const frames=[portrait(),...Array.from(this.querySelectorAll('svg'),sample)];
    const last=frames.length-1;
    let raf=0,active=-1,previous=-1;
    function render(){
      raf=0;
      const top=innerWidth<=800?stage.getBoundingClientRect().height:0;
      const center=(top+document.documentElement.clientHeight)/2;
      const middle=sections.map(el=>{const box=el.getBoundingClientRect();return box.top+box.height/2});
      let j=0;
      while(j<last-1 && middle[j+1]<center)j++;
      const fraction=clamp((center-middle[j])/(middle[j+1]-middle[j]));
      const index=j+Math.round(fraction);
      if(active!==index){
        active=index;
        tabs.forEach((a,i)=>i===index?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'));
        prev.setAttribute('href',tabs[(index+last)%frames.length].hash);
        next.setAttribute('href',tabs[(index+1)%frames.length].hash);
      }
      const u=reduced.matches?Math.round(fraction):clamp((fraction-.19)/.62);
      const t=u*u*(3-2*u);
      meter.style.transform='scaleX('+(.03+.97*(j+fraction)/last)+')';
      if(previous===j+t)return;
      previous=j+t;
      const fade=j===0?1-clamp(t*2):0;
      image.style.opacity=String(fade);
      image.style.transform='translate(-50%,-50%) scale('+(.7+.3*fade)+')';
      ctx.setTransform(2.5,0,0,2.5,0,0);
      ctx.clearRect(0,0,400,320);
      const bend=4*t*(1-t);
      for(let i=0;i<count;i++){
        const a=frames[j][i],b=frames[j+1][i];
        const x=a.x+(b.x-a.x)*t+Math.sin(i*.11)*bend*31;
        const y=a.y+(b.y-a.y)*t+Math.cos(i*.17)*bend*35;
        const warm=t<.5?a.warm:b.warm;
        ctx.fillStyle=warm?'#ff9864':i%5?'#d4f4dc':'#baf670';
        ctx.globalAlpha=.88-bend*.35;
        ctx.beginPath();
        ctx.arc(x,y,warm?1.65:1.04,0,Math.PI*2);
        ctx.fill();
      }
    }
    const schedule=()=>{if(!raf)raf=requestAnimationFrame(render)};
    const abort=new AbortController();
    const signal=abort.signal;
    window.addEventListener('scroll',schedule,{passive:true,signal});
    window.addEventListener('resize',schedule,{signal});
    reduced.addEventListener('change',schedule,{signal});
    const legacy=()=>{
      if(/^#(unified-story|story-act-[1-4]|professional)$/.test(location.hash))location.replace('/atlas/'+location.hash);
    };
    window.addEventListener('hashchange',legacy,{signal});
    const play=this.querySelector('button')!;
    play.hidden=false;
    let playing=false,clock=0;
    function pause(){
      playing=false;
      cancelAnimationFrame(clock);
      play.textContent='▶ Play story';
      play.setAttribute('aria-pressed','false');
    }
    play.onclick=()=>{
      if(playing||reduced.matches){pause();return}
      playing=true;
      play.textContent='Ⅱ Pause story';
      play.setAttribute('aria-pressed','true');
      let target=active===last?0:active+1;
      let begin=performance.now();
      let start=scrollY;
      const tick=(now:number)=>{
        if(!playing)return;
        const elapsed=now-begin;
        const section=sections[target];
        const end=scrollY+section.getBoundingClientRect().top-(innerWidth<=800?stage.getBoundingClientRect().height:0);
        const t=clamp(elapsed/1800);
        if(elapsed<1850)window.scrollTo({top:start+(end-start)*t*t*(3-2*t),behavior:'instant'});
        if(elapsed>13500){
          if(target===last){pause();return}
          target++;
          begin=now;
          start=scrollY;
        }
        clock=requestAnimationFrame(tick);
      };
      clock=requestAnimationFrame(tick);
    };
    for(const event of ['wheel','touchstart','pointerdown','keydown']){
      window.addEventListener(event,e=>{
        if(playing && (event==="wheel" || e.target!==play || (e instanceof KeyboardEvent && e.key==='Escape')))pause();
      },{signal,passive:true});
    }
    document.addEventListener('visibilitychange',pause,{signal});
    reduced.addEventListener('change',pause,{signal});
    const size=new ResizeObserver(schedule);
    sections.forEach(s=>size.observe(s));
    this.addEventListener('click',e=>{
      if(!(e instanceof MouseEvent)||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      const a=(e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if(!a)return;
      const target=document.getElementById(a.hash.slice(1));
      if(!target)return;
      e.preventDefault();
      history.replaceState(history.state,'',a.hash);
      target.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
      target.tabIndex=-1;
      target.focus({preventScroll:true});
    },{signal});
    render();
    this.stop=()=>{pause();abort.abort();size.disconnect();cancelAnimationFrame(raf)};
  }
}
if(!customElements.get('story-film'))customElements.define('story-film',StoryFilm);
