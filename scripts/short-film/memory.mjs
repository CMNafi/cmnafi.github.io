import {at,g,rect,oval,dot,p,line,many,tag,txt,clip,camera,tree,sky,birds,bust,head,ball,ease,sin,cos,PI,ink,deep,skin,shade,paper,light,glow,pine,red} from './art.mjs';
function homeWindow(t,moving){
 const v=moving?1:0;
 return sky(t,'day',918,137)+
 p('M-300 310 Q90 174 430 297 T1500 263 V745 H-300Z','#75a099')+
 p('M-100 323 Q247 226 600 335 Q968 201 1400 333 V760 H-100Z','#699178')+
 rect(0,344,1280,320,'#d3b554')+rect(0,396,1280,50,'#9ebab0')+
 many(14,i=>tree(((i*197+t*46*v)%1970)-220,351,.21+.28*sin(i*58)**2,pine))+
 many(8,i=>at(((i*531+t*46*v)%1970)-240,357,rect(0,-34,70,34,'#bd7341')+p('M-7 -32 L12 -51 H60 L81 -32Z',ink)+rect(20,-24,13,24,deep),.7))+
 many(12,i=>rect(0,358+i*23,1280,2+i%4,i%3?'#adb25f':'#789e80'))+
 birds(t,640,188)+
 (moving?many(8,i=>tree((i*457+t*445)%3050-350,592,.72+.6*sin(i*23)**2,'#2d6551'))+
 many(2,i=>rect((i*1180+t*700)%2360-450,-10,20,605,ink)):'')
}
function openBook(t){
 const angle=ease((t-1)/1.85)*PI;
 return p('M-129 -57 L-8 -20 L131 -66 L95 65 L-15 99 L-154 51Z',red)+
 p('M-129 -65 Q-45 -53 -5 -24 Q49 -60 124 -74 L90 53 L-12 88 L-145 40Z','url(#sheet)')+
 line('M-5 -25 L-12 88',shade,3)+
 many(7,i=>at(-6-i,-7+i*12,line('M-100 -30 L-18 -3 M12 -4 L93 -36','#c5a06e',2)))+
 p('M-7 -21 L'+(112*cos(angle)-4)+' '+(-63-sin(angle)*80)+' L'+(106*cos(angle)-15)+' '+(49-sin(angle)*82)+' L-14 84Z',paper)+
 p('M-15 85 L-9 86 L-3 160 L-10 152 L-16 168Z',red)
}
function paperHands(t){
 return at(18,222,openBook(t),1.04,-9)+
 p('M-195 252 Q-154 278 -103 270 L-88 251 Q-60 244 -59 260 Q-36 284 -76 302 L-164 326Z',skin)+
 p('M-149 159 Q-227 150 -219 237 L-198 308 L-134 284 L-125 217Z',pine)+
 line('M-62 258 L-84 271 M-60 269 L-78 282',shade,3)+
 at(130,248,oval(0,0,15,29,glow)+line('M-11 -17 L-26 -36',glow,11),1,21)
}
export function book(t,u){
 return camera(635,302,1+u*.085,homeWindow(t,false)+
 rect(0,0,315,720,'#1a4245')+rect(1030,0,250,720,'#295455')+
 many(3,i=>rect(322+i*346,0,16,514,'#703e30'))+rect(295,0,762,27,ink)+rect(302,117,748,10,ink)+
 rect(0,448,1280,300,ink)+rect(302,446,748,13,light)+
 many(4,j=>at(0,j*133,many(10,i=>rect(8+i*30,16+(i*13+j*6)%52,25,117-(i*13+j*6)%52,[red,'#dc9658','#958458','#22635c'][i%4],2)+rect(10+i*30,90,21,5,light))+rect(0,130,312,11,'#512f28')))+
 tree(1133,502,1.5,deep)+rect(1052,416,164,142,'#a84c31',12)+
 at(534,194,bust(t,{child:true,tilt:17+sin(t*2)*4,shirt:'#318782',collar:light})+at(123,-25,paperHands(t),1.05,-5),1.12)+
 rect(0,544,1280,205,'url(#desk)')+rect(0,546,1280,7,'#ffbc67')+
 many(4,i=>at(1037+i*5,535-i*32,rect(-113,-24,226,31,i%2?red:pine,5)+rect(-113,-19,207,19,paper),1,i%2?1:-1))+
 g('',p('M350 0 H600 L960 540 H690Z',paper),.08))
}
export function bus(t,u){
 return camera(545,248,1.075-.075*u,homeWindow(t,true)+
 rect(0,0,1280,50,deep)+rect(0,48,1280,9,'#ccb58c')+rect(0,55,245,620,ink)+rect(1126,15,154,545,ink)+
 rect(895,49,20,455,'#214651')+rect(906,49,5,455,paper)+
 g('',p('M480 56 H640 L425 510 H264Z M665 56 H692 L485 510 H455Z M1030 56 H1100 L888 510 H813Z',paper),.16)+
 rect(0,472,1280,300,ink)+rect(99,472,1090,10,light)+
 rect(-40,162,453,548,'#0d2b36',73)+rect(-54,182,438,550,'#295665',69)+
 at(518,205+sin(t*11)*2,bust(t+3,{child:true,tilt:7-12*ease(u*1.8),shirt:'#e4b76b',collar:paper,gaze:2})+
 at(95,203,rect(-85,-71,165,217,red,7)+rect(-83,-76,155,12,paper,3)+rect(-84,-68,18,214,'#982d25')+rect(-41,-34,95,37,'#eebb70',2),1.05,-14)+
 line('M-115 176 L-118 296 L100 284',skin,56)+line('M-114 158 L-116 231','#d09146',86)+
 oval(127,278,48,31,skin)+line('M110 261 L153 237',skin,16)+many(3,i=>line('M145 '+(270+10*i)+' l23 -5',skin,9)),1.22)+
 rect(1092,123,300,640,'#133946',63)+rect(1119,151,260,640,'#10303b',63))
}
function school(){
 const windowRow=many(14,i=>at(i*98,0,rect(0,0,60,80,'#fac183')+rect(6,6,48,74,ink)+rect(29,6,4,74,'#b0744d')+rect(0,33,60,4,'#d88f62')));
 return rect(-38,148,1370,300,'#b9583a')+rect(0,138,1280,16,'#f7b979')+
 at(-45,178,windowRow)+at(-45,304,windowRow)+rect(0,276,1280,13,'#f2b477')+
 rect(444,90,392,365,'#a54e39')+rect(432,80,416,19,'#f3bf85')+
 rect(476,114,328,66,'#78382c')+tag(640,155,'RANGPUR CADET COLLEGE',18)+
 p('M510 456 V316 A130 116 0 0 1 770 316 V456Z','#f7c588')+
 p('M530 456 V316 A110 96 0 0 1 750 316 V456Z',ink)+
 rect(581,311,118,145,'#c3b77b')+
 rect(0,425,1280,330,'#a39857')+p('M563 425 H717 L1310 720 H-30Z','#f3c082')+
 many(5,i=>rect(505-i*12,416+i*8,270+24*i,6,'#a96543'))
}
function boy(t){
 const swing=sin(t*6.4)*6;
 return at(0,Math.abs(sin(t*6.4))*3,
 [1,-1].map(n=>at(n*10,-71,line('M0 0 L0 64',shade,15)+line('M0 29 L0 60',ink,14)+oval(0,63,10,6,deep),1,swing*n)).join('')+
 rect(-22,-91,44,36,'#725437')+rect(-10,-155,20,40,shade)+
 dot(0,-156,25,skin)+dot(0,-165,25,ink)+dot(14,-178,14,ink)+
 p('M-14 -134 L-32 -121 L-24 -70 H24 L32 -121 L14 -134Z','#dd9649')+
 [-1,1].map(n=>at(n*26,-116,line('M0 0 V54',skin,12)+line('M0 0 V20','#eeb667',17),1,-n*12+swing)).join('')+
 rect(-23,-127,46,60,deep,11)+rect(-19,-112,38,37,pine,5)+rect(-17,-109,34,3,paper)+rect(8,-107,6,25,red))
}
export function gate(t,u){
 return camera(640,380,1.26-.26*ease(u),sky(t,'day')+school()+
 tree(35,476,1.84,ink)+tree(1207,474,1.53,pine)+tree(261,450,.87,pine)+tree(984,460,1,ink)+
 g('',p('M1230 426 L501 581 L571 581 L1280 490Z M168 441 L0 550 V422Z',pine),.31)+
 at(640+sin(t*3.2)*3,501-u*51,oval(-12,0,43,6,'#a05a37')+boy(t),1.06-.44*u)+birds(t,385,63))
}
function city(t){
 return sky(t,'night',888,246)+many(19,i=>{
  const h=90+((i*331)%232);
  return at(i*75-69,499-h,rect(0,0,80,h,'#406575')+rect(52,0,28,h,'#305363')+
    many(6,j=>many(3,k=>rect(8+k*14,10+j*29,7,15,(i+j+k)%5?'#224656':light))))})+
 many(6,i=>rect(i*258,0,18,530,ink))+rect(0,102,1280,10,ink)+rect(0,431,1280,305,ink)+
 rect(0,420,1280,8,light)
}
export function office(t,u,writing=false){
 const arm=sin(t*6)*12;
 return camera(550,340,1.01+u*.12,city(t)+
 rect(133,196,262,470,deep,75)+
 at(425,162,bust(t,{tilt:writing?20:8+sin(t*1.5)*4,smile:writing?1:0,shirt:writing?'url(#jersey)':'#dcdbc0',collar:writing?light:paper,jersey:writing})+
 p('M-134 155 Q-70 70 -17 211 L51 265 L18 332 L-127 277Z',writing?pine:'#b7c7ae')+
 line('M16 300 Q65 345 160 322',skin,51)+oval(185,317,46,25,skin)+
 at(190,304,line('M-22 -53 L23 41',red,10)+line('M23 41 L27 46',deep,5)+oval(3,1,26,12,glow),1,arm),1.02)+
 rect(0,521,1280,210,'url(#desk)')+
 p('M450 487 L806 482 L893 518 H472Z',paper)+
 (writing?line('M659 512 L663 583',red,9):
 p('M717 511 L805 303 Q810 290 826 290 H1090 L1009 520 H699Z','#193943')+
 p('M721 519 L806 303 H1083 L1007 519Z','#315763')+dot(892,412,14,'#749187')+
 rect(623,517,385,14,deep,7))+
 p('M1051 438 H1149 L1134 532 H1065Z','#d36b3c')+oval(1100,438,49,9,light)+oval(1100,439,42,6,shade)+
 g('',many(3,i=>at(1080+i*15,429,line('M0 0 q-25 -36 1 -55 t'+(sin(t*3+i)*20)+' -48',paper,3))),.44))
}
export function screen(t,u,tool){
 const v=tool?ease(u*2):0;
 let content=rect(0,0,1000,520,'#e8e2c6')+rect(0,0,1000,70,ink)+
 txt(45,47,tool?'Regulatory Lens':'Manager research',30,paper,'Georgia','start')+
 tag(844,43,tool?'THE GARAGE':'REVIEW',18,light);
 if(!tool){
  content+=many(8,i=>at(0,84+i*55,rect(25,0,948,48,i===3?'#f7ce83':'#fff2d3')+
  dot(60,24,10,i===3?red:pine)+rect(90,18,100+(i*77)%162,11,ink,4)+rect(397,18,75+(i*33)%130,11,'#8d9e8b',4)+
  many(10,k=>rect(669+k*28,35-(5+(i*12+k*23)%28),20,5+(i*12+k*23)%28,pine,2))))+
  line('M49 293 Q225 365 345 283 Q331 218 74 249 Q-17 280 116 307',red,5).replace('/>',' stroke-dasharray="900" stroke-dashoffset="'+(900*(1-ease(u*1.7-.25)))+'"/>')
 }else{
  content+=many(3,i=>at(40+i*311,106+(1-v)*78,rect(0,0,296,280,paper,8)+
    txt(22,50,['Registration','Brochure','Holdings'][i],28,ink,'Georgia','start')+
    many(6,j=>rect(25,83+j*26,(130+(j*61+i*47)%110)*v,10,i===2?pine:'#9ba993',5))))+
    at(802,217,dot(0,0,48,red)+line('M-26 0 L-7 18 L23 -18',paper,6),v)
 }
 return camera(640,274,1+.09*u,city(t)+rect(100,30,1080,610,deep,25)+at(140,65,content)+
 (tool?'':at(728-u*235,546,line('M0 0 L-216 -182',red,21)+line('M-216 -182 L-230 -194',ink,10)+
 p('M-55 -78 Q-144 -59 -113 12 L80 184 L245 169 L95 -20 L-9 -95 Q-82 -125 -55 -78Z',skin)+
 line('M-11 -35 L-99 -114',glow,39))) )
}
export function note(t,u){
 const pen=246+714*ease(u*1.32), yy=301+sin(t*30)*6;
 return camera(574,325,1.03+.06*u,rect(0,0,1280,720,'url(#desk)')+
 at(629,277,rect(-496,-246,992,610,red,14)+rect(-480,-263,960,611,'url(#sheet)',8)+
 many(14,i=>rect(-447,-158+i*36,890,1,'#cfb889'))+
 tag(-241,-182,'FIELD NOTES   /   CRICKET',19,shade)+
 txt(-380,-66,'Seven to defend',80,ink,'Georgia','start','font-style="italic"')+
 clip('write',rect(-426,-14,pen-235,117,ink),txt(-381,51,'I still think about the wides.',44,ink,'Segoe Print','start'))+
 p('M335 -263 H370 V56 L353 32 L335 56Z',red),1,-4)+
 ball(1090,405,104,-25)+
 at(pen+ease((u-.74)*4)*89,yy+28-(pen-246)*.07,line('M0 0 L245 -99',red,19)+line('M0 0 L-13 5',deep,6)+
 p('M41 -4 Q49 -58 112 -51 L159 -27 L226 27 L302 183 L180 216 L109 119 Q34 118 18 66Z',skin)+
 line('M35 -9 L102 -19 L188 43',glow,38)+line('M43 18 L19 54 L43 75',shade,20)+p('M129 160 L253 80 L460 327 H242Z',pine),1,16))
}
