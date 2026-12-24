// Run from the Astro project root. Requires sharp, FFmpeg, Georgia and Segoe Print.
// node scripts/short-film/render.mjs [--season] [--proof | --frames 0.5,1.5,2.5]
import sharp from 'sharp';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync,readFileSync} from 'node:fs';
import {story as coverStory, page,rect,g,ease,txt,tag,paper,light,deep,clamp} from './art.mjs';
import {office,book,screen,note,gate,bus} from './memory.mjs';
import {run,delivery,mark} from './cricket.mjs';

import {peers,conversation,reply} from './peers.mjs';
import {seasonFrame} from './season.mjs';
const season=process.argv.includes('--season');
const story=season?JSON.parse(readFileSync(new URL('../../src/data/season-film.json',import.meta.url),'utf8')):coverStory;
const fps=24;
const renderers={
  question:mark,wide:(t,u)=>delivery(t,u,false),book,bus,gate,office,peers,conversation,reply,
  screen:(t,u)=>screen(t,u,false),tool:(t,u)=>screen(t,u,true),
  reset:(t,u)=>mark(t,u,true),run,straight:(t,u)=>delivery(t,u,true),
  write:(t,u)=>office(t,u,true),note
};
function render(time){
 const index=story.shots.findLastIndex(s=>s.at<=time);
 const {at,lines,shot}=story.shots[index];
 const t=time-at, length=(story.shots[index+1]?.at??story.duration)-at;
 const u=clamp(t/length);
 const now=season?seasonFrame(story.shots[index],t,u):renderers[shot](t,u);
 const caption=lines.map((v,i)=>txt(640,lines.length===1?610:574+i*58,v,50,'#fff6dc','Georgia','middle')).join('');
 const transition=!season && (shot==='book'||shot==='peers'||shot==='reset'||shot==='write');
 const dim=transition?1-ease(t/.28):0;
 const end=index===story.shots.length-1?ease((t-length+.34)/.34):0;
 const prev=story.shots[index-1];
 const blend=dim>0?g('',renderers[prev.shot](at-prev.at,1),dim):'';
 const title=shot==='question'?g('',tag(933,75,'FLORIDA   /   2024',21,deep),ease(t/.65)*(1-ease((t-3.28)/.55))):'';
 return sharp(Buffer.from(page(now+blend+title+rect(0,418,1280,302,'url(#fade)')+
  g('',caption,Math.min(ease(t/.22),ease((length-t)/.18)))+
  g('',rect(0,0,1280,720,deep),end)))).removeAlpha()
}
if(process.argv.includes('--proof')||process.argv.includes('--frames')){
 const times=process.argv.includes('--frames')?process.argv.at(-1).split(',').map(Number):season?story.shots.map(s=>s.at+1.96):[1.8,4.9,7.3,10,13,18.6,21.5,25.9,28.7,32.2,34.6,35.86,37.86,39.3,41.7,45.2];
 const width=times.length>8?384:540,height=width*9/16|0,columns=times.length>8?4:2;
 const cells=await Promise.all(times.map(async(t,i)=>({
    input:await render(t).resize(width,height).png().toBuffer(),left:i%columns*width,top:Math.floor(i/columns)*height
 })));
 await sharp({create:{width:width*columns,height:height*Math.ceil(cells.length/columns),channels:3,background:deep}}).composite(cells).jpeg({quality:94}).toFile(season?'../season-proof.jpg':'../film-proof.jpg');
}else{
 const path='../film-deps/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe';
 const encoder=spawn(process.env.FFMPEG_PATH||(existsSync(path)?path:'ffmpeg'),[
  '-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r',String(fps),'-i','-',
  '-an','-vf','noise=alls=1:allf=u,format=yuv420p','-c:v','libx264','-preset','medium','-crf','20','-threads','5',
  '-movflags','+faststart',season?'public/the-next-innings.mp4':'public/what-the-scorecard-left-out.mp4'
 ],{stdio:['pipe','inherit','inherit']});
 const closed=once(encoder,'exit');
 for(let start=0;start<fps*story.duration;start+=8){
  const group=await Promise.all(Array.from({length:Math.min(8,fps*story.duration-start)},(_,i)=>render((start+i)/fps).raw().toBuffer()));
  for(const rgb of group)if(!encoder.stdin.write(rgb))await once(encoder.stdin,'drain');
  if(start%(fps*5)===0)console.log(start/fps+'s');
 }
 encoder.stdin.end();
 if((await closed)[0]!==0)throw new Error('Video encoding failed');
}
