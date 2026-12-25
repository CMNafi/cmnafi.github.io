/** A small road moving under a stationary camera. +X is the nose of the car.
 * The odometer drives the wheels, road markings and trees together, including
 * when a visitor scrubs backwards through the morning.
 */
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3,
  Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Shape, SphereGeometry, TorusGeometry,
  TubeGeometry, Vector3
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Pt = [number, number, number];
const pi = Math.PI;
const point = ([x,y,z]: Pt) => new Vector3(x,y,z);
const box = (w:number,h:number,d:number,x:number,y:number,z:number) =>
  new BoxGeometry(w,h,d).translate(x,y,z);
const egg = (x:number,y:number,z:number,w:number,h:number,d:number) =>
  new SphereGeometry(1,16,10).scale(w,h,d).translate(x,y,z);
const line = (points:Pt[],radius:number) =>
  new TubeGeometry(new CatmullRomCurve3(points.map(point)),Math.max(6,points.length*3),radius,6,false);

/** Collapse the permanent pieces to one draw for each surface finish. */
function parts() {
  const bins = [[],[],[],[]] as BufferGeometry[][];
  function put(geometry:BufferGeometry, hex:number, finish=0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const color = new Color(hex);
    const values = new Float32Array(g.getAttribute('position').count*3);
    for (let i=0;i<values.length;i+=3) color.toArray(values,i);
    g.setAttribute('color',new BufferAttribute(values,3));
    g.deleteAttribute('uv');
    bins[finish].push(g);
  }
  function pack() {
    const group = new Group();
    bins.forEach((list,i)=>{
      if(!list.length) return;
      const material = i===2
        ? new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false})
        : new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:i===1?.24:.83,metalness:i===1?.19:.02,transparent:i===3,opacity:i===3?.59:1,depthWrite:i!==3});
      const mesh = new Mesh(mergeGeometries(list),material);
      mesh.receiveShadow = mesh.castShadow = i!==2&&i!==3;
      group.add(mesh);
    });
    return group;
  }
  return {put,pack};
}

