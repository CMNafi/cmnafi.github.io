/** A cutaway room before the drive. The same morning ritual opens each innings.
 * All the action is a function of playhead position, including the alarm and the blink.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry,
  Euler, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  PointLight, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const pi = Math.PI;
type V = [number,number,number];
const smooth = (v:number) => { const t = Math.max(0, Math.min(1,v)); return t*t*(3-2*t); };

/** A tiny painted backdrop behind the window mullions. */
function sunrise() {
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=448;
  const p=canvas.getContext('2d')!;
  const gradient=p.createLinearGradient(0,0,0,448);
  ['#465287','#9880a7','#ef9c94','#ffbb79','#ffda87'].forEach((c,i)=>gradient.addColorStop(i/4,c));
  p.fillStyle=gradient; p.fillRect(0,0,768,448);
  const halo=p.createRadialGradient(520,300,45,520,300,230);
  halo.addColorStop(0,'#fff4a7dd'); halo.addColorStop(1,'#ffb85d00');
  p.fillStyle=halo; p.fillRect(0,0,768,448);
  function oval(x:number,y:number,w:number,h:number,fill:string,angle=0) {
    p.fillStyle=fill; p.beginPath(); p.ellipse(x,y,w,h,angle,0,pi*2); p.fill();
  }
  oval(520,300,62,62,'#fffac7');
  for(let i=0;i<23;i++) oval((i*167)%768,90+(i*107)%263,30+21*(i%4),1+i%3,'#fff1cd57');
  for(let i=0;i<60;i++) oval(i*14,439+Math.cos(i*1.69)*11,34,24+(i*17)%37,'#8b6173');
  for(let i=0;i<44;i++) oval(i*19,451+Math.cos(i)*12,42,25+(i*11)%30,'#484468');
  for(const [x,y,s] of [[110,197,1],[244,292,.67],[685,247,.85]]) {
    p.save(); p.translate(x,y); p.scale(s,s); p.fillStyle='#343759';
    p.beginPath(); p.moveTo(-4,0); p.quadraticCurveTo(-3,140,-45,300);
    p.lineTo(-20,300); p.quadraticCurveTo(9,140,4,0); p.fill();
    for(let i=0;i<12;i++) {
      p.save(); p.rotate(i*.48-2.9); p.beginPath(); p.moveTo(0,0);
      p.quadraticCurveTo(34,-54,85+i%3*15,-12);
      p.quadraticCurveTo(43,-23,0,6); p.fill(); p.restore();
    }
    p.restore();
  }
  const map=new CanvasTexture(canvas); map.colorSpace=SRGBColorSpace;
  return new MeshBasicMaterial({map,toneMapped:false});
}

