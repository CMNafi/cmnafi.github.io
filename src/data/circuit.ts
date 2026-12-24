export const stops = [
  { name:'My Story', path:'/story/', description:'I left Dinajpur at twelve. By sixteen I was in China, learning to listen in a new language.', more:[['Animated story','/journey/'],['Work & education','/story/#record']] },
  { name:'Field Notes', path:'/field-notes/', description:'At SkyBridge Associates, a book from my mentor made me wonder who leaders call for advice.', more:[['Books','/field-notes/category/books/'],['Finance','/field-notes/category/finance/'],['Latest note','/journey/#home-notebook'],['Field Notes atlas','/field-notes/atlas/']] },
  { name:'Garage', path:'/garage/', description:'At Dasseti I ask how people work. At home I turn those questions into tools.', more:[['Try the tools','/journey/#garage'],['Design experiments','/journey/#beta-lab'],['Startup stack','/startup/']] },
  { name:'Play', path:'/play/', description:'I follow F1 closely enough to turn my website into a circuit.', more:[['Formula 1','/play/f1/'],['FPL','/play/fpl/'],['World Cup','/world-cup-2026/']] },
  { name:'Cricket', path:'/play/cricket/', description:'In Florida, I had seven to defend against the Hurricanes. We won by three.', more:[['2026 season','/play/cricket/#season-2026'],['Match reports','/field-notes/category/cricket/']] },
  { name:'Films', path:'/films/', description:'I still think about the wides. I made a short film about what the score left out.', more:[['The next innings','/films/?film=season'],['What the scorecard left out','/films/?film=scorecard']] },
  { name:'Idea Map', path:'/atlas/', description:'One book led to another. Follow the connections between what I read, write and build.', more:[['My work','/atlas/#professional'],['Reading','/journey/#scene-books'],['Fab · Site map','/fab/']] },
  { name:'Connect', path:'/connect/', description:'My favorite part of a new room is the conversation. What’s on your mind?', more:[] },
];

// Each marker starts one continuous portion of the lap. The compact circuit
// uses its own corners so labels and touch targets stay clear of the road.
type Turn = [number,number,string,number,number];
export const wide:Turn[] = [
  [308,421,'H153 Q80 421 112 360 L163 262',0,74],
  [163,262,'L234 129 Q250 96 292 96 H368',-88,-21],
  [368,96,'H462 Q498 96 498 132 V157 Q498 202 543 202 H589 Q622 202 637 173 L674 105 Q689 78 727 78 H777',0,-56],
  [777,78,'H987 Q1051 78 1020 142 L981 221',0,-48],
  [981,221,'L946 290 Q930 324 969 339 L1017 359 Q1060 378 1024 420 L997 449 Q975 476 926 455 L866 429',88,16],
  [866,429,'L739 374 Q717 365 701 343 L674 305',-12,61],
  [674,305,'Q652 274 616 274 H539 Q481 274 515 329 L541 370 Q575 421 504 421 H481',94,-32],
  [481,421,'H308',42,65]
];
export const compact:Turn[] = [
  [98,404,'H63 Q31 404 43 371 L113 208',-18,42],
  [113,208,'Q129 174 91 164 L61 156 Q30 148 47 116 L75 64',-65,-10],
  [75,64,'Q84 48 102 48 H243 Q273 48 272 77 V94',-5,-47],
  [272,94,'V119 Q272 136 297 151 Q330 171 330 196 V223',50,-41],
  [330,223,'V370 Q330 424 292 398 L246 365',-60,-19],
  [246,365,'L190 324 Q162 305 182 266 L201 229',35,76],
  [201,229,'Q224 185 188 177 Q169 174 158 203 L115 305 Q102 338 133 355 L155 366 Q179 377 165 404',44,46],
  [165,404,'Q162 410 147 407 Q133 404 122 404 H98',28,42]
];
export const number=(i:number)=>String(i+1).padStart(2,'0');