/** Join consecutive profiles, sharing normals along the painted panels. */
function skin(rows:Pt[][]) {
  const shape = new BufferGeometry(),indices:number[]=[];
  const n=rows[0].length;
  shape.setAttribute('position', new BufferAttribute(new Float32Array(rows.flat(2)),3));
  for(let i=0;i<rows.length-1;i++) for(let j=0;j<n-1;j++) {
    const a=i*n+j;
    indices.push(a,a+1,a+n, a+1,a+n+1,a+n);
  }
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

const paint=0xf7f8fb, alloy=0x9cacc4, dark=0x10182b, white=0xe8fbff;
const axle=1.48, radius=.372;
function wheel() {
  const {put,pack}=parts();
  const drum=(r:number,d:number,z:number)=>new CylinderGeometry(r,r,d,36).rotateX(pi/2).translate(0,0,z);
  put(drum(radius,.215,0),0x0b0e1b);
  put(new TorusGeometry(.305,.062,10,40).translate(0,0,.071),0x151927);
  put(new TorusGeometry(.265,.012,8,40).translate(0,0,.122),alloy,1);
  put(drum(.24,.017,.108),0x3b4759,1);
  put(drum(.076,.017,.13),0x263347,1);
  put(drum(.045,.019,.138),alloy,1);
  for(let i=0;i<10;i++) {
    const a=i*pi/5;
    put(new BoxGeometry(.052,.19,.023).rotateZ(-.23).translate(.005,.163,.13).rotateZ(a),0x111722,1);
    put(new BoxGeometry(.013,.183,.01).rotateZ(-.23).translate(.027,.164,.145).rotateZ(a),alloy,1);
  }
  return pack();
}

function saloon() {
  const {put,pack}=parts();
  // x, shoulder height, half-width. The roof and sills are separate lofts.
  const outline:Pt[]=[
    [-2.48,.73,.56],[-2.4,.91,.79],[-2.23,1,.935],[-1.9,1.02,.99],
    [-1.47,1.025,1.015],[-.95,1.005,.98],[-.4,.985,.967],[.4,.976,.968],
    [1,.961,.99],[1.5,.93,1.01],[1.87,.89,.988],[2.21,.822,.918],[2.43,.725,.73],[2.5,.637,.52]
  ];
  const hull=new CatmullRomCurve3(outline.map(point));
  const rows:Pt[][]=hull.getPoints(96).map(({x,y,z:w}:Vector3):Pt[]=>{
    const d=Math.abs(Math.abs(x)-axle);
    const base=d<.417?radius+Math.sqrt(.417**2-d**2):.206;
    const mid=(base+y)*.5;
    const side:Pt[]=[[x,base,.749*w],[x,base,w*.985],[x,mid,w],
      [x,y-.09,w],[x,y-.026,w*.943],[x,y,w*.82],[x,y-.014,w*.69]];
    return [...side.map(([x,y,z]):Pt=>[x,y,-z]),[x,y+.014,0],...side.slice().reverse()];
  });
  put(skin(rows),paint,1);
  put(box(4.61,.109,1.45,0,.215,0),dark);
  put(egg(2.33,.465,0,.181,.268,.764),paint,1);
  put(egg(-2.28,.512,0,.21,.339,.824),paint,1);
  put(egg(2.47,.368,0,.048,.061,.587),dark);
  put(egg(2.35,.251,0,.116,.025,.806),0x263348);
  put(egg(-2.43,.424,0,.065,.127,.65),dark);
  put(line([[-2.405,.78,-.81],[-2.486,.77,0],[-2.405,.78,.81]],.025),0xc2112e,2);
  put(line([[2.484,.62,-.087],[2.494,.625,0],[2.484,.62,.087]],.009),alloy,1);
  put(line([[2.494,.625,0],[2.506,.565,0]],.009),alloy,1);

  const roof:Pt[]=[
    [-1.96,1.026,.81],[-1.5,1.2,.783],[-.86,1.448,.721],[-.51,1.527,.699],
    [-.082,1.55,.69],[.28,1.495,.695],[.69,1.303,.736],[1.22,.976,.798]
  ];
  const profile:Vector3[]=new CatmullRomCurve3(roof.map(point)).getPoints(27);
  const glass:Pt[][]=profile.map(({x,y,z:w})=>[
    [x,y,-w],[x,y+.024,-w*.88],[x,y+.044,0],[x,y+.024,w*.88],[x,y,w]
  ]);
  put(skin(glass.slice(0,19)),0x233856,1);
  put(skin(glass.slice(18)),0x304865,3);
  put(line(glass[18],.019),dark);
  put(line(glass[7],.014),dark);
  put(line(glass[26],.017),dark);
  put(box(2.99,.05,1.71,-.38,1.013,0),dark);
  put(egg(.814,1.048,0,.288,.053,.801),0x192432);
  put(box(.042,.173,.274,.67,1.133,0),alloy,1);
  put(new TorusGeometry(.122,.017,6,22).rotateY(pi*.414).translate(.478,1.122,-.41),dark);
  put(egg(.478,1.122,-.41,.043,.051,.061),0x2b3440);
  put(egg(.44,1.382,0,.031,.033,.113),dark);
  put(line([[.44,1.382,0],[.44,1.465,0]],.009),dark);
  for(const s of [-1,1]) {
    const rocker=(x:number)=>.982-.014*x;
    const sideWindows=profile.map(({x,y,z:w}):Pt[]=>[
      [x,rocker(x),s*.875],[x,y,s*w]
    ]);
    put(skin(sideWindows),0x203249,3);
    for(const x of [-.933,-.048]){
      put(egg(x,1.036,.429*s,.105,.172,.227),0x9c9b9d);
      put(egg(x-.034,1.212,.429*s,.081,.101,.121),0xe3dccc);
    }
    put(line(sideWindows.map(row=>row[0]),.024),dark);
    put(line(sideWindows.map(row=>row[1]),.035),paint,1);
    put(line([[-.295,.98,s*.886],[-.31,1.539,s*.699]],.037),dark);
    put(line([[-1.35,1.016,s*.88],[-1.12,1.36,s*.755]],.027),dark);
    put(line([[-1.96,1.03,s*.81],[-1.41,1.24,s*.78],[-1.14,1.35,s*.761]],.05),paint,1);
    put(line([[.83,1.0,s*.888],[.84,1.04,s*1.07]],.027),dark);
    put(egg(.82,1.067,s*1.09,.13,.062,.103),paint,1);
    put(egg(.715,1.055,s*1.09,.022,.048,.086),dark,1);
    put(line([[-1,.23,s*.972],[0,.19,s*.959],[1,.23,s*.979]],.041),0x202a39);
    put(line([[-.28,.939,s*.92],[-.27,.873,s*.969],[-.24,.61,s*.97],[-.25,.26,s*.96]],.006),0x6a7282);
    for(const x of [-.91,-.09])put(box(.167,.027,.025,x,.869,s*(x<-.5?.978:.966)),dark,1);
    for(const x of [-axle,axle]){
      const arc:Pt[]=Array.from({length:19},(_,i)=>[x+.401*Math.cos(i*pi/18),radius+.401*Math.sin(i*pi/18),s*.995]);
      put(line(arc,.017),0x657180);
    }
    put(line([[1.26,.961,s*.68],[1.79,.89,s*.65],[2.26,.785,s*.51]],.009),alloy,1);
    put(line([[2.477,.668,s*.5],[2.38,.71,s*.79],[2.02,.792,s*.944]],.055),dark,1);
    put(line([[2.485,.694,s*.53],[2.395,.746,s*.815],[2.06,.821,s*.961]],.026),white,2);
    put(line([[2.409,.71,s*.753],[2.337,.741,s*.865]],.032),white,2);
    put(line([[-2.41,.8,s*.685],[-2.354,.81,s*.856],[-2.08,.839,s*.963]],.051),0x90112d);
    put(line([[-2.415,.827,s*.69],[-2.36,.838,s*.868],[-2.1,.863,s*.971]],.018),0xff4350,2);
    put(line([[2.35,.36,s*.75],[2.299,.418,s*.84]],.023),dark);
  }
  const group=pack(),tyre=wheel(),wheels:Group[]=[];
  for(const direction of [-1,1])for(const side of [-1,1]) {
    const rim=tyre.clone();
    rim.position.set(direction*axle,radius,side*.911);
    if(side<0)rim.rotation.y=pi;
    group.add(rim); wheels.push(rim);
  }
  return {group,wheels};
}

function palm() {
  const {put,pack}=parts();
  const crown:Pt=[.218,3.17,0];
  put(line([[0,0,0],[.01,1.3,0],[.124,2.57,0],crown],.094),0x875a43);
  for(let i=0;i<11;i++) {
    const y=.12+.257*i;
    put(new CylinderGeometry(.103,.084,.103,9).translate(.022*y*y,y,0),0x533c36);
  }
  for(let i=0;i<15;i++) {
    const a=i*2.399,dy=i%3*.36,r=1.02+i%5*.09;
    const frond=Array.from({length:11},(_,k):Pt[]=>{
      const u=k/10,w=.185*Math.sin(pi*u)**.68*(k%2?.78:1);
      const x=crown[0]+r*u*Math.cos(a), y=3.17+u*(1.12+dy)-1.63*u*u,z=r*u*Math.sin(a);
      return [[x-w*Math.sin(a),y-w*.39,z+w*Math.cos(a)],[x,y,z],[x+w*Math.sin(a),y-w*.47,z-w*Math.cos(a)]];
    });
    put(skin(frond),[0x216d5c,0x338258,0x608b50,0x316046][i%4]);
  }
  for(let i=0;i<6;i++)put(egg(Math.cos(i*2.4)*.27,.09,Math.sin(i*2.4)*.24,.233,.13,.15),0x2b6952);
  return pack();
}

function road() {
  const {put,pack}=parts();
  const shape=new Shape();
  shape.moveTo(-6.05,-3.44);
  shape.lineTo(6.05,-3.44);shape.quadraticCurveTo(6.43,-3.44,6.43,-3.06);
  shape.lineTo(6.43,3.06);shape.quadraticCurveTo(6.43,3.44,6.05,3.44);
  shape.lineTo(-6.05,3.44);shape.quadraticCurveTo(-6.43,3.44,-6.43,3.06);
  shape.lineTo(-6.43,-3.06);shape.quadraticCurveTo(-6.43,-3.44,-6.05,-3.44);
  const base=new ExtrudeGeometry(shape,{depth:.29,bevelSize:.044,bevelThickness:.035,bevelSegments:3}).rotateX(-pi/2);
  put(base.translate(0,-.382,0),0x142846);
  put(box(12.83,.067,4.92,0,-.034,0),0x363f50);
  for(const s of [-1,1]) {
    put(box(12.82,.08,.11,0,-.013,s*2.43),0x9098a0);
    put(box(12.25,.072,.9,0,-.019,s*2.94),0x446b4d);
    put(box(12.81,.005,.08,0,.003,s*2.248),0xcdd3ce);
    put(box(12.82,.005,.058,0,.003,-1.68+s*.063),0xffba3a);
    put(box(12.8,.021,.009,0,-.18,s*3.485),0x5f7894,1);
  }
  return pack();
}

/** Faded cones painted on the pavement. No per-pixel light sources required. */
function beams() {
  const g=new BufferGeometry();
  const points:number[]=[],colors:number[]=[];
  for(const s of [-1,1]) {
    for(let i=0;i<10;i++) {
      const a=i/10,b=(i+1)/10;
      for(const [t,k] of [[a,-1],[b,-1],[a,1],[a,1],[b,-1],[b,1]]) {
        points.push(2.38+3.81*t,.017,s*.68+k*(.086+.57*t));
        const v=(1-t)**2*.27;
        colors.push(v*.56,v*.8,v);
      }
    }
  }
  g.setAttribute('position',new BufferAttribute(new Float32Array(points),3));
  g.setAttribute('color',new BufferAttribute(new Float32Array(colors),3));
  return new Mesh(g,new MeshBasicMaterial({vertexColors:true,transparent:true,blending:AdditiveBlending,depthWrite:false,side:DoubleSide}));
}

export function makeDrive() {
  const group=new Group(),car=saloon(),tree=palm();
  group.add(road(),car.group,beams());
  const under=new Mesh(new SphereGeometry(1,28,8).scale(2.55,.006,1.062),
    new MeshBasicMaterial({color:0x0c0e1c,transparent:true,opacity:.59,depthWrite:false}));
  under.position.y=.007;
  group.add(under);
  const verge=parts();
  verge.put(box(.074,.47,.075,0,.236,0),0xc4ced4);
  verge.put(box(.086,.087,.08,0,.4,0),0xf9a53d,2);
  const post=verge.pack();
  const stripe=new Mesh(new BoxGeometry(1.39,.006,.069),new MeshBasicMaterial({color:0xebe5cf}));
  const moving: {piece:Group|Mesh; start:number; extent:number; size:number}[]=[];
  const stream=(sample:Group|Mesh,count:number,z:number,offset:number,extent:number)=>{
    for(let i=0;i<count;i++){
      const piece=sample.clone();
      const size=sample===tree?.81+i*.104:1;
      if(sample===tree)piece.rotation.y=i*.89;
      piece.position.set(0,sample===stripe?.004:.015,z);
      group.add(piece);
      moving.push({piece,start:i*12.8/count+offset,extent,size});
    }
  };
  stream(tree,3,-2.95,.408,1.14);
  stream(post,5,2.81,.91,.19);
  stream(stripe,4,1.72,1.66,.704);
  function update(t:number,time:number,still:boolean) {
    const distance=still?0:36*t;
    for(const {piece,start,extent,size} of moving) {
      const x=((start-distance)%12.8+12.8)%12.8-6.4;
      const fade=Math.min(1,(6.4-Math.abs(x))/extent);
      piece.position.x=x;
      piece.scale.set(size*fade,size*fade,size*fade);
    }
    car.wheels.forEach(w=>w.rotation.z=-Math.sign(w.position.z)*distance/radius);
    car.group.position.y=still?0:Math.sin(time*9)*.006;
  }
  update(0,0,true);
  return {group,update};
}
