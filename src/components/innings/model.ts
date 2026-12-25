import records from './matches.json';
export type Match = Omit<(typeof records)[number],'fours'|'sixes'> & {fours:number|null;sixes:number|null};
export type Filter = 'all'|'four'|'six'|'runs';
export const matches:Match[] = records;
export const stages = ['Opening','Wake up','The drive','At the ground','Innings'];
export const seconds = [0,7,8,6,12];
export const score=(m:Match)=>m.runs+(m.notOut?'*':'');
export const format=(m:Match,year=true)=>new Date(m.date+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:year?'numeric':undefined,timeZone:'UTC'});
export const rate=(m:Match)=>(100*m.runs/m.balls).toFixed(2);
export function chapter(m:Match, i:number) {
  const titles=[m.title,'Before the sun.','On the road.',m.opponent?'Facing '+m.opponent+'.':'At the ground.',m.title];
  return {title:titles[i],text:[m.intro,m.wake,m.drive,m.ground,m.finish][i]};
}
export const caption=(m:Match)=>m.split==='Illustrative'?'Illustrative boundary counts and directions.':m.split==='Unavailable'?'Boundary counts unavailable.':'Counts from '+(m.split==='My own count'?'my own record':'the '+m.split.toLowerCase())+'. Directions are illustrative.';
