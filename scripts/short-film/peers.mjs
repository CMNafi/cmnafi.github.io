import {at,g,rect,oval,dot,p,line,many,txt,camera,sky,ease,sin,cos,PI,ink,deep,skin,shade,paper,light,glow,pine,red} from './art.mjs';

// An overhead view keeps every seat at the same height. The circle of the
// table and its two fine rings echo the ball in the next shot.
function table(t) {
 const wood='#94482f';
 return rect(-3300,-1800,6600,3600,'#1d4849')+
   many(48,i=>rect(-3300,-1750+73*i,6600,3,ink))+
   dot(8,20,354,'#16373e')+dot(0,0,343,wood)+dot(0,0,335,'url(#desk)')+
   [325,320,152,146].map(r=>line('M-'+r+' 0 a'+r+' '+r+' 0 1 0 '+(2*r)+' 0 a'+r+' '+r+' 0 1 0 -'+(2*r)+' 0','#db9658',2)).join('')+
   many(6,i=>{
     const a=i*60+30, shirt=[pine,'#243b4d','#cb8337',ink,'#236b66','#dcaa64'][i];
     const face=[skin,shade,glow,skin,glow,shade][i];
     const nod=sin(2.2*t+i*2.8);
     const speak=8+21*sin(t*2.7+i)**2;
     return at(0,0,
       rect(-63,-301,126,92,deep,6)+rect(-61,-305,122,89,'url(#sheet)',5)+
       many(4,j=>rect(-43,-285+14*j,46+(i*j*13)%42,3,'#bb9577',1))+
       dot(110,-220,29,wood)+rect(107,-225,35,9,light,4)+dot(110,-223,25,paper)+dot(110,-223,19,'#4b2b2b')+
       rect(-111,-460,222,103,deep,36)+oval(0,-389,111,57,shirt)+
       [-1,1].map(n=>at(n*85,-371,
         line('M0 0 l-4 84',shirt,49)+rect(-23,77,39,15,paper,3)+
         oval(-5,103,16,24,face)+line('M-6 117 v13',face,11),1,n*(n>0?speak:5+nod*4))).join('')+
       at(0,-366+nod*4,dot(0,6,52,face)+dot(0,-5,53,i===1?'#a2b1a8':deep)+
         (i%2?dot(-23,-43,26,ink):line('M-40 10 Q-50 -33 -5 -44',pine,7)),1,6*nod),1,a);
   })+
   at(0,0,rect(-69,-85,144,194,shade,4)+rect(-71,-92,142,192,paper,4)+
     rect(-74,-98,144,190,red,4)+rect(-68,-98,7,190,'#922e2c')+
     txt(0,-34,'Good',36)+txt(0,-4,'to',23)+txt(0,33,'Great',36)+
     txt(0,71,'JIM COLLINS',13,light,'Georgia'),1,-8);
}
export function peers(t,u){
 return camera(640,248,1.84-1.1*ease(u*1.24),at(640,248,table(t),1,5-5*ease(u)));
}

