import {at,g,rect,oval,dot,p,line,many,tag,txt,camera,field,bust,head,ball,ease,clamp,sin,cos,PI,ink,deep,skin,shade,paper,light,glow,pine,red} from './art.mjs';
export function mark(t,u,reset=false){
 const lift=reset?ease((u-.19)*1.7):0;
 const angle=13+2*sin(t*2)-lift*20;
 return camera(628,270,reset?1.2-.19*u:1+.16*u,field(t)+
 at(357,225,bust(t,{jersey:true,tilt:angle,gaze:lift*2,smile:lift*.3}),1.53)+
 at(806,266+9*sin(t*2)+lift*180,
  p('M-461 331 Q-348 345 -155 118 L-94 67 L-28 115 Q-67 248 -319 457 L-463 423Z',shade)+
  p('M-393 293 Q-258 261 -119 77 L-46 89 Q-122 237 -296 365Z',skin)+
  line('M-102 100 L-99 5 Q-132 -41 -118 -66 Q-103 -86 -84 -58 L-38 12',skin,31)+
  p('M-143 117 Q-59 124 -44 177 L-62 204 L-163 145Z',paper)+
  p('M-84 97 L-45 14 L55 -16 Q98 -79 113 -52 Q124 -40 95 33 Q67 101 3 145 Q-54 180 -94 146Z',skin)+
  ball(0,0,87,t*49+sin(t*2)*15)+
  many(3,i=>at(10+i*27,79-i*17,line('M-14 31 Q23 0 31 -47',shade,29)+line('M-14 24 Q18 0 24 -47',glow,24)+line('M16 -20 L27 -19',skin,2)))+
  line('M-91 86 Q-79 15 -23 14',shade,42)+line('M-97 80 Q-78 11 -24 10',skin,37)+line('M-48 4 L-25 3',glow,14),.98,-8+sin(t)*5)+
 at(327,500,p('M-163 -40 Q-100 -142 -36 -84 L80 33 L-71 168 L-138 93Z',pine)+line('M67 19 L-82 145',light,10),1.38))
}
function stumps(x,y,k){
 return at(x,y,many(3,i=>rect(-21+i*18,-119,8,119,light,2)+rect(-21+i*18,-87,8,33,'#c96739'))+rect(-23,-124,48,6,paper,2),k)
}
function batter(t,contact){
 const lean=ease((t-.82)*2.9);
 const getBack=ease((t-1.6)*1.3);
 const reach=contact?lean-.28*getBack:-.48*lean;
 const bat=rect(-5,-104,10,115,red,3)+rect(-21,-10,42,141,'#ffe3a2',6)+
 rect(-19,-5,38,40,'#c44d32')+line('M-10 51 V112','#d3ae68',4);
 return at(700,444,
 oval(5,0,121,10,'#355355')+
 line('M8 -140 L-35 -87 L-51 -16 M24 -132 L60 -76 L89 -17',ink,49)+
 [-1,1].map(n=>at(n===1?75:-47,-53,rect(-22,-44,44,86,paper,10)+line('M-8 -36 V30 M8 -36 V30','#c5b387',3)+rect(-35,35,63,22,paper,8),1,n*-14)).join('')+
 at(5,-150,p('M-50 -85 Q-26 -121 47 -98 Q73 -64 31 15 H-18Z','#893b31')+
 p('M-32 -94 Q-9 -109 28 -95 L16 -63 L4 -18 L-13 -18Z',red)+
 at(-16,-118,dot(0,0,33,skin)+p('M-37 -4 Q-34 -45 3 -42 Q43 -39 36 9 L-51 2Z',deep)+
 line('M-36 10 L-29 38 L13 36 L26 5 M-32 25 H21',ink,4))+
 line('M37 -73 Q47 -1 -50 7 M-31 -73 L-69 -18 L-53 8',skin,23)+
 line('M37 -73 L36 -47 M-31 -73 L-43 -50',red,36)+
 at(-60,13,at(0,38,bat,.68),1,30-12*reach)+
 oval(-60,10,23,20,paper)+oval(-44,22,19,16,paper),1,-7-11*reach))
}
export function delivery(t,u,contact){
 const bounce=contact?1.08:.98;
 const f=clamp(t/bounce);
 const hit=contact?1.34:1.23;
 const z=clamp((t-bounce)/(hit-bounce));
 const out=clamp((t-hit)/1.65);
 const x=contact?576+69*f+7*z-148*out:683-167*f-82*z-208*out;
 const y= t<bounce?94+357*f*f:t<hit?451-69*z+32*z*z:414+(contact?22*out+260*out*out:38*out*out-97*out);
 const r= t<bounce?35-24*f:contact?11+28*out:11-7*out;
 const base=field(t)+p('M467 425 H818 L1263 720 H-60Z','url(#field)')+
 line('M436 461 H865 M490 425 L384 522 M806 425 L931 522',paper,5)+
 stumps(639,442,1.05)+batter(t,contact)+
 oval(x,t<bounce?698-247*f:451+(contact?268*out*out:0),r*1.45,r*.27,'#996338')+
 ball(x,y,r,t*660);
 if(contact || t<1.96)return camera(628,360,1+u*.17,base);
 const arm=90*ease((t-1.96)/.72);
 return camera(650,325,1.08-.08*ease(t-2),field(t)+
 at(640,353,
  line('M-40 69 L-65 298 M40 69 L65 298',deep,67)+
  [-1,1].map(n=>g('translate('+(n*68)+' -47) rotate('+(-n*arm)+')',
  line('M0 0 V163',skin,42)+oval(0,185,22,33,skin)+line('M0 0 V126',paper,54))).join('')+
  p('M-82 -60 Q-5 -103 82 -60 L68 94 H-68Z',paper)+
  rect(-27,-121,54,59,shade)+oval(0,-130,45,57,skin)+rect(-90,-163,180,14,paper,7)+
  rect(-50,-206,100,49,paper,16)+rect(-52,-179,104,16,ink)+
  line('M-28 -130 h12 M16 -130 h12 M-11 -103 h22',ink,4)+p('M-16 -73 L14 -73 L0 -34Z',ink)))
}
const vec=(x,y,l,angle)=>[x+sin(angle*PI/180)*l,y+cos(angle*PI/180)*l];
const limb=(a,b,w,c)=>line('M'+a+' L'+b,c,w);
export function run(t,u){
 const wind=ease((t-1.98)/.54), throwP=ease((t-2.48)/.63);
 const phase=t*PI*3.38;
 const cx=246+t*161, cy=400-10*cos(phase*2)-48*sin(wind*PI)+21*throwP;
 const track=(t*176)%470;
 const leg=(n)=>{
  const step=sin(phase)*n;
  const theta=(step*55+7)*(1-wind)+(n===1?55-27*throwP:-23-35*throwP)*wind;
  const knee=vec(0,0,76,theta);
  const heel=vec(...knee,81,theta-((1-wind)*(33+32*cos(phase)*n)+wind*(n===1?36-33*throwP:18+26*throwP)));
  return limb([0,0],knee,44,n===1?ink:deep)+limb(knee,heel,32,n===1?ink:deep)+
   at(...heel,p('M-14 -6 L6 -9 Q16 1 39 3 L37 14 H-16Z',paper)+line('M-14 12 H35',red,5),1,Math.max(0,-step)*24-8)
 };
 const arm=(n)=>{
  let angle=-n*sin(phase)*61;
  angle=angle*(1-wind)+wind*(n===1?-38-224*throwP-98*ease((t-3.04)/.4):173-176*throwP);
  const elbow=vec(0,0,63,angle);
  const hand=vec(...elbow,68,angle+92*(1-wind));
  return {hand,svg:limb([0,0],elbow,25,shade)+limb(elbow,hand,20,skin)+
    limb([0,0],vec(0,0,38,angle),38,n===1?pine:ink)+dot(...hand,13,skin)+
    (n===1&&t<2.89?ball(...hand,10,42):'')};
 };
 const lean=10-19*wind+43*throwP;
 const shoulder=vec(0,0,-108,lean);
 const right=arm(1),left=arm(-1);
 const figure=leg(-1)+leg(1)+at(...shoulder,left.svg)+
 at(0,0,p('M-32 4 L-42 -97 Q-36 -136 -10 -134 L24 -127 Q52 -101 29 -43 L32 6Z','url(#jersey)')+
 line('M-25 -124 L17 -115',light,7)+
 rect(-13,-157,24,44,shade,6)+at(-4,-162,head(t),.37,-lean*.42),1,lean)+at(...shoulder,right.svg);
 const delta=Math.max(0,t-2.89);
 const release=ease((2.89-2.48)/.63);
 const joint=vec(246+2.89*161,400-10*cos(2.89*PI*3.38*2)+21*release,-108,-9+43*release);
 const from=vec(...joint,131,-38-224*release);
 return field(t)+
 many(5,i=>rect(i*470-track,405,220,12,ink))+
 rect(0,536,1280,220,'url(#field)')+rect(750,536,12,162,paper)+stumps(921,545,1)+
 oval(cx-32,548,126,10,'#8c5639')+at(cx,cy,figure)+
 (delta?ball(from[0]+delta*1410,from[1]+delta*56+delta*delta*390,10,delta*820):'')
}