export function makeMorning() {
  const group=new Group();
  const ivory='#fff0d6', cream='#f6dfb3', walnut='#784834', oak='#bc754a', navy='#142743';
  const red='#eb4037', gold='#ffb634', hair='#241e2c', skin='#b75f3c', blue='#366aa4';
  const surface=new MeshStandardMaterial({vertexColors:true,roughness:.8});
  // One merged mesh per moving joint, rather than a separate draw for each prop.
  const batches=new Map<Group,BufferGeometry[]>();
  function joint(parent:Group,x:number,y:number,z:number) {
    const object=new Group(); object.position.set(x,y,z); parent.add(object); return object;
  }
  function piece(parent:Group,geo:BufferGeometry,color:string,pos:V,rot:V=[0,0,0]) {
    const g=geo.index ? geo.toNonIndexed() : geo;
    if(g!==geo)geo.dispose();
    g.deleteAttribute('uv');
    g.applyMatrix4(new Matrix4().compose(new Vector3(...pos),
      new Quaternion().setFromEuler(new Euler(...rot)),new Vector3(1,1,1)));
    const c=new Color(color), colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3) c.toArray(colors,i);
    g.setAttribute('color',new BufferAttribute(colors,3));
    if(!batches.has(parent)) batches.set(parent,[]);
    batches.get(parent)!.push(g);
  }
  function box(p:Group,c:string,at:V,d:V,r=0,rot?:V) {
    piece(p,r ? new RoundedBoxGeometry(...d,1,r) : new BoxGeometry(...d),c,at,rot);
  }
  function oval(p:Group,c:string,at:V,d:V,rot?:V) {
    piece(p,new SphereGeometry(1,16,12).scale(...d),c,at,rot);
  }
  function cylinder(p:Group,c:string,at:V,r:number,h:number,rot?:V,base=r) {
    piece(p,new CylinderGeometry(r,base,h,24),c,at,rot);
  }
  function loop(p:Group,c:string,at:V,r:number,thick:number,rot?:V) {
    piece(p,new TorusGeometry(r,thick,6,32),c,at,rot);
  }

  // Cabinet-like plinth, plank floor, indigo walls and an inset sunrise.
  box(group,'#0c1931',[0,-.22,0],[9.56,.4,7.03],.1);
  box(group,oak,[0,-.05,0],[9.48,.08,6.98],.025);
  for(let i=0;i<16;i++) {
    const z=-3.22+.43*i;
    const join=(i*1.613)%6-3;
    const colors=['#bf825c','#cc9065','#cc885b','#d49869','#c48358'];
    box(group,colors[i%5],[(join-4.7)/2,-.01,z],[4.68+join,.05,.424]);
    box(group,colors[(i+2)%5],[(join+4.7)/2,-.01,z],[4.68-join,.05,.424]);
  }
  box(group,'#354768',[-4.62,2.48,0],[.19,4.96,6.9]);
  const wall='#40577a';
  box(group,wall,[-2.49,2.48,-3.36],[4.3,4.96,.19]);
  box(group,wall,[4.42,2.48,-3.36],[.56,4.96,.19]);
  box(group,wall,[1.9,.84,-3.36],[4.48,1.68,.19]);
  box(group,wall,[1.9,4.58,-3.36],[4.48,.76,.19]);
  box(group,navy,[-4.62,4.96,0],[.22,.09,6.97]);
  box(group,navy,[0,4.96,-3.36],[9.44,.09,.22]);
  box(group,'#263957',[.03,.15,-3.22],[9.28,.28,.1]);
  box(group,'#263957',[-4.5,.15,0],[.1,.28,6.5]);
  const daylight=sunrise();
  const pane=new Mesh(new PlaneGeometry(4.6,2.65),daylight);
  pane.position.set(1.9,2.94,-3.34); group.add(pane);
  for(const x of [-.34,1.9,4.14])box(group,cream,[x,2.94,-3.21],[.095,2.66,.13]);
  for(const y of [1.68,3.27,4.2])box(group,cream,[1.9,y,-3.21],[4.52,.095,.13]);
  box(group,oak,[1.9,1.61,-3.1],[4.88,.14,.46],.035);
  cylinder(group,walnut,[1.9,4.5,-3.06],.05,5.5,[0,0,pi/2]);
  for(const side of [-1,1])for(let i=0;i<5;i++) {
    box(group,i%2?'#dc884c':'#f6ac61',[1.9+side*(1.93+i*.158),2.44,-2.98+i%2*.11],
      [.22,4.05,.21],.095,[0,0,side*(i-2)*.025]);
  }
  // A shelf of books and a little framed picture of the cricket oval.
  box(group,oak,[-4.22,2.82,1.14],[.65,.1,2.6],.025);
  for(let i=0;i<7;i++) {
    const h=.52+.09*(i%3);
    box(group,[gold,ivory,red,blue][i%4],[-4.24,2.87+h/2,.3+.16*i],[.41,h,.145],.016);
    box(group,cream,[-4.026,3,.3+.16*i],[.02,.04,.145]);
  }
  box(group,oak,[-4.43,3.04,-1.5],[.12,2.1,1.77],.03);
  box(group,ivory,[-4.36,3.04,-1.5],[.035,1.97,1.65]);
  box(group,'#146358',[-4.33,3.04,-1.5],[.03,1.72,1.4]);
  loop(group,ivory,[-4.3,3.04,-1.5],.56,.014,[0,pi/2,0]);
  box(group,gold,[-4.29,3.04,-1.5],[.015,.52,.14]);
  oval(group,red,[-4.28,3.47,-1.23],[.025,.06,.06]);

  // The walnut bed and a quilt with a turned-back stripe.
  const bed=joint(group,-1.91,0,-.07);
  for(const x of [-1.33,1.33])for(const z of [-2.38,2.38])cylinder(bed,walnut,[x,.25,z],.125,.47);
  box(bed,walnut,[0,.5,0],[3.24,.39,5.34],.1);
  box(bed,oak,[0,1.3,-2.65],[3.26,1.87,.21],.1);
  box(bed,'#ae6945',[0,1.5,-2.53],[2.98,1.15,.11],.05);
  box(bed,ivory,[0,.88,0],[3.14,.51,5.16],.2);
  box(bed,cream,[0,1.26,-1.83],[2.39,.35,1.26],.17,[.09,0,0]);
  box(bed,'#235c78',[0,1.15,1.26],[3.32,.84,3.04],.29);
  box(bed,'#5ca6b1',[0,1.28,-.03],[3.38,.69,.64],.2);
  for(const z of [.57,.7,2.04,2.17])
    box(bed,'#77acb5',[0,1.16,z],[3.33,.84,.054],.025);
  for(const x of [-1.06,-.45,.45,1.06])
    oval(bed,'#2e718a',[x,1.555,1.29],[.042,.021,.7]);

  // All body parts follow the hip joint. The arms reach up separately.
  const torso=joint(bed,0,1.35,-.53);
  oval(torso,'#f29c38',[0,.65,0],[.54,.78,.315]);
  cylinder(torso,skin,[0,1.31,0],.195,.32);
  cylinder(torso,gold,[0,1.25,0],.26,.08);
  const head=joint(torso,0,1.67,.005);
  oval(head,skin,[0,0,0],[.425,.475,.406]);
  oval(head,hair,[0,.25,-.065],[.45,.33,.428]);
  for(let i=0;i<6;i++)
    oval(head,hair,[(i-2.5)*.115,.337+.048*Math.sin(i*.8),.225],[.156,.134,.163]);
  oval(head,skin,[0,-.07,.406],[.065,.069,.061]);
  oval(head,'#66332b',[0,-.206,.357],[.084,.018,.014]);
  const eyes=joint(head,0,.018,.38);
  const arms:Group[]=[];
  for(const side of [-1,1]) {
    oval(head,skin,[side*.41,-.016,0],[.08,.116,.072]);
    oval(eyes,hair,[side*.164,0,0],[.035,.052,.018]);
    oval(head,hair,[side*.158,.134,.36],[.082,.022,.018],[0,0,side*.1]);
    const arm=joint(torso,side*.423,1.014,0); arms.push(arm);
    oval(arm,'#f29c38',[0,-.103,0],[.188,.282,.215]);
    cylinder(arm,skin,[0,-.383,0],.128,.415);
    oval(arm,skin,[0,-.57,0],[.132,.125,.132]);
    cylinder(arm,skin,[0,-.728,.154],.12,.46,[-.77,0,0],.105);
    oval(arm,skin,[0,-.913,.34],[.131,.16,.132]);
  }

  // Bedside alarm. Hands stand for the early hour, not a recorded start time.
  box(group,walnut,[.61,.54,-1.91],[1.38,1.03,1.23],.065);
  box(group,oak,[.61,1.09,-1.91],[1.48,.14,1.32],.045);
  for(const y of [.34,.8]) {
    box(group,oak,[.61,y,-1.286],[1.2,.39,.061],.024);
    oval(group,gold,[.61,y,-1.226],[.071,.071,.065]);
  }
  const alarm=joint(group,.61,1.63,-1.85);
  alarm.rotation.y=.39;
  cylinder(alarm,red,[0,0,0],.435,.25,[pi/2,0,0]);
  cylinder(alarm,ivory,[0,0,.136],.36,.025,[pi/2,0,0]);
  loop(alarm,gold,[0,0,.144],.378,.022);
  for(let i=0;i<12;i++) {
    const a=i*pi/6;
    box(alarm,navy,[.294*Math.sin(a),.294*Math.cos(a),.155],[.026,.061,.014],0,[0,0,-a]);
  }
  box(alarm,navy,[.048,-.08,.17],[.033,.218,.024],.01,[0,0,.54]);
  box(alarm,red,[0,.114,.18],[.026,.243,.024],.01);
  for(const side of [-1,1]) {
    oval(alarm,red,[side*.32,.378,0],[.205,.103,.16],[0,0,-side*.66]);
    cylinder(alarm,navy,[side*.23,-.387,0],.033,.19,[0,0,side*.41]);
  }
  const spill=new PointLight('#ffac67',4.2,7,2);
  spill.position.set(1.08,3.04,-2.23); group.add(spill);

  // Packed kit along the open side of the room.
  box(group,'#274365',[2.09,.045,.85],[4.56,.056,4.2],.024);
  for(const x of [.03,.12,4.06,4.15])box(group,'#84b6b8',[x,.077,.85],[.035,.014,4.08]);
  const bag=joint(group,2.36,.085,.17);
  bag.rotation.y=-.19;
  box(bag,navy,[0,.525,0],[3.2,1.05,1.25],.32);
  box(bag,blue,[0,.48,.566],[2.67,.64,.23],.11);
  box(bag,ivory,[0,.59,.687],[2.37,.032,.021]);
  box(bag,'#37578a',[0,1.037,0],[2.67,.046,.72],.02);
  box(bag,cream,[0,1.061,0],[2.59,.02,.037]);
  for(const s of [-1,1]) {
    box(bag,gold,[s*.93,.49,0],[.13,.94,1.393],.058);
    box(bag,gold,[s*.93,1,0],[.128,.141,1.14],.05);
    box(bag,navy,[s*.477,1.288,.02],[.135,.7,.115],.056,[0,0,s*.44]);
  }
  box(bag,navy,[0,1.587,.02],[.76,.138,.117],.056);
  // A willow blade, toe guard, splice and a wrapped grip leaning against the bag.
  const bat=joint(group,3.77,.15,1.75);
  bat.rotation.set(-.54,.24,.24);
  box(bat,'#ffda92',[0,.93,0],[.52,1.86,.21],.09);
  box(bat,red,[0,.054,0],[.519,.106,.21],.042);
  for(const s of [-1,1])box(bat,navy,[s*.088,1.49,.111],[.158,.522,.02],0,[0,0,-s*.32]);
  box(bat,red,[0,1.057,.114],[.45,.141,.02],0,[0,0,-.24]);
  cylinder(bat,walnut,[0,1.94,0],.078,.42);
  cylinder(bat,'#1a3b66',[0,2.584,0],.094,1.15);
  for(let i=0;i<8;i++)cylinder(bat,i===7?gold:blue,[0,2.1+.144*i,0],.101,.035);
  for(const x of [.59,1.31]) {
    const shoe=joint(group,x,.082,2.024); shoe.rotation.y=x<1?-.25:-.1;
    box(shoe,navy,[0,.08,0],[.53,.15,1.04],.073);
    box(shoe,ivory,[0,.206,0],[.533,.26,1.054],.123);
    oval(shoe,ivory,[0,.33,-.194],[.26,.23,.331]);
    oval(shoe,navy,[0,.494,-.253],[.174,.074,.211]);
    for(let i=0;i<3;i++)
      box(shoe,blue,[0,.452-i*.047,.035+i*.095],[.315,.035,.046],.016);
  }
  const ball=joint(group,2.39,.313,2.345); ball.rotation.set(.3,.33,-.6);
  oval(ball,'#cb1933',[0,0,0],[.23,.23,.23]);
  for(const z of [-.026,0,.026])loop(ball,ivory,[0,0,z],.229,.0075);
  cylinder(group,'#dc7143',[3.78,.434,-1.912],.409,.826,undefined,.306);
  for(let i=0;i<9;i++) {
    const a=i*2.4;
    oval(group,i%2?'#29776e':'#459567',[3.78+.272*Math.sin(a),1.29+(i%3)*.137,-1.912+.255*Math.cos(a)],
      [.139,.64,.142],[Math.cos(a)*.505,0,-Math.sin(a)*.508]);
  }

  for(const [object,parts] of batches) {
    const mesh=new Mesh(mergeGeometries(parts)!,surface);
    mesh.castShadow=mesh.receiveShadow=true; object.add(mesh);
    parts.forEach(g=>g.dispose());
  }
  batches.clear();
  function update(t:number,time:number,still:boolean) {
    const sit=smooth((t-.2)/.43);
    const stretch=smooth((t-.46)/.22)*(1-smooth((t-.77)/.22));
    const ring=still?0:smooth(t/.11)*(1-smooth((t-.31)/.14));
    const sun=smooth(t/.88);
    const breathing=still?0:Math.sin(time*2.7)*.014;
    alarm.rotation.z=ring*.128*Math.sin(t*167);
    alarm.position.y=1.63+ring*.039*Math.abs(Math.sin(t*168));
    torso.rotation.x=-1.31+1.41*sit-.21*stretch+breathing;
    head.rotation.x=.19-.15*stretch+.145*smooth((t-.8)/.16);
    head.rotation.y=.36+.42*sit-.54*stretch;
    const open=smooth((t-.135)/.055);
    eyes.scale.y=.14+.86*open*(1-(still?0:Math.exp(-((t-.257)**2)/.00021)));
    arms.forEach((arm,i)=>{
      arm.rotation.z=(i===0?-1:1)*(.35+stretch*(2.46-i*.18));
      arm.rotation.x=.18-1.02*sit+.6*stretch;
    });
    daylight.color.setRGB(.62+.38*sun,.54+.46*sun,.72+.28*sun);
    spill.intensity=4.5+7*sun;
  }
  update(0,0,true);
  return {group,update};
}
