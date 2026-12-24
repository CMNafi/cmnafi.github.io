import {at,g,rect,oval,dot,p,line,many,tag,txt,clip,camera,tree,sky,birds,bust,head,ball,ease,clamp,sin,cos,PI,ink,deep,skin,shade,paper,light,glow,pine,red,grad} from './art.mjs';
import {gate} from './memory.mjs';
import {run} from './cricket.mjs';
const gold='#ffc974',mint='#b6dfcf',white='#fff6dc',blue='#306276';
const defs='<defs>'+grad('timber',['#ffe7a6','#d99857'],.4)+
 '<linearGradient id="board" x2="1" y2="0"><stop stop-color="#081c24"/><stop offset=".32" stop-color="#09242a" stop-opacity=".96"/><stop offset=".56" stop-color="#08212b" stop-opacity="0"/></linearGradient></defs>';
const rod=(a,b,w,c)=>line('M'+a+' L'+b,c,w);
const polar=(x,y,l,degrees)=>[x+sin(degrees*PI/180)*l,y+cos(degrees*PI/180)*l];
const swing=(x,y,k,r)=>'translate('+x+' '+y+') rotate('+r+') scale('+k+')';
function flag(t){
 const d=sin(t*4)*6;
 return line('M0 0 V-99',ink,4)+p('M2 -96 Q26 '+(-86+d)+' 49 -94 L89 '+(-82-d)+' L48 -68 Q23 '+(-63+d)+' 2 -68Z',red)+
   p('M3 -92 L30 -81 L3 -73Z',paper)
}
function arena(t,kind='day'){
 const c=kind==='night'?'#294354':'#407573';
 return sky(t,kind,kind==='night'?1196:742,145)+birds(t,603,92)+
 many(18,i=>at(i*82,319,rect(0,-(30+i*47%97),81,165,c)+many(4,k=>rect(7+k*19,-21-i*47%97,11,21,kind==='night'?light:ink))))+
 many(22,i=>tree(60*i,370,.28+.18*sin(i*6.2)**2,pine))+
 [570,1195].map(x=>at(x,343,rect(-4,-258,9,270,deep)+rect(-58,-296,116,51,deep,4)+
 many(24,k=>dot(-48+k%8*14,-284+Math.floor(k/8)*14,5,white))+
 (kind==='night'?dot(0,-271,114,'url(#sun)'):''))).join('')+
 at(669,294,flag(t))+
 p('M0 341 L281 288 H704 L805 257 H1130 L1280 298 V455 H0Z',ink)+
 p('M0 340 L281 284 H704 L802 251 H1133 L1280 295 V306 L1129 263 H808 L705 295 H281 L0 351Z',light)+
 rect(780,296,375,48,blue)+many(11,k=>rect(788+k*34,302,26,34,deep))+
 many(75,i=>at((i*277)%1280,363+(i*37)%30,dot(0,-8,5,shade)+rect(-7,-4,14,15,[paper,pine,red,blue][i%4],4)))+
 rect(0,395,1280,335,'url(#grass)')+rect(0,391,1280,8,paper)+
 many(6,i=>p('M'+(i*260-115)+' 408 l110 0 204 312 h-245Z','#39654c'))+
 p('M0 492 H1280 V618 H0Z','url(#field)')+rect(0,495,1280,2,light)+rect(0,583,1280,4,paper)
}
function bat(){
 return rect(-8,-40,16,131,'#9a3a33',5)+rect(-10,-43,20,9,paper,4)+
 many(12,k=>rect(-8,-31+k*8,16,2,shade))+
 p('M-9 69 L-29 91 L-27 303 Q0 314 27 303 L29 91 L9 69Z','url(#timber)',shade,1.8)+
 p('M0 96 L19 109 L17 191 L0 215 L-18 191 L-19 109Z',pine)+p('M-17 153 L16 118 V139 L-17 174Z',gold)+
 line('M-15 220 V291 M13 220 L12 287 M0 246 V297','#d29555',1.6)
}
const glove=(x,y,r=0)=>at(x,y,rect(-26,-20,50,41,white,11)+rect(-25,6,49,9,'#80a79c',4)+
 many(4,i=>rect(-22+i*11,-19,9,20,'#ded6b6',4))+rect(-28,-3,21,11,paper,6),1,r);
