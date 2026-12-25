import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {score, type Match, type Filter} from './model';
const pi=Math.PI, tau=pi*2, V=T.Vector3;
const cyan='#59d7ff',gold='#ffce53';
function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d')!);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}
function grass(ctx:CanvasRenderingContext2D){
  // Mowing stripes, rope, inner circle, strip and popping creases.
  for(let i=0;i<20;i++){
    ctx.fillStyle=i%2?'#398366':'#31765c'; ctx.fillRect(0,i*52,1024,52);
  }
  const shade=ctx.createRadialGradient(420,250,45,512,512,530);
  shade.addColorStop(0,'#d3ff993e');shade.addColorStop(1,'#00192572');ctx.fillStyle=shade;ctx.fillRect(0,0,1024,1024);
  let seed=21;
  const ran=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<52000;i++){ctx.fillStyle=ran()>.5?'#c3ffa12e':'#002d381f';ctx.fillRect(ran()*1024,ran()*1024,2,2)}
  ctx.strokeStyle='#f8edc9';ctx.lineWidth=3.2;
  ctx.beginPath();ctx.arc(512,512,486,0,tau);ctx.stroke();
  ctx.lineWidth=2;ctx.setLineDash([8,9]);ctx.beginPath();
  ctx.arc(512,430,205,pi,tau);ctx.arc(512,594,205,0,pi);ctx.closePath();ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#a28a55';ctx.fillRect(466,382,92,260);
  ctx.fillStyle='#e7c985';ctx.fillRect(475,385,74,254);
  ctx.fillStyle='#ffffe2';
  for(const dir of [-1,1]){
    ctx.fillRect(476,511+dir*105,72,3);ctx.fillRect(469,511+dir*86,86,3);
    for(const side of [-1,1])ctx.fillRect(511+side*31,512+dir*86,2,dir*38);
  }
}
export function makeGround(){
  const group=new T.Group(),fixed=new T.Group(), display=new T.Group();
  group.add(fixed,display);
  const basic=(color:string)=>new T.MeshBasicMaterial({color});
  const lit=(color:string)=>new T.MeshStandardMaterial({color,roughness:.82});
  function mesh(parent:T.Group,geometry:T.BufferGeometry,material:T.Material,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m
  }
  const pad=(r:number,y:number,h:number,color:string)=>mesh(fixed,new T.CylinderGeometry(r,r-.06,h,128),lit(color),0,y,0);
  pad(6.38,-.42,.38,'#0d2037');pad(6.49,-.17,.25,'#294661');pad(6.38,-.056,.1,'#183f32');
  const field=mesh(fixed,new T.CircleGeometry(6.24,150),new T.MeshStandardMaterial({map:texture(1024,1024,grass),roughness:1}));
  field.rotation.x=-pi/2;field.receiveShadow=true;
  function ring(r:number,y:number,width:number,color:string){
    mesh(fixed,new T.TorusGeometry(r,width,6,160),basic(color),0,y,0).rotation.x=pi/2;
  }
  ring(6.39,-.296,.025,'#f5af4b');ring(6.489,-.08,.014,'#76bfed');ring(5.94,.04,.031,'#fff0c2');
  const bin=new Map<string,T.BufferGeometry[]>();
  const add=(g:T.BufferGeometry,col:string)=>{
    if(!bin.has(col))bin.set(col,[]); bin.get(col)!.push(g);
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,col:string,ry=0){
    add(new T.BoxGeometry(w,h,d).rotateY(ry).translate(x,y,z),col);
  }
  function post(a:T.Vector3,b:T.Vector3,r:number,col:string){
    const p=a.clone().lerp(b,.5),axis=b.clone().sub(a);
    add(new T.CylinderGeometry(r,r,axis.length(),7).applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize())).translate(p.x,p.y,p.z),col);
  }
  // Raised banks and seats. Leave the camera side open.
  for(let j=-7;j<=7;j++){
    const a=j*.236;
    if(Math.abs(j)<2)continue;
    for(let l=0;l<5;l++){
      const r=6.27+.115*l,h=.18+l*.15;
      box(r*Math.sin(a),h/2,-r*Math.cos(a),1.43,h,.29,l%2?'#26466b':'#182f51',-a);
      for(let k=0;k<12;k++){
        const u=a+(k-5.5)*.0167;
        const col=['#6583bd','#2b65ab','#fcb450','#c26a57','#314979','#c5d9ee','#3e73a7'][(k*k+l*j+7*l+l*3+k*j+98)%7];
        box(r*Math.sin(u),h+.035,-r*Math.cos(u),.079,.085,.09,col,-u);
      }
    }
    const r=6.12;
    box(r*Math.sin(a),.115,-r*Math.cos(a),1.40,.25,.08,j%3?'#335eac':'#c76442',-a);
    if(Math.abs(j)===3||Math.abs(j)===6){
      for(const u of [a-.097,a+.097])post(new V(6.72*Math.sin(u),.62,-6.72*Math.cos(u)),new V(6.72*Math.sin(u),1.45,-6.72*Math.cos(u)),.023,'#a3b9d0');
      box(6.42*Math.sin(a),1.46,-6.42*Math.cos(a),1.77,.075,1.03,'#ece5d6',-a);
    }
  }
  // Actual luminous lamp faces, plus a small additive halo.
  const halo=texture(128,128,c=>{
    const gr=c.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'#fffce5cc');gr.addColorStop(.27,'#ffe3c755');gr.addColorStop(1,'#ffb76400');c.fillStyle=gr;c.fillRect(0,0,128,128);
  });
  for(const a of [-1.39,-.64,.66,1.39]){
    const x=6.73*Math.sin(a),z=-6.73*Math.cos(a),y=Math.abs(a)<1?3.86:3.25;
    for(const k of [-1,1])post(new V(x+.18*k,.21,z),new V(x+.065*k,y,z),.046,'#a7b8c9');
    for(let n=0;n<8;n++)box(x,.35+n*y/9,z,.30-.015*n,.022,.04,'#76899e');
    const r=-a*.57;
    box(x,y,z,1.2,.57,.11,'#24425c',r);
    for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
      const geo=new T.BoxGeometry(.125,.126,.055).translate(i*.161,j*.16,.074).rotateY(r).translate(x,y,z);
      add(geo,'#fffde0');
    }
    const glow=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,opacity:.71,depthWrite:false}));
    glow.scale.set(3.6,2.35,1);glow.position.set(x+.16*Math.sin(r),y,z+.17*Math.cos(r));fixed.add(glow);
  }
  for(const s of [-1,1]){
    for(const i of [-1,0,1])box(.064*i,.151,1.28*s,.028,.302,.027,'#fff2d2');
    box(0,.31,1.28*s,.165,.026,.027,'#f0d589');
    box(1.42*s,.92,-6.18,.11,1.84,.16,'#556b88');
  }
  box(0,1.8,-6.16,4.23,1.84,.17,'#162742');box(0,2.73,-6.16,4.28,.055,.2,'#ffc561');
  const screen=mesh(fixed,new T.PlaneGeometry(4.06,1.68),basic('#ffffff'),0,1.81,-6.065);
  // Little players take their marks around the pitch.
  const people=[[-.09,1.05],[.57,-1.32],[0,1.83],[0,-2.2],[2.2,1.5],[-2.5,-1.9],[3.35,-2.2],[-3.7,2.83],[-1.2,4.7],[1.75,-4.47],[-3.7,-.8],[4.9,.52],[.29,-1.55],[-3,-4.1]];
  const swing=new T.Group();
  swing.position.set(.047,.365,1.04);
  fixed.add(swing);
  mesh(swing,new T.CylinderGeometry(.016,.016,.147,10),lit('#264871'),0,-.05,0);
  mesh(swing,new T.BoxGeometry(.051,.232,.028),lit('#ffdda0'),0,-.219,0);
  mesh(swing,new T.BoxGeometry(.055,.041,.03),lit('#ea3439'),0,-.145,0);
  mesh(swing,new T.SphereGeometry(.036,10,10),lit('#fbf4df'),0,-.025,0);
  const cherry=mesh(fixed,new T.SphereGeometry(.034,14,12),lit('#fc2145'));
  cherry.castShadow=true;
  const sleeve=lit('#ffd858');
  const arms=[-1,1].map(()=>mesh(fixed,new T.CylinderGeometry(.028,.032,1,10),sleeve));
  people.forEach(([x,z],i)=>{
    const cap=i<2?'#ffca44':i===3?'#ff7254':'#318aff',h=i<4?.62:.49;
    for(const d of [-1,1]){
      post(new V(x+d*.057,0,z),new V(x+d*.026,h*.46,z+.02),.028,'#232e54');
      if(i!==0)post(new V(x+d*.075,h*.69,z),new V(x+d*.1,h*.4,z+.059),.024,cap);
    }
    add(new T.CylinderGeometry(.097,.069,h*.36,10).translate(x,.6*h,z),cap);
    add(new T.SphereGeometry(.066,9,7).translate(x,.884*h,z),'#bf8259');
    add(new T.SphereGeometry(.077,9,7).scale(1,.61,1).translate(x,.956*h,z),cap);
    if(i===0){
      box(x,.583,z-.066,.14,.014,.107,'#ffcc42');
      for(const side of [-1,1]){
        box(x+side*.06,.11,z-.018,.081,.167,.05,'#fffbe9');
        box(x+side*.06,.026,z-.026,.085,.045,.132,'#edfff4');
      }
    }
    if(i===1)add(new T.BoxGeometry(.072,.33,.038).rotateZ(-.21).translate(x-.109,h*.255,z+.077),'#ffdf9e');
  });
  for(const [c,items] of bin){
    const m=mesh(fixed,mergeGeometries(items),c==='#fffde0'?basic(c):lit(c));
    m.castShadow=true; m.receiveShadow=true;
    items.forEach(g=>g.dispose());
  }
  let prior='', board='', anim:{tube:T.Mesh;head:T.Mesh;curve:T.Curve<T.Vector3>}[]=[];
  function update(m:Match,stage:number,t:number,time:number,filter:Filter,still:boolean){
    const cover=stage===0,chart=stage===4;
    const delivery=stage===3&&!still;
    const phase=delivery?T.MathUtils.smoothstep(t,.325,.545):0;
    swing.rotation.x=delivery?-1.28+3.48*phase:.24;
    swing.position.z=1.04-.12*phase;
    arms.forEach((arm,j)=>{
      const upper=new V(-.084,.433,1.05+(j?1:-1)*.07);
      const hand=swing.position.clone().add(new V(0,-.038*j,0).applyEuler(swing.rotation));
      arm.position.copy(upper).lerp(hand,.5);arm.scale.y=upper.distanceTo(hand);
      arm.quaternion.setFromUnitVectors(new V(0,1,0),hand.sub(upper).normalize());
    });
    cherry.visible=delivery&&t>.07&&t<.95;
    if(cherry.visible){
      const p=(t-.07)/.341;
      if(p<=1){
        const y=p<.75?.56*(1-(p/.75)**2)+.034:.034+.238*(p-.75);
        cherry.position.set(.21-.164*p,y,-1.52+2.5*p);
      }else{
        const s=(t-.411)/.54;
        cherry.position.set(.046+3.55*s,.093+7*s*(1-s)+.63*s,.98-6.6*s);
      }
    }
    if(board!==m.id){
      board=m.id;
      const mat=screen.material as T.MeshBasicMaterial;
      mat.map?.dispose();
      mat.map=texture(768,320,c=>{
        c.fillStyle='#071329';c.fillRect(0,0,768,320);c.textAlign='center';
        c.fillStyle='#ffcf56';c.font='bold 40px Arial';c.fillText(m.competition.toUpperCase(),384,61,710);
        c.fillStyle='#ffffff';c.font='900 168px Arial';c.fillText(score(m),384,217);
        c.font='bold 46px monospace';c.fillStyle='#a5d3fb';c.fillText(m.balls+' BALLS',384,291);
      }); mat.needsUpdate=true;
    }
    const id=[m.id,stage,filter].join('/');
    if(prior!==id){
      prior=id;
      display.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose();if(o instanceof T.InstancedMesh)o.dispose()}});
      display.clear();anim=[];
      if(chart&&(filter==='runs'||m.fours===null||m.sixes===null)){
        for(const [count,r,col] of [[m.runs,5.42,gold],[m.balls,4.66,cyan]] as const){
          const dots=new T.InstancedMesh(new T.SphereGeometry(.086,10,8),basic(col),count);
          for(let i=0;i<count;i++){
            const a=tau*i/count;dots.setMatrixAt(i,new T.Matrix4().makeTranslation(Math.sin(a)*r,.16,-Math.cos(a)*r));
          }
          display.add(dots);
        }
      }else if(chart||cover){
        const nf=m.fours??0,ns=m.sixes??0,n=cover?1:nf+ns;
        for(let i=0;i<n;i++){
          // Evenly distribute marks without implying tracking data or delivery order.
          const six=cover||Math.ceil((i+1)*ns/n)>Math.ceil(i*ns/n);
          if(!cover&&((filter==='four'&&six)||(filter==='six'&&!six)))continue;
          const a=cover?1.08:tau*i/n+m.balls*.081, col=six?gold:cyan;
          const start=new V(.04,.28,1.01),end=new V(Math.sin(a)*(six?6.47:6),six?.52:.08,-Math.cos(a)*(six?6.47:6));
          const pts=Array.from({length:61},(_,k)=>{
            const f=k/60,p=start.clone().lerp(end,f);
            if(cover)p.y+=4*3.5*f*(1-f);
            else if(six)p.y+=4*(1.9+(i%3)*.28)*f*(1-f);
            else p.y=.075+.2*(1-f)**2+.29*Math.abs(Math.sin(f*2.9*pi))*(1-f);
            return p;
          });
          const curve=new T.CatmullRomCurve3(pts);
          const tube=mesh(display,new T.TubeGeometry(curve,60,cover?.034:.025,6,false),basic(col));
          const head=mesh(display,new T.SphereGeometry(cover?.157:.076,14,10),basic(cover?'#fff5d2':col));
          anim.push({tube,head,curve});
        }
      }
    }
    anim.forEach(({tube,head,curve},i)=>{
      const p=still?1:cover?Math.min(1,(time+1.5)/3.1):Math.max(0,Math.min(1,(t*.99-i*.62/anim.length)*4.3));
      tube.geometry.setDrawRange(0,Math.floor(p*60)*36);
      head.visible=p>0;head.position.copy(curve.getPointAt(p));
    });
    for(const o of display.children)if(o instanceof T.InstancedMesh)o.count=Math.round(o.instanceMatrix.count*(still?1:Math.min(t*1.32,1)));
  }
  return {group,update};
}
