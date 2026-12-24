// All geometry is in CSS pixels. Static landscape details are drawn once per resize.
type Point = [number, number];
type Score = { date:string; score:string };
const { sin, cos, PI, min, max } = Math;
const clamp=(x:number)=>min(1,max(0,x));
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x));
const polar=([x,y]:Point,l:number,a:number):Point=>[x+l*sin(a),y+l*cos(a)];
const ink='#183f35', jade='#376856', paper='#faf8f3', red='#bc482e';
const TAU=2*PI;
const release=1.92, impact=2.82, period=7.4;

function brush(c:CanvasRenderingContext2D){
  c.lineCap='round'; c.lineJoin='round';
  function stroke(points:Point[],color:string,width=1){
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function fill(points:Point[],color:string){
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.fillStyle=color;c.fill();
  }
  function oval(x:number,y:number,rx:number,ry:number,color:string,angle=0){
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fillStyle=color;c.fill()
  }
  return {stroke,fill,oval};
}

function landscape(c:CanvasRenderingContext2D,w:number,h:number){
  const {stroke,fill,oval}=brush(c);
  const base=h*.79, k=min(h/228,w/950);
  let seed=317;
  const random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
  // Layers of trees and a low pavilion at the two ends of the field.
  const tree=(x:number,y:number,r:number,color:string)=>{
    stroke([[x,y],[x-1,y-r*1.65]],color,r*.13);
    for(let i=0;i<11;i++){
      const a=TAU*i/11;
      oval(x+cos(a)*r*.57,y-r*1.4+sin(a)*r*.52,r*(.37+random()*.32),r*.48,color)
    }
  };
  for(let j=0;j<2;j++){
    const color=j?'#d7dfd3':'#e8ebe0';
    for(let x=-6;x<w+9;x+=max(k*5,2)){
      const bank=(.5+.5*cos(x/w*TAU))**2;
      const r=(1.6+bank*(6+18*random())+random()*3)*(j?.66:1)*k;
      tree(x,base+3+j*6*k,r,color)
    }
  }
  c.save();
  c.translate(w*.128,base); c.scale(k,k);
  const roof='#799483',front='#e7e8d9';
  fill([[-69,-2],[-69,-38],[68,-38],[68,-2]],front);
  fill([[-81,-38],[-56,-57],[56,-57],[81,-38]],roof);
  stroke([[-81,-37],[81,-37]],'#537764',2);
  for(let i=0;i<9;i++){
    const x=-66+i*15;
    fill([[x,-34],[x+10,-34],[x+10,-17],[x,-17]],'#9bac98');
    stroke([[x+5,-33],[x+5,-16]],front,1.4)
  }
  fill([[-25,0],[-25,-51],[0,-69],[25,-51],[25,0]],'#eff0e5');
  fill([[-32,-48],[0,-77],[32,-48],[25,-48],[0,-68],[-25,-48]],'#587b68');
  oval(0,-48,7,7,roof);oval(0,-48,5.7,5.7,paper);
  stroke([[0,-52],[0,-48],[3,-46]],ink,1);
  for(let x=-16;x<=17;x+=16)stroke([[x,-28],[x,-5]],'#8ea795',7);
  for(const y of [-14,-9,-4])stroke([[-76,y],[76,y]],roof,1.4);
  stroke([[0,-74],[0,-101]],roof,1.5);
  tree(-85,3,13,'#a5baaa');tree(87,3,18,'#93ab97');
  c.restore();
  function palm(x:number,y:number,s:number){
    c.save();c.translate(x,y);c.scale(s,s);
    c.fillStyle='#779280';
    c.fill(new Path2D('M-4 0 Q3 -34 -8 -70 Q7 -38 3 0Z'));
    for(const side of [-1,1]){
      c.save();c.translate(-7,-66);c.scale(side,1);
      for(let i=0;i<4;i++){
        c.save();c.rotate((i-2)*.39+random()*.18);
        c.scale(.7+random()*.38,.8);
        c.fillStyle=i%2?'#8da592':'#789686';
        c.fill(new Path2D('M0 0 Q24 -24 47 11 Q39 5 35 3 L33 -1 L33 3 L27 0 L25 -5 L25 -1 L20 -3 L15 -8 L16 -4 Q7 -4 0 0'));
        c.restore()
      }
      c.restore()
    }
    c.restore()
  }
  palm(.875*w,base,k*.86);palm(.92*w,base,k*1.3);palm(.96*w,base,.62*k);
  c.beginPath();c.moveTo(0,base-5*k);c.quadraticCurveTo(w*.5,base+8*k,w,base-k);
  c.lineTo(w,h);c.lineTo(0,h);c.closePath();
  const ground=c.createLinearGradient(0,base-6*k,0,h);
  ground.addColorStop(0,'#dce4d6');ground.addColorStop(1,paper);
  c.fillStyle=ground;c.fill();
  stroke([[0,base],[w,base]],'#b8c8b6',.6);
  for(let i=0;i<190;i++){
    const x=random()*w,y=base+3+random()*h*.18;
    stroke([[x,y],[x+random()*13,y]],'#84a18d48',.65)
  }
  const turf=h*.875;
  fill([[.285*w,turf-3],[w*.709,turf-3],[.737*w,turf+6],[w*.263,turf+6]],'#d9c8a882');
  for(const f of [.305,.686]){
    const x=f*w;
    stroke([[x-5,turf+6],[x+4,turf-3]],paper,1.4)
  }
}

function animate(c:CanvasRenderingContext2D,w:number,h:number,t:number,aim:number,lift:number){
  const {stroke,fill,oval}=brush(c);
  const k=min(h/228,w/950);
  const size=min(h*.0036,w/900,.92);
  const floor=h*.875;
  const crease=w*.708;
  const start=w*.183, mark=w*.30, stance=w*.648;
  const left=mark+size*7, right=stance-size*38;
  // Tiny pennant above the clock and a flock in the distance.
  c.save();c.translate(w*.128,h*.79);c.scale(k,k);
  const sway=sin(t*TAU*3/period)*2;
  fill([[0,-101],[11,-101+sway],[26,-98-sway],[11,-92+sway],[0,-92]],'#b4644b');
  c.restore();
  for(let i=0;i<3;i++){
    const x=w*(.818+i*.019)+k*15*sin(t*TAU/period);
    const y=h*(.38+.07*sin(i*4))+k*3*cos(t*TAU/period);
    const wing=k*3*cos(t*TAU*7/period+i);
    stroke([[x-6*k,y+wing],[x-3*k,y-1],[x,y+2*k],[x+3*k,y-1],[x+6*k,y+wing]],'#839784',.95)
  }
  for(const x of [w*.284,crease]){
    for(const n of [-1,0,1])stroke([[x+n*4*size,floor],[x+n*4*size,floor-30*size]],'#835938',max(1.1,2*size));
    stroke([[x-6*size,floor-30*size],[x+6*size,floor-30*size]],'#966648',max(1,1.8*size))
  }
  function shoes(pt:Point,side:number){
    stroke([pt,[pt[0]+side*7,pt[1]]],ink,4);
  }
  function legs(hip:Point,knee:Point,ankle:Point,side:number,pads=false){
    stroke([hip,knee],ink,10);
    stroke([knee,ankle],ink,7);
    if(pads)stroke([knee,ankle],paper,4.2);
    shoes(ankle,side);
  }
  // The delivery stride ends on the front foot and rolls into a short follow-through.
  const ready=smooth((t-.14)/1.82);
  const follow=smooth((t-1.93)/.72);
  const recover=smooth((t-2.57)/.63),back=smooth((t-4.25)/3.15);
  const x=start+((mark-start)*ready+follow*size*26)*(1-back);
  c.save();c.translate(x,floor);c.scale(size,size);
  const walking=sin(back*PI), gait=back*TAU*3;
  const step=t*TAU*1.95, wind=smooth((t-1.28)/.38),throwing=smooth((t-1.65)/.51);
  const stride=sin(step)*17*(1-wind)*ready**.4;
  const hips:Point=[0,-42-3*sin(step)**2*(1-wind)*ready-sin(wind*PI)*9+follow*4*(1-recover)-walking*sin(gait)**2*2];
  const lean=(6-11*wind+21*throwing)*(1-recover)+recover*(6-10*walking);
  const shoulders:Point=[lean,hips[1]-31+follow*5*(1-recover)];
  oval(-4,1,24,2.7,'#526d5540');
  for(const n of [-1,1]){
    const dx=n*((stride+wind*18)*(1-recover)+6*(1-ready+recover)-walking*(6+12*sin(gait)));
    const up=(1-wind)*max(0,cos(step)*n)*13*ready+follow*(1-recover)*(n===-1?19:0)+walking*max(0,cos(gait)*n)*7;
    legs(hips,[dx*.65+6,-21-up*.45],[dx,-2-up],1)
  }
  stroke([hips,shoulders],jade,17);
  oval(shoulders[0]+3-6*walking,shoulders[1]-14,7,8,ink);
  stroke([[shoulders[0]-5,shoulders[1]-4],[shoulders[0]+6,shoulders[1]-2]],paper,1.8);
  for(const n of [1,-1]){
    const angle=(-sin(step)*n*.86*(1-wind)*ready+wind*(n===1?-.81-4.5*throwing-1.1*follow:2.94-3.26*throwing))*(1-recover)
      +recover*((n===1?-TAU:0)+n*(.41+.56*walking*sin(gait)))+n*.41*(1-ready);
    const elbow=polar(shoulders,17,angle);
    const hand=polar(elbow,18,angle+1.48*(1-wind)*ready-recover*n*.93);
    stroke([shoulders,elbow,hand],n===1?ink:jade,5);
    if(n===1&&t<release)oval(...hand,3.6,3.6,red)
  }
  c.restore();

  // Both hands move with the handle through the backswing and contact.
  const load=smooth((t-1.72)/.84),hit=smooth((t-2.53)/.29);
  const finish=smooth((t-impact)/.52), settle=smooth((t-4.12)/1.38);
  c.save();c.translate(stance,floor);c.scale(size,size);
  oval(1,1,28,2.6,'#526d5540');
  const push=hit-settle;
  const hip:Point=[0,-40+load*3-push*4-settle*3];
  legs(hip,[9,-23],[17,-2],-1,true);
  legs(hip,[-17-push*9,-21],[-15-push*11,-2],-1,true);
  const shoulder:Point=[-12-6*load+finish*16-settle*10,hip[1]-29];
  stroke([hip,shoulder],ink,19);
  stroke([[hip[0]+5,hip[1]-5],[shoulder[0]+6,shoulder[1]+3]],jade,4);
  const helmet:Point=[shoulder[0]-4,shoulder[1]-15];
  oval(...helmet,8,9,ink);
  stroke([[helmet[0]-13,helmet[1]-1],[helmet[0]+5,helmet[1]-1]],ink,3);
  stroke([[helmet[0]-10,helmet[1]+1],[helmet[0]-8,helmet[1]+7],[helmet[0],helmet[1]+8]],ink,1.6);
  const hands:Point=[-21+12*load-29*hit+13*finish+4*settle,-43-11*load+12*hit-40*finish+39*settle];
  const bat=polar(hands,44,.27+1.54*load-1.81*hit-2.35*finish+2.62*settle);
  stroke([shoulder,[hands[0]+15,hands[1]+3],hands],jade,6);
  stroke([hands,bat],'#775233',3);
  stroke([[(hands[0]*.74+bat[0]*.26),(hands[1]*.74+bat[1]*.26)],bat],'#b37944',7.5);
  stroke([[hands[0]-2,hands[1]+1],[hands[0]+2,hands[1]-1]],paper,6);
  c.restore();

  // Two parabolas model the pitch and rebound. The outgoing shot is set by the cursor.
  const bounce=2.57;
  const span=w*aim-right;
  const high=h*lift;
  function point(time:number):Point{
    if(time<impact){
      const f=clamp((time-release)/(impact-release));
      const z=clamp((time-bounce)/(impact-bounce));
      const y=time<bounce?floor-4-105*size*(1-((time-release)/(bounce-release))**2):floor-4-size*(33*z-9*z*z);
      return [left+(right-left)*f,y];
    }
    const v=clamp((time-impact)/2.15);
    const y0=floor-4-size*24;
    return [right+span*v,y0+v*(floor-4-y0)-4*high*v*(1-v)];
  }
  if(t>=release){
    const [bx,by]=point(t);
    c.save();
    c.globalAlpha=1-smooth((t-5.1)/.95);
    if(t>impact){
      c.setLineDash([1.2,5]);
      stroke(Array.from({length:71},(_,i)=>point(impact+min(t-impact,2.15)*i/70)),'#b64c3678',1.1);
      c.setLineDash([]);
    }
    const r=max(3.2,size*5.1);
    oval(bx,floor-1,r*1.6,1.4,'#173f3333');
    oval(bx,by,r,r,red);
    c.beginPath();c.arc(bx-r*.5,by,r*.8,-.98,.98);c.strokeStyle='#fff4ce';c.lineWidth=.85;c.stroke();
    c.restore()
  }
}

class CricketGround extends HTMLElement {
  private dispose=()=>{};
  connectedCallback(){
    const scores=JSON.parse(this.dataset.scores!) as Score[];
    const canvas=this.querySelector('canvas')!;
    const context=canvas.getContext('2d')!;
    const backdrop=document.createElement('canvas');
    const field=this.querySelector<HTMLButtonElement>('.ground')!;
    const toggle=this.querySelector<HTMLButtonElement>('.toggle')!;
    const date=this.querySelector<HTMLElement>('.date')!;
    const score=this.querySelector<HTMLElement>('.score')!;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const abort=new AbortController();
    const {signal}=abort;
    let width=0,height=0,ratio=1,frame=0,previous=0;
    let index=0,phase=motion.matches?4.23:.14,paused=motion.matches,visible=true;
    let aim=.12,lift=.51;

    const draw=()=>{
      if(!width||!height)return;
      context.setTransform(1,0,0,1,0,0);
      context.clearRect(0,0,canvas.width,canvas.height);
      context.drawImage(backdrop,0,0);
      context.setTransform(ratio,0,0,ratio,0,0);
      animate(context,width,height,phase,aim,lift);
    };
    const resize=new ResizeObserver(()=>{
      width=canvas.clientWidth;height=canvas.clientHeight;
      ratio=min(2.5,devicePixelRatio);
      canvas.width=backdrop.width=Math.round(width*ratio);
      canvas.height=backdrop.height=Math.round(height*ratio);
      const bg=backdrop.getContext('2d')!;
      bg.scale(ratio,ratio);
      landscape(bg,width,height);
      draw();
    });
    function advance(){
      index=(index+1)%scores.length;
      date.textContent=scores[index].date;
      score.textContent=scores[index].score;
      aim=.06+.21*(1+sin(index*2.67))*.5;
      lift=.38+.16*(1+cos(index*2.38))*.5;
    }
    function tick(time:number){
      phase+=previous?min((time-previous)/1000,.075):0;
      previous=time;
      if(phase>=period){phase-=period;advance()}
      draw();
      frame=requestAnimationFrame(tick);
    }
    const sync=()=>{
      cancelAnimationFrame(frame);
      previous=0;
      this.toggleAttribute('data-paused',paused);
      toggle.setAttribute('aria-label',paused?'Play animation':'Pause animation');
      if(!paused&&visible&&!document.hidden)frame=requestAnimationFrame(tick);
    };
    const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
    field.addEventListener('click',e=>{
      advance();
      if(e.detail){
        const box=field.getBoundingClientRect();
        const x=clamp((e.clientX-box.left)/box.width);
        aim=x>.67?min(.97,max(.81,x)):min(.48,max(.035,x));
        lift=.3+.33*(1-clamp((e.clientY-box.top)/box.height));
      }
      phase=paused?4.26:2.22;
      draw();
    },{signal});
    toggle.addEventListener('click',()=>{paused=!paused;sync()},{signal});
    motion.addEventListener('change',()=>{
      paused=motion.matches;
      if(paused){phase=4.23;draw()}
      sync()
    },{signal});
    document.addEventListener('visibilitychange',sync,{signal});
    resize.observe(canvas);visibility.observe(this);sync();
    this.dispose=()=>{cancelAnimationFrame(frame);abort.abort();resize.disconnect();visibility.disconnect()};
  }
  disconnectedCallback(){this.dispose()}
}
if(!customElements.get('cricket-ground'))customElements.define('cricket-ground',CricketGround);