// Distinct profiles, with speech and listening cues timed independently.
function profile(t,woman){
 const face=woman?'#bc6d44':'#eb9d58', shadow=woman?'#853f33':'#ad5e3a';
 const jacket=woman?'#c27733':'#254953';
 const speaking=woman?1-ease((t-2.1)*2):ease((t-3.35)*3);
 const listen=woman?ease((t-3.2)*2):ease((t-1.6)*1.5);
 const nod=listen*(.5-.5*cos((t-1.6)*5));
 const blink=Math.min(1,Math.abs((t+(woman?.35:1.5))%2.9-1.9)*10);
 const lift=speaking*(.62+.3*sin(3*t));
 const mouth=1+speaking*(2+3*sin(12*t)**2);
 return at(0,sin(t*2)*2,
   rect(-211,56,220,370,deep,52)+
   p('M-61 5 L-76 149 H54 L10 8Z',shadow)+
   p('M-79 81 Q-189 109 -178 298 V402 H151 L105 201 Q95 127 22 94 L-10 140Z',jacket)+
   p('M-71 82 L17 125 L19 88 L70 153 L46 268Z',paper)+
   p('M-72 76 L41 255 L-66 161 L-41 138 L-95 126Z',woman?'#eab561':pine)+
   at(-28,60,at(28,-60,
     (woman?oval(-69,5,71,109,deep)+dot(-111,-42,51,ink):'')+
     p('M-68 -42 Q-58 -114 34 -91 Q81 -81 77 -15 L94 16 L77 21 L68 66 Q66 84 42 82 L-24 70 L-67 21Z',face)+
     p('M-60 -14 Q-30 41 17 69 L52 81 L-13 79 L-63 47Z',shadow)+
     line('M75 -44 L77 -15 L94 16 L78 21',light,3)+
     (woman?p('M-77 32 Q-121 -30 -79 -89 Q-25 -148 50 -102 Q100 -77 75 -51 Q34 -58 16 -76 Q23 -45 -43 7 L-42 45Z',deep)+
       line('M-88 -66 Q-28 -145 61 -88 M-62 -17 Q-13 -59 0 -89',ink,7):
       p('M-59 40 Q-116 -2 -77 -73 Q-25 -137 60 -94 L83 -101 Q97 -51 23 -61 L-20 -45 L-31 19Z','#82958e')+
       line('M-71 -73 Q-29 -107 29 -96 Q57 -91 72 -94 M-72 -49 Q-53 -71 -28 -75','#d8d6ab',6))+
     oval(-41,9,17,24,face)+line('M-50 4 q11 -11 15 7',shadow,4)+
     (woman?dot(-41,33,6,light):line('M-40 -6 L21 -12 M19 -12 H76 L71 12 Q48 28 28 8Z',deep,4))+
     line('M27 -22 Q41 -27 59 -22',deep,5)+
     oval(48,-3,12,5*blink,paper)+oval(53,-3,4,5*blink,deep)+
     line('M35 -4 q12 '+(-7*blink)+' 25 0',ink,3)+
     oval(64,40,9,mouth,'#602f2c')+line('M72 40 Q56 44 43 '+(40-6*listen),'#602f2c',3)
   ),1,3+7*nod+2*speaking*sin(t*4))+
   line('M-116 170 Q-139 336 57 306',jacket,85)+
   at(32,306,line('M0 0 H147',jacket,68)+rect(142,-27,21,54,paper)+
     p('M161 -19 L200 -20 L232 -38 Q247 -40 241 -27 L220 -10 L282 -14 Q295 -13 290 -3 Q269 24 218 28 L161 18Z',face)+
     line('M226 3 L278 -6 M234 14 L271 7',shadow,3),1,-21*lift));
}
export function conversation(t,u){
 return camera(640,221,1.02+u*.07,
   sky(t,'dusk',641,181)+
   many(14,i=>{const y=237+59*sin(i*7.1);return rect(i*96,y,94,390,'#48686a')+many(5,j=>rect(i*96+11+j*16,y+12,6,48,ink))})+
   many(5,i=>rect(40+i*296,0,16,530,ink))+rect(0,76,1280,11,ink)+rect(0,320,1280,240,ink)+
   at(300,172,profile(t,true))+g('translate(980 172) scale(-1 1)',profile(t,false))+
   rect(0,503,1280,220,'url(#desk)')+rect(0,501,1280,5,light)+
   p('M447 514 L756 514 L788 547 H394Z','url(#sheet)')+line('M481 525 l174 9',red,7)+
   [178,1102].map(x=>at(x,466,rect(-42,-23,84,77,red,10)+oval(0,-21,42,10,light)+oval(0,-19,37,7,shade)+
    g('',line('M-7 -42 q-20 -18 '+(sin(t*2)*13)+' -41 t1 -31',paper,4),.5))).join(''));
}
export function reply(t,u){
 const turn=ease((u-.63)/.37);
 return conversation(t+3,1+u)+
   g('',at(640+turn*190,248,table(7+t),.76-.47*turn),turn);
}
