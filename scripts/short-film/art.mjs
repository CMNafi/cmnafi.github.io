import {readFileSync} from 'node:fs';
export const story=JSON.parse(readFileSync(new URL('../../src/data/cover-film.json',import.meta.url),'utf8'));
export const {sin,cos,PI}=Math;
export const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=x=>clamp(x)**2*(3-2*clamp(x));
export const many=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
export const ink='#102b33', deep='#0b202a', paper='#fff0c6', light='#ffcf80', red='#cd4739', skin='#c37448',shade='#864434',glow='#f3aa62',pine='#185453';
export const g=(tr,s,a=1)=>'<g transform="'+tr+'" opacity="'+a+'">'+s+'</g>';
export const at=(x,y,s,k=1,r=0)=>g('translate('+x+' '+y+') rotate('+r+') scale('+k+')',s);
export const camera=(x,y,z,s)=>g('translate('+x+' '+y+') scale('+z+') translate('+-x+' '+-y+')',s);
export const p=(d,f,stroke='none',w=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
export const line=(d,f,w=2)=>p(d,'none',f,w);
export const rect=(x,y,w,h,f,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'"/>';
export const oval=(x,y,rx,ry,f)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'"/>';
export const dot=(x,y,r,f)=>oval(x,y,r,r,f);
export const txt=(x,y,v,size,c=paper,font='Georgia',anchor='middle',more='')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'" font-family="'+font+'" '+more+'>'+v+'</text>';
export const tag=(x,y,v,size=18,c=paper)=>txt(x,y,v,size,c,'Consolas','middle','letter-spacing="3"');
export const clip=(id,mask,s)=>'<clipPath id="'+id+'">'+mask+'</clipPath><g clip-path="url(#'+id+')">'+s+'</g>';
export const grad=(id,colors,dx=0)=>'<linearGradient id="'+id+'" x2="'+dx+'" y2="1">'+colors.map((f,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+f+'"/>').join('')+'</linearGradient>';
export function page(body){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" stroke-linecap="round" stroke-linejoin="round"><defs>'+
 grad('dusk',['#426a78','#f89a66','#ffdd94','#e79962'])+
 grad('day',['#68adad','#f7e5b6','#f3bf73'])+
 grad('night',['#173e54','#6d9ba0','#f4b073'])+
 grad('grass',['#64865a','#24554c','#113436'])+
 grad('field',['#ffc870','#9d633c'])+
 grad('jersey',['#488c83','#195257','#133244'],.6)+
 grad('desk',['#bb7142','#673630'],.6)+
 grad('sheet',['#ffefc3','#e6c58e'],.25)+
 grad('face',['#f6ae65','#be603b'],.6)+
 grad('leather',['#fc7442','#b7292a','#640f26'],.6)+
 '<linearGradient id="fade" x2="0" y2="1"><stop stop-color="#081e26" stop-opacity="0"/><stop offset=".58" stop-color="#081e26" stop-opacity=".84"/><stop offset="1" stop-color="#061820" stop-opacity=".97"/></linearGradient>'+
 '<radialGradient id="sun"><stop stop-color="#fff9b8" stop-opacity=".7"/><stop offset="1" stop-color="#ffd89a" stop-opacity="0"/></radialGradient></defs>'+body+'</svg>';
}
export function ball(x,y,r,rotation){
 return at(x,y,dot(0,0,50,'url(#leather)')+line('M-15 -47 Q28 0 -15 47 M-10 -48 Q33 0 -10 48','#741d26',3)+
 many(14,j=>{const v=(j-6.5)/7;return at(9-22*v*v,46*v,line('M-6 -1 L5 1','#ffe9b0',1.65),1,v*40)})+
 oval(-17,-26,11,5,'#ff9361'),r/50,rotation)
}
// Side profile in local coordinates. Turn at the neck, move the pupil, blink independently.
export function head(t,{child=false,gaze=0,smile=0}={}){
 const blink=Math.min(1,Math.abs(((t+1.03)%3.74)-1.87)*12);
 const hair='#12252e';
 return p('M-77 -30 Q-68 -106 12 -91 C64 -85 77 -49 72 -10 Q69 4 86 22 Q90 28 69 30 L68 42 L64 51 Q64 81 41 79 L3 74 L-51 32Z','url(#face)')+
 p('M-60 -47 L54 -67 Q14 -34 9 -1 L-10 17 Q-4 62 42 79 L1 74 L-51 46Z',skin)+
 p('M-63 -2 Q-50 63 3 74 L46 79 Q11 73 2 39 L-21 -9Z',shade)+
 line('M64 -53 Q75 -38 72 -10 Q70 3 86 22 Q90 27 74 29',light,3)+
 p('M-54 45 Q-97 16 -85 -23 Q-107 -49 -81 -72 Q-79 -107 -33 -105 Q-10 -132 18 -111 Q43 -124 60 -103 Q90 -102 90 -78 Q94 -60 71 -49 Q40 -42 17 -60 Q17 -42 -17 -22 L-22 10 L-35 5Z',hair)+
 p('M-87 -30 Q-98 -62 -70 -74 Q-78 -96 -36 -98 Q-8 -118 13 -104 Q48 -120 57 -94 Q79 -99 82 -76 Q60 -92 29 -75 Q-4 -91 -23 -65 Q-66 -76 -87 -30','#233f47')+
 line('M-79 -74 Q-64 -103 -31 -98 M-9 -107 Q22 -119 43 -99 M54 -100 Q87 -100 85 -74 Q83 -61 68 -57','#df905a',2.4)+
 line('M-57 -49 Q-39 -81 -3 -73 Q15 -67 29 -79 M-31 -87 Q-5 -101 19 -90 M-78 -21 Q-61 -55 -31 -49','#37505a',3)+
 oval(-39,10,17,22,skin)+line('M-49 7 Q-44 -6 -34 4 L-37 15',shade,4)+
 p('M23 -19 Q40 -29 58 -19 L59 -14 Q39 -19 24 -12Z',hair)+
 at(42,-1,g('scale(1 '+blink+')',p('M-13 0 Q0 -9 13 0 Q1 9 -13 0','#fff2d1')+dot(4+gaze,0,5,deep)+dot(5+gaze,-1,1.5,paper))+
 line('M-13 0 Q0 '+(-10*blink)+' 13 0',hair,2.6))+
 line('M63 28 Q68 26 72 29',shade,2.5)+line('M66 43 Q55 48 42 '+(46-smile*9),'#672f2b',3.1)+
 (child?'':p('M15 43 Q26 66 45 65 L61 59 Q63 79 45 80 L11 74 L-10 50 L-14 19Z','#5f3c32')+line('M48 38 Q58 34 65 38','#6a3a30',3.5))
}
export function bust(t,{child=false,tilt=0,gaze=0,smile=0,shirt='url(#jersey)',collar=paper,jersey=false}={}){
 const breath=sin(t*2.4)*2;
 return at(0,breath,
 p('M-50 0 L-48 105 L32 117 L13 41Z',shade)+p('M-21 56 L12 48 L28 125 L-19 106Z',skin)+
 p('M-66 77 Q-139 95 -154 177 L-171 447 H151 L108 180 Q101 122 27 100 L16 126Z',shirt)+
 p('M-136 134 Q-64 89 -41 179 L-22 276 L-48 440 H-171Z',ink)+
 p('M-65 70 Q-30 106 20 111 L32 92 L51 113 L26 145 L-68 95Z',collar)+
 (jersey?line('M-90 99 L-127 130 M-76 104 L-120 138',light,6)+p('M57 154 L84 154 L80 176 L68 184 L56 172Z',light)+line('M60 162 L80 162',ink,3):'')+
 g('translate(-18 55) rotate('+tilt+') translate(18 -55)',head(t,{child,gaze,smile})))
}
export function birds(t,x,y){
 return many(5,i=>at(x+i*48+t*22,y+sin(i*4)*31,line('M-13 '+(sin(t*4+i)*6)+' Q-6 -5 0 2 Q5 -6 14 '+(sin(t*4+i)*6),ink,2),.6+i*.1))
}
export function tree(x,y,k,c){
 return at(x,y,p('M-10 0 L-5 -81 L-50 -143 L-5 -99 L-1 -186 L7 -118 L42 -147 L8 -97 L15 0Z',c)+
 many(16,i=>dot(sin(i*4.51)*55,-165+cos(i*6.87)*42,25+(i%4)*6,c)),k)
}
export function sky(t,kind='dusk',sunX=935,sunY=207){
 return rect(-100,-100,1500,900,'url(#'+kind+')')+dot(sunX,sunY,301,'url(#sun)')+dot(sunX,sunY,81,'#fff0b6')+
 g('',many(12,i=>oval((i*347+t*(i%3+1)*3)%1730-220,60+(i*113)%264,90+i*12,2+i%5,paper)),.26)
}
export function field(t){
 return sky(t)+birds(t,36,172)+
 p('M-10 360 Q145 271 338 340 Q538 386 776 312 Q1030 265 1300 351 V480 H-10Z','#b17c5b')+
 many(44,i=>tree(i*31,404,.27+.16*sin(i*541)**2,'#4b6151'))+
 rect(0,391,1280,365,'url(#grass)')+
 many(6,i=>p('M'+(i*250-90)+' 392 l120 0 185 330 h-204Z','#356452'))+
 rect(0,395,1280,3,light)+
 [138,1122].map(x=>at(x,365,rect(-3,-225,6,234,ink)+rect(-49,-242,98,45,ink,4)+many(18,i=>dot(-38+i%6*15,-233+11*Math.floor(i/6),4,paper)))).join('')+
 g('',many(75,i=>at((i*719)%1280,430+(i*37)%243,line('M0 0 l7 -10 M2 1 l11 -3',sage,2))),.35)
}
const sage='#bdd58a';