function helmet(){
 return p('M-83 4 Q-93 -111 1 -112 Q70 -109 83 -36 L114 -18 L6 -21 L-14 11 L-17 43 L-65 50Z',deep)+
 p('M-75 -20 Q-63 -99 8 -99 Q61 -97 79 -39 Q51 -65 5 -54Z',blue)+
 line('M-76 -5 L-14 -27 H101',light,4)+dot(-38,11,23,ink)+dot(-36,10,14,blue)+
 line('M-39 27 Q14 75 82 63 L103 -13 M32 52 L60 -14 M-2 27 L94 19 M-9 41 L89 36',deep,5)
}
function pads(x,y,r,k){
 return at(x,y,rect(-32,-47,64,127,paper,17)+many(4,i=>rect(-23+12*i,-42,9,89,'#e2cfa6',4))+
 rect(-32,15,64,9,white,3)+rect(-32,44,64,8,white,3)+
 p('M-20 75 L15 75 L61 89 L58 104 H-32Z',paper)+line('M-31 103 H58',red,5),k,r)
}
// The body rotates around the hips. Both hands follow a shared bat handle.
function striker(t,loft=false,hold=false){
 const load=ease((t-.18)/.84),hit=ease((t-1.04)/.6),finish=ease((t-1.64)/.83);
 const stride=hold?0:ease((t-.75)/.85);
 const baseX=905+stride*32;
 const hands=[67+27*load+33*hit-34*finish,-117-18*load+41*hit-(loft?184:137)*finish];
 const rot=hold?4:43+81*load-123*hit-(loft?147:120)*finish+ease((t-2.7)/1.04)*(loft?131:114);
 const H=hold?[81,-74]:[hands[0]+9*hit,hands[1]+ease((t-2.7)/1.04)*132];
 const face=hold?11:8+load*8-hit*7-finish*18;
 const arm=(x,y,bx,by,gx,gy)=>rod([x,y],[bx,by],33,shade)+rod([bx,by],[gx,gy],32,skin)+rod([x,y],[(x+bx)/2,(y+by)/2],45,pine);
 return at(baseX,315,oval(0,211,197,14,'#805438')+
 rod([-23,0],[-94,87],68,deep)+rod([-94,87],[-118,192],48,ink)+pads(-107,114,14,.92)+
 rod([26,1],[86+stride*32,90],68,ink)+rod([86+stride*32,90],[100+stride*47,187],51,ink)+pads(93+stride*39,111,-8,1)+
 arm(48,-154,H[0]-11,H[1]-35,H[0],H[1])+
 at(0,0,p('M-55 10 Q-72 -70 -68 -153 Q-53 -198 22 -184 L57 -172 L57 10Z','url(#jersey)')+
 line('M-52 -165 L-23 -177 L18 -177',gold,8)+p('M-36 0 L23 -36 L52 -122 L52 5Z',pine)+
 rect(-14,-206,41,37,shade,4)+at(13,-225,head(t,{gaze:2})+helmet(),.53,face),1,hold?5:6+load*9-hit*7-finish*15)+
 arm(-33,-144,H[0]-64,H[1]+32,H[0],H[1])+
 at(...H,bat(),.9,rot)+glove(...H,rot)+glove(...polar(...H,31,rot),rot))
}
function wicket(t=0){
 const q=clamp(t);
 return many(3,k=>at((k-1)*29,0,rect(-6,-165,12,166,light,3)+rect(-6,-121,12,62,red)+rect(-6,-100,12,4,paper),1,k===1?-q*38:0))+
 [-1,1].map(n=>at(n*(15+168*q),-168-208*4*q*(1-q)+132*q,rect(-18,-4,36,8,light,3),1,n*480*q)).join('')
}
function shot(t,u,{loft=false,kind='day'}={}){
 const v=clamp((t-1.64)/1.05),f=clamp((t-.93)/.71);
 const x=t<1.64?1340-265*f:1075+406*v, y=t<1.64?307+166*f+55*sin(f*PI):473-(loft?738:55)*v+(loft?201:64)*v*v;
 return camera(920,276,1+.04*ease(u),arena(t,kind)+at(714,519,wicket())+rect(784,502,8,80,paper)+
 striker(t,loft)+ball(x,y,12,t*780)+
 g('',many(14,i=>dot(1062+v*16*i,478-(1-v)*sin(v*PI)*i*11,2+i%3,light)),.7*(1-v)))
}
function salute(t,u,{quiet=false,kind='day',tired=false}={}){
 const lift=quiet?0:ease((t-.23)/1.68);
 const tilt=tired?12+u*11:5-lift*16;
 const elbow=[22,229],hand=[127+42*lift,241-197*lift];
 return camera(919,260,1+.1*u,arena(t,kind)+
 at(905,202,bust(t,{jersey:true,tilt,smile:tired?0:1,gaze:lift})+
 rod([-97,161],elbow,54,shade)+rod([-97,161],[-37,199],73,pine)+rod(elbow,hand,43,skin)+
 at(...hand,bat(),.77,-12-134*lift)+glove(...hand,-16),1.11))
}
function fielders(t,u){
 const a=ease(t/1.1);
 function partner(x,flip,other){
  return g('translate('+x+' 231) scale('+flip+' 1)',bust(t+(other?2:0),{tilt:7-7*a,jersey:true,smile:a})+
  at(0,0,helmet())+rod([-66,154],[72,209],57,pine)+rod([72,209],[114+61*a,178-64*a],39,skin)+glove(114+61*a,178-64*a,30)+
  (other?rect(-112,122,54,13,red,4):''))
 }
 return camera(903,305,.99+.06*u,arena(t,'day')+partner(713,1,false)+partner(1109,-1,true))
}
function closeWicket(t,u){
 const f=clamp((t-1.5)/.7),v=clamp((t-2.2)/1.5);
 return camera(902,287,1.13+.13*u,arena(t,'day')+
 rect(766,491,10,150,paper)+at(912,511,wicket(v),2.08)+
 ball(t<2.2?1472-f*560:912-344*v,201+f*89+sin(f*PI)*131+v*v*308-137*v,24,t*630))
}
function kit(t,u){
 const q=ease(t/2.65);
 return camera(635,280,1.02+u*.1,rect(0,0,1280,720,'url(#desk)')+
 many(10,i=>rect(i*156,0,4,720,shade))+
 at(629,321,rect(-466,-201,932,393,ink,69)+rect(-396,-262,150,66,pine,19)+rect(207,-262,150,66,pine,19)+
 rect(-425,-180,850,345,deep,58)+
 at(-190,4,bat(),1.64,-89)+at(272,-35,helmet(),1.2,13)+at(-295,-82,ball(0,0,44,20))+
 at(-114,-87,glove(0,0)+glove(58,6),1.5,-9)+
 clip('zip',rect(-441,-184,882*q,368,ink),rect(-438,-184,876,368,pine,47)+
 rect(-410,0,820,10,light)+many(45,i=>rect(i*18-396,1,6,9,ink))+
 tag(-35,-58,'C M  N A F I',38,white)+rect(-325,-184,44,370,ink)+rect(251,-184,44,370,ink))+
 at(-409+822*q,7,rect(-16,-10,37,18,light,5)+rect(-11,1,17,62,red,6)+
 rod([2,97],[78,431],99,skin)+oval(4,80,51,65,glow)+rod([-27,27],[-17,76],31,skin)+rect(-34,154,119,26,white),1,0),1,-6))
}
function bench(t,u){
 const y=clamp(t/4)*15;
 return camera(755,316,1+.14*u,arena(t,'night')+
 rect(0,0,83,720,deep)+rect(1170,0,110,720,deep)+rect(0,0,1280,37,ink)+
 at(436,518,bat(),1.59,-163)+
 at(688,184,bust(t,{tilt:19+y*.55,jersey:true})+
 rod([-87,159],[-90,260],60,pine)+rod([-90,260],[117,263+y],46,skin)+
 at(159,228+y,helmet(),1.24,16)+glove(81,264+y,-12),1.15)+
 rect(0,538,1280,254,'url(#desk)')+rect(0,535,1280,9,light)+ball(227,485,50,-15))
}
function card(s,t){
 const alpha=ease(t/.38);
 const size=s.value.length>=4?158:184;
 return rect(0,0,1280,720,'url(#board)')+
 g('translate('+(alpha-1)*36+' 0)',
  txt(70,113,s.date,38,gold,'Consolas','start','letter-spacing="2"')+
  rect(71,143,385*ease(t/.88),2,gold)+
  txt(70,194,s.event,26,mint,'Consolas','start')+
  txt(64,377,s.value,size,white,'Georgia','start')+
  txt(76,464,s.unit,37,paper,'Georgia','start','font-style="italic"'),alpha)
}
// Counts are boundary totals, not individual shot locations.
function boundary(t,u){
 if(t<2.35)return shot(t*.91,u,{loft:true,kind:'night'});
 const v=t-2.35;
 const x=910,y=274;
 const ring=(n,r,c,delay)=>many(n,i=>{
  const angle=2*PI*i/n;
  const z=ease((v-delay-i*.075)/.41);
  return at(x+r*sin(angle),y-r*cos(angle),dot(0,0,16,c)+line('M-5 -14 Q8 0 -5 14',deep,2),z)
 });
 return arena(t,'night')+g('',rect(0,0,1280,720,deep),.79)+
  oval(x,y,207,207,ink)+oval(x,y,171,171,deep)+ring(10,190,gold,0)+ring(4,128,mint,.7)+
  g('',txt(x,y-12,'10 × 4',42,gold)+txt(x,y+46,'4 × 6',42,mint),ease(v/.55));
}
function seasonTotals(t,u){
 const nums=[['108','MATCHES'],['2,236','RUNS'],['58','WICKETS']];
 return arena(t,'night')+g('',rect(0,0,1280,720,deep),.79)+tag(640,112,'C M  N A F I    /    2 0 2 6',29,gold)+
 nums.map(([n,label],i)=>{
  const v=ease((t-.16*i)/.89);
  return at(270+i*370,317,txt(0,0,Math.round(parseInt(n.replace(',',''))*v).toLocaleString('en-US'),120,white)+tag(0,70,label,28,mint),1)
 }).join('')+rect(156,443,968*ease(t/1.35),2,pine)
}
function journal(t,u){
 const q=ease((t-.97)/2.3);
 const w=472*cos(q*PI);
 return camera(640,306,1+.06*u,rect(0,0,1280,720,'url(#desk)')+
 at(625,323,rect(-500,-261,1000,558,red,15)+rect(-481,-270,962,540,'url(#sheet)',8)+
   many(2,i=>at(i*472-437,0,many(10,j=>rect(0,j*43-163,396,2,'#c1ab89'))))+
   line('M0 -268 V257','#9b764c',6)+
   txt(-247,-193,'My 2026 season',39,ink,'Segoe Print')+
   ['108 matches','2,236 runs','58 wickets','2 centuries','8 fifties'].map((s,i)=>txt(-243,-127+i*43,s,30,ink,'Segoe Print')).join('')+
   txt(237,-193,'The next innings',39,ink,'Segoe Print')+
   g('scale('+Math.max(.0001,Math.abs(w)/472)+' 1)',rect(w>=0?0:-470,-269,470,540,q<.5?'#f3daa0':'#f4dfb2')+many(10,j=>rect(w>=0?35:-444,j*43-163,407,2,'#cfb481'))+
     (q<.5?['18 Oct     75','25 Oct     61*','15 Nov      9','20 Dec     91'].map((s,i)=>txt(218,-162+i*62,s,42,ink,'Consolas')).join('')+
      line('M300 -27 Q302 -59 330 -60 Q363 -54 355 -37 Q358 -4 305 -8Z',red,3):''))+
   rect(-18,-275,16,507,red),1,-3)+ball(138,377,75,t*3-20)+at(1157,178,bat(),1.1,13))
}
function playoffs(t,u,semi){
 const dots=(y,progress,col)=>many(47,i=>{
   const x=708+i%16*30,py=y+Math.floor(i/16)*27;
   return dot(x,py,8.7,'#48716b')+dot(x,py,8.7*ease((progress*49-i)/2),col)
 });
 const row=(label,y,num,progress,color)=>txt(706,y,label,26,mint,'Consolas','start')+
   txt(1168,y,num,49,color,'Georgia','end')+dots(y+35,progress,color);
 return arena(t,'dusk')+g('',rect(0,0,1280,720,deep),.85)+
  row('18 OCT   /   47 balls',156,'75',semi?1:ease(t/2.4),light)+
  (semi?row('25 OCT   /   47 balls',352,'61*',ease(t/2.4),mint):
    at(698,332,rect(0,0,470,87,ink,5)+tag(235,52,'PLAYER OF THE MATCH',23,paper),1))
}
const scenes={
 opening:(t,u)=>salute(t,u,{quiet:true,kind:'night',tired:true}),bench,
 academy:(t,u)=>gate(t,u),kit,
 drive:(t,u)=>shot(t,u,{kind:'day'}),bowl:(t,u)=>at(430-180*ease(u),0,run(t*.9,u),1),
 pair:fielders,first:(t,u)=>salute(t,u,{}),spell:closeWicket,
 second:(t,u)=>shot(t,u,{loft:true,kind:'dusk'}),
 quarter:(t,u)=>playoffs(t,u,false),semi:(t,u)=>playoffs(t,u,true),
 return:(t,u)=>salute(t,u,{quiet:true,kind:'night',tired:true}),
 again:(t,u)=>kit(t*1.2,u),eagles:boundary,
 totals:seasonTotals,end:journal
};
export function seasonFrame(s,t,u){
 const body=scenes[s.shot](t,u);
 return defs+rect(0,0,1280,720,deep)+body+(s.value?card(s,t):'')
}
