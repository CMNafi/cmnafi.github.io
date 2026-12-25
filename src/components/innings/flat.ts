import type { Match, Filter } from './model';
type Ink = string | CanvasGradient;

const gold='#ffce53', ice='#59d7ff', navy='#081429', cream='#fff6db';
const pi=Math.PI, tau=pi*2;
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v));

/** The light view is a separate, seekable illustration. It needs no GPU or image requests. */
export function drawFlat(canvas:HTMLCanvasElement,match:Match,stage:number,t:number,time:number,filter:Filter,angle:number) {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const px=Math.min(window.devicePixelRatio||1,2,1920/Math.max(w,h));
  const width=Math.round(w*px),height=Math.round(h*px);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const p=canvas.getContext('2d');
  if(!p)return;
  const c=p,scale=Math.min(width/(stage===4?638:800),height/540);
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,width,height);
  c.setTransform(scale,0,0,scale,width/2-400*scale,height/2-270*scale);
  c.lineJoin=c.lineCap='round';

  function shades(y:number,y2:number,...colors:string[]) {
    const g=c.createLinearGradient(0,y,0,y2);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
    return g;
  }
  function rect(color:Ink,x:number,y:number,w:number,h:number,r=0){
    c.fillStyle=color;
    if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
    else c.fillRect(x,y,w,h);
  }
  function oval(color:Ink,x:number,y:number,w:number,h=w,rot=0){
    c.beginPath();c.ellipse(x,y,w,h,rot,0,tau);c.fillStyle=color;c.fill();
  }
  function ring(color:string,x:number,y:number,w:number,h:number,size=2){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.lineWidth=size;c.strokeStyle=color;c.stroke();
  }
  function line(color:Ink,size:number,...points:number[]){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.strokeStyle=color;c.lineWidth=size;c.stroke();
  }
  function fill(color:Ink,d:string){
    c.fillStyle=color;c.fill(new Path2D(d));
  }
  function glow(x:number,y:number,r:number,color:string){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(g,x-r,y-r,r*2,r*2);
  }
  function words(str:string,color:string,x:number,y:number,size:number,weight=700) {
    c.textAlign='center';c.textBaseline='middle';
    c.font=weight+' '+size+'px "Segoe UI",system-ui,sans-serif';
    c.fillStyle=color;c.fillText(str,x,y);
  }
  function local(x:number,y:number,a:number,s:number,draw:()=>void) {
    c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);draw();c.restore();
  }
  function palm(x:number,base:number,h:number,color:string) {
    local(x,base,0,h/160,()=>{
      fill(color,'M-9 0 Q14 -75 9 -160 L15 -160 Q23 -85 5 0Z');
      for(let i=0;i<11;i++) local(12,-160,(i%2?pi:0)+.73*Math.sin(i*2)+.28,1-i%4*.102,()=>{
        fill(color,'M0 0 Q40 -44 91 11 Q56 -8 49 -6 L43 -15 L43 -8 Q21 -12 0 4Z');
      });
    });
  }
  function dawn(sunX:number,sunY:number,bottom:number){
    rect(shades(18,bottom,'#162450','#525086','#da727c','#ffb275','#ffdd92'),0,0,800,bottom);
    glow(sunX,sunY,186,'#ffd66fd6');oval('#fff5ba',sunX,sunY,51);
    for(let i=0;i<29;i++) {
      const y=44+(i*17)%(bottom-60);
      oval('#ffd6ae5c',(i*137-time*1.4+800)%800,y,12+i%7*12,1+i%3*.58);
    }
    for(let i=0;i<42;i++){
      const x=21*i;
      oval('#775173',x,bottom+4,29,16+10*Math.cos(i*1.52));
      oval('#392f56',x,bottom+9,25,16+8*Math.sin(i*.89));
    }
  }
  function bag(x:number,y:number,size:number){
    local(x,y,0,size,()=>{
      oval('#00061aa1',0,0,106,13);
      line('#ce7945',10,-43,-52,-36,-86,8,-86,19,-52);
      rect(shades(-76,0,'#436294','#172d58','#0f1a33'),-91,-74,170,73,24);
      rect('#132040',-78,-52,144,39,13);
      line('#fbad40',3,-81,-54,-64,-61,58,-61,72,-53);
      for(const x of [-46,26])rect('#ffb739',x,-73,9,72,3);
      local(21,-14,.39,1,()=>{
        rect('#254978',-5,-162,10,71,3);
        for(let i=0;i<10;i++)rect('#638abb',-5,-159+i*6,10,2);
        rect('#ffd9a3',-15,-100,30,111,6);
        fill('#a26337','M-3 -100 L0 -65 L3 -100Z');
        rect('#d44739',-15,-69,30,9);
        rect('#da352a',-15,5,30,7,3);
      });
      oval('#d1273a',68,-12,14);line('#ffdcba',2,60,-22,65,-17,73,-1);
    });
  }
  function wake(){
    rect(shades(0,460,'#182b4b','#505078','#995e6a'),0,0,800,540);
    c.save();c.beginPath();c.roundRect(223,35,493,287,7);c.clip();
    dawn(548,256-ease(t)*48,318);
    palm(330,332,175,'#3b3053');palm(677,322,130,'#403151');
    for(const x of [371,570])rect('#1e2841',x,34,10,290);
    rect('#1c2743',220,148,510,10);c.restore();
    rect('#15233e',180,312,570,18,4);
    fill('#17233e','M0 0H273L213 213L250 387H0Z M777 0H674L701 233L685 354H800Z');
    line('#f5b06d',4,272,0,213,213,244,370);
    rect('#24203c',0,434,800,106);
    fill('#f5a35a4a','M700 330L419 330L0 493V540H311Z');
    rect('#472d37',163,294,60,173,12);rect('#74463b',173,423,467,56,11);
    rect('#dfb58e',186,356,432,82,28);
    oval(cream,264,357,77,29,-.11);
    const sit=ease((t-.2)/.43),stretch=ease((t-.46)/.22)*(1-ease((t-.77)/.22));
    local(385,365,-1.33+sit*1.42,1,()=>{
      rect('#446790',-49,-128,100,151,35);
      line('#e7a56c',23,-14,-115,-16,-165);
      oval('#b86344',-13,-181,42,49);
      oval('#b96343',25,-175,13,12);
      fill('#241b2a','M-57 -170Q-82 -248 3 -232Q43 -228 29 -204L-13 -204L-23 -162Z');
      oval('#201935',15,-188,3,1+sit*3);
      for(const k of [-1,1])local(k*38,-102,-k*(.46+stretch*1.94),1,()=>{
        line('#c8754f',21,0,22,0,62,19*k,98);
        line('#42648e',31,0,0,0,31);
        oval('#dc895b',k*19,100,13,15);
      });
    });
    fill(shades(308,460,'#4d8baf','#254975','#182241'),'M305 445Q303 331 385 332C459 330 487 306 581 338Q650 353 636 445Z');
    line('#71a6bf',5,352,350,392,343,510,327,565,333);
    rect('#7c4938',65,394,148,99,9);rect('#b97355',55,387,168,15,5);
    rect('#e9a068',121,420,32,6,3);
    local(139,345,t<.45?Math.sin(t*151)*.116:0,1,()=>{
      line('#f5ae57',8,-22,22,-28,42);line('#f5ae57',8,22,22,28,42);
      for(const k of [-1,1])oval('#fc5b43',k*30,-26,16,10,.74*k);
      oval('#d24431',0,0,39);oval(cream,0,0,31);
      for(let i=0;i<12;i++)oval('#284265',25*Math.cos(i*pi/6),25*Math.sin(i*pi/6),1.4);
      line('#182545',4,0,-23,0,0,9,15);
    });
    bag(654,486,1.1);
  }
  function drive(){
    const road=1100*t;
    dawn(565,227-ease(t)*72,298);
    for(let i=0;i<6;i++)palm((i*194+1164-road)%1164-120,310,130+76*Math.cos(i*3.2),'#302c49');
    rect('#3b4254',0,297,800,243);
    rect('#1f384a',0,302,800,12);rect('#fbd789',0,327,800,4);
    rect('#efaa58',0,336,800,3);rect('#1b2941',0,427,800,100);
    for (let i=0;i<8;i++) rect('#c0c2cb',(i*154+2464-road*1.67)%1232-185,471,100,7,3);
    oval('#0c122cdb',391,422,281,21);
    local(390,405+Math.sin(time*9),0,1.06,()=>{
      fill(shades(-150,12,'#ffe8cd','#e1e9f2','#a1b0ca','#495a74'),
        'M-235 -71Q-238 -89 -205 -93Q-175 -99 -128 -124Q-61 -163 25 -146Q64 -139 132 -94Q234 -78 237 -49L240 -15Q235 4 206 5H-202Q-250 -3 -235 -71Z');
      fill(shades(-147,-88,'#354961','#152944','#0b1830'),'M-161 -95Q-78 -153 20 -138Q78 -120 113 -92Q20 -84 -161 -95Z');
      line('#16203a',9,-35,-138,-31,-94);
      fill('#f9bd925c','M-91 -121L-43 -136L-84 -94L-114 -94Z M43 -128L63 -118L34 -92H6Z');
      line('#65718a',2,-31,-87,-29,-21,79,-21,91,-86);
      for(const x of [-109,-17])rect('#1b2a42',x,-78,19,4,2);
      rect('#223045',49,-91,30,12,6);
      line('#ffeac6',3,-220,-86,-141,-88,160,-82);
      line('#ff503f',7,-231,-71,-205,-70);
      fill('#d3f9ff54','M235 -53L389 -14V27L230 -39Z');
      line('#102141',10,189,-66,213,-57,231,-54);
      line('#effbff',5,189,-69,215,-61,231,-57);
      glow(235,-56,53,'#bbfcffe5');
      for(const x of [-144,146])local(x,-14,road/41,1,()=>{
        oval('#091325',0,0,43);ring('#293145',0,0,37,37,3);
        oval('#273b56',0,0,29);ring('#ccd9e9',0,0,29,29,2);
        for(let i=0;i<10;i++)local(0,0,i*pi/5,1,()=>line('#98aaba',4,0,5,5,25));
        oval('#1d2337',0,0,10);oval('#dce2e8',0,0,5);
      });
    });
  }

  function ground(){
    dawn(stage===0?597:515,207-20*t,259);
    for(const [x,h] of [[37,131],[201,97],[680,125],[759,149]])palm(x,264,h,'#493459');
    for(const x of [131,665]){
      line('#223252',9,x,97,x,304);
      line('#7e7796',2,x-3,101,x-3,280);
      for(const d of [-1,1])line('#1b2a46',4,x+d*33,97,x,139);
      rect(navy,x-50,58,100,46,5);
      for(let i=0;i<21;i++)rect(cream,x-44+13*(i%7),64+12*Math.floor(i/7),10,9,2);
      glow(x,81,92,'#fff9c878');
    }
    rect('#263056',0,241,800,90);
    for(let i=0;i<6;i++) {
      rect('#101c37',0,244+i*11,800,3);
      for(let j=0;j<90;j++)rect(['#747493','#394e68','#db9878','#b2a3a2','#646587'][(j*j+i*3+j*i)%5],9*j,247+i*11,6,5,1);
    }
    rect('#182b43',0,306,800,32);
    oval('#0e433f',400,398,417,114);oval('#508450',400,389,411,108);
    c.save();c.beginPath();c.ellipse(400,389,411,108,0,0,tau);c.clip();
    for(let i=-5;i<6;i++) {
      const x=402+i*105;
      fill('#366f4b','M'+x+' 522l49 0L'+(400+(i+.5)*42)+' 268h-21Z');
    }
    ring('#e4e9bd',400,387,386,96,3);
    c.setLineDash([10,8]);ring('#dce2bfad',400,385,191,61,1.5);c.setLineDash([]);
    fill('#e8c583','M345 427L374 341H426L455 427Z');
    for(const i of [-1,1]){
      const y=381+32*i;
      line(cream,2,366-9*i,y,434+9*i,y);
      for(let j=-1;j<=1;j++)line('#fdf6cc',3,400+j*6,y+6*i,400+j*6,y+6*i-17-i*5);
    }
    c.restore();
    if(stage===0) {
      for(const x of [303,497])rect(navy,x,209,12,80);
      rect('#050b1d',257,81,286,160,13);
      rect('#74586a',263,86,274,149,9);
      rect(shades(93,231,'#26324a','#0c192d'),266,89,268,143,8);
      words(match.runs+(match.notOut?'*':''),gold,400,150,90,800);
      line('#78869b',1,300,195,500,195);
      words(match.balls+' BALLS',cream,400,211,17);
    }else{
      local(401,242,0,.93,()=>{
        rect('#513647',-121,-55,242,97);
        rect('#f6cb94',-113,-49,226,88);
        fill('#4a344f','M-142 -50L-92 -101H92L142 -50Z');
        line('#ffc288',3,-138,-50,138,-50);
        for(let j=-2;j<=2;j++)rect('#20344b',-15+43*j,-30,30,j===0?70:40,2);
        line('#e8bd98',3,0,-100,0,-149);
        fill('#fd5650','M0 -149L51 -135L0 -124Z');
      });
      bag(158+ease(t)*42,464,.98);
    }
  }

  function diagram(){
    const {fours,sixes}=match;
    glow(400,270,270,'#146970a1');
    if(filter==='runs'||fours==null||sixes==null) {
      const cols=19;
      for(const [n,y,ink,noun] of [[match.runs,89,gold,'runs'],[match.balls,333,ice,'balls']] as const){
        words(n+' '+noun,ink,400,y,28);
        const spacing=24;
        for(let i=0;i<n;i++){
          const rise=ease((t*1.14-i/n)/.14);
          const x=400+(i%cols-(cols-1)/2)*spacing,cy=y+45+Math.floor(i/cols)*spacing;
          oval('#1e334b',x,cy,7);oval(ink,x,cy,7*rise);
        }
      }
      words('One gold dot per run  ·  One blue dot per ball',cream,400,494,17,500);
      return;
    }
    local(400,270,angle,1,()=>{
      oval('#0b262d',0,8,206);oval('#125049',0,0,204);
      c.save();c.beginPath();c.arc(0,0,202,0,tau);c.clip();
      for(let x=-204;x<204;x+=76)rect('#185b4e',x,-206,38,412);
      c.restore();
      for(let i=0;i<60;i++) local(0,0,i*pi/30,1,()=>line('#abc8b873',i%5?1:2,0,-212,0,i%5?-216:-222));
      c.setLineDash([6,7]);ring('#e2fae66e',0,0,100,100,1.5);c.setLineDash([]);
      ring('#d8dabc',0,0,202,202,2.6);
      rect('#ceac70',-10,-40,20,80,2);
      for(const y of [-32,32])line(cream,1.5,-13,y,13,y);
      const n=fours+sixes;
      for(let i=0;i<n;i++){
        // Even spacing with a different rotation for each innings. No shot coordinates are available.
        const six=Math.floor((i+1)*sixes/n)!==Math.floor(i*sixes/n);
        if((filter==='four'&&six)||(filter==='six'&&!six))continue;
        const a=(i/n+.13*Math.sin(match.runs))*tau+.078*Math.sin(5*i);
        const r=six?241+11*Math.cos(i*4):202,ink=six?gold:ice;
        const progress=ease((t*1.25-i/n)/.25);
        if(progress===0)continue;
        const x=r*Math.cos(a)*progress,y=32+(r*Math.sin(a)-32)*progress;
        line('#0b2b3b85',7,0,32,x,y+1);line(ink,3.8,0,32,x,y);
        glow(x,y,16,ink+'85');oval(ink,x,y,6);
        if(six)ring(ink,x,y,10,10,1.6);
      }
      oval(navy,0,32,8);oval(cream,0,32,4);
    });
  }

  c.save();
  if(stage===4)diagram();
  else {
    // Arched poster with a fine reflected rim and a soft shadow.
    c.translate(400,274);c.scale(.95,.95);c.translate(-400,-270);
    const frame = new Path2D('M0 232Q0 12 400 12Q800 12 800 232V423Q800 524 400 524Q0 524 0 423Z');
    c.save();c.clip(frame);
    if(stage===1)wake();
    else if(stage===2)drive();
    else ground();
    c.restore();
    c.strokeStyle=shades(14,522,'#e1e0fc6f','#ffbc7440','#7eabdf21');c.lineWidth=2;c.stroke(frame);
  }
  c.restore();
}
