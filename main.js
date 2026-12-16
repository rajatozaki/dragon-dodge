import {createWordFlight, wordsPerFlight} from './word-flight.js';
import {createFlight} from "./flight.js";
import {createCourse} from "./course.js";
import * as T from 'three';
import {createDragon} from './dragon.js';
import {createSky} from './sky.js';
import {createSound} from './audio.js';

const $ = id => document.getElementById(id);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const sound = createSound();
const read = key => { try { return localStorage.getItem('dd:'+key); } catch { return null; } };
function save(key, value) { try { localStorage.setItem('dd:'+key, value); } catch {} }
const clamp = T.MathUtils.clamp, mix = T.MathUtils.lerp;
let muted = read('mute') === 'true';
let best = Math.max(0, Number(read('best')) || 0);
let color = clamp(Number.parseInt(read('color')) || 0,0,3);
$('best').textContent=best+' m';

let letter=0;
for (const word of document.querySelectorAll('h1 span')) {
  const chars = [...word.textContent];
  word.replaceChildren(...chars.map((char,i)=>{
    const el = document.createElement('i');
    const offset = letter - 5;
    el.dataset.letter=char;
    el.style.setProperty('--r',(offset*1.43+Math.sin(letter*4)*2.7)+'deg');
    el.style.setProperty('--dy',(offset*offset*.011-.086+.022*Math.cos(letter*2.5))+'em');
    el.style.setProperty('--d',letter++*.034+'s');
    const face=document.createElement('b');
    face.textContent=char;
    el.append(face);
    return el;
  }));
}
for (const [x,y,s] of [[9,36,2],[23,24,3],[35,32,1.5],[60,34,2.4],[79,17,2.8],[91,39,1.8],[27,62,2.7],[39,69,1.8],[70,64,2.2],[74,58,1.2],[20,76,1.7],[88,83,1.7]]) {
  $('sparkles').insertAdjacentHTML('beforeend','<svg style="left:'+x+'%;top:'+y+'%;font-size:'+s+'vmin;animation-delay:-'+(x%7*.57)+'s"><use href="#spark"/></svg>');
}

const renderer = new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true});
const camera=new T.PerspectiveCamera(46,1,.1,160);
const scene = new T.Scene();
scene.fog = new T.FogExp2(0xc9f2ff,.016);
scene.add(new T.HemisphereLight(0xfffcff,0xffddf3,1.76));
const sun = new T.DirectionalLight(0xfff1d6,2.05);
sun.position.set(-5,9,5);
const rim=new T.DirectionalLight(0xc9faff,1.51);
rim.position.set(3,5,-6);
scene.add(sun,rim);
const dragon=createDragon();
dragon.setColor(color);
scene.add(dragon.group);
const sky=createSky(scene);
let aspect;
function fit(){
  aspect=innerWidth/innerHeight;
  camera.aspect=aspect;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3400000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
}
fit();
addEventListener('resize',fit);

const course=createCourse(scene,sky);
let state='menu', game=createFlight(), time=0, progress=0;
let bump=0, change=0, held='', repeat=0, last=0, flash;
const panel=$('panel');
let wordMode = false;
const wordButtons = [...$('tile-choices').children];

function updateWordCard() {
  const {word, picture, letterIndex, completed, rows} = game;
  $('word-picture').textContent = picture;
  $('word-count').textContent = Math.min(wordsPerFlight, completed.length + 1) + ' / ' + wordsPerFlight;
  $('word-letters').replaceChildren(...[...word].map((letter, i) => {
    const slot = document.createElement('span');
    slot.textContent = letter;
    slot.className = i < letterIndex ? 'collected' : i === letterIndex ? 'current' : '';
    return slot;
  }));
  $('word-instruction').textContent = letterIndex < word.length
    ? 'Find ' + word[letterIndex]
    : 'You spelled ' + word + '!';
  const tiles = rows[0]?.tiles;
  $('tile-choices').hidden = !tiles || state !== 'run';
  if (tiles) wordButtons.forEach((button, i) => { button.textContent = tiles[i]; });
}

const directions={ArrowLeft:-1,ArrowRight:1,KeyA:-1,KeyD:1};
const colors=['Green','Blue','Pink','Purple'];
const animate=(el,frames,duration)=>{
  if(!motion.matches) return el.animate(frames,{duration,easing:'ease-out'});
};
function feedback(text){
  $('feedback').textContent=text;
  flash?.cancel();
  flash=$('feedback').animate(motion.matches?[{opacity:1},{opacity:0}]:[
    {opacity:0,scale:.5},{opacity:1,scale:1.15,offset:.22},
    {opacity:1,scale:1,offset:.69},{opacity:0,translate:'0 -38px'}
  ],{duration:1150,fill:'forwards'});
}

function render() {
  const fly=T.MathUtils.smootherstep(progress,0,1);
  const reduced=motion.matches;
  const t=reduced && fly===0?0:time;
  const turn=game.target-game.x;
  sky.update(t,aspect,fly);
  course.update(game,aspect,t,fly);
  scene.fog.density=mix(.014,.029,fly);
  const pose=course.pose(aspect,game.x);
  const hero=dragon.group;
  const menuSize=Math.min(1,aspect*1.035);
  const bob=reduced?0:Math.sin(t*2.67-.55)*.089;
  const menuY=(aspect>1.1?.04:-.132)+bob;
  const bounce= Math.sin(bump*Math.PI);
  hero.scale.setScalar(mix(menuSize,pose.size,fly)*(1-.13*Math.sin(change*Math.PI)));
  hero.position.set(mix(.15*menuSize,pose.x,fly),mix(menuY,pose.y+.045*Math.sin(t*5),fly)+bounce*.45,mix(-10,pose.z,fly));
  hero.rotation.set(mix(.092,.205,fly)+bounce*.26,
    mix(.27+.074*Math.sin(t*.96),Math.PI-.36*turn,fly)+change*.43,
    mix(Math.cos(t*1.32)*.035,turn*.42,fly)+bounce*.32,'YXZ');
  dragon.update(t,fly,turn);
  renderer.render(scene,camera);
}

function showState(next){
  state=next;
  document.body.dataset.state=state;
  const title=next==='menu'||next==='rules';
  $('menu').hidden=$('record').hidden=$('help').hidden=!title;
  $('stats').hidden=$('lives').hidden=title || wordMode;
  $('pause-btn').hidden=title;
  $('steer').hidden=next!=='run' || wordMode;
  $('word-card').hidden=!wordMode || next!=='run';
  $('tile-choices').hidden=true;
  if (wordMode && next==='run') updateWordCard();
  held='';
  if(panel.open) panel.close();
  if(next==='menu'||next==='run') return;
  $('rules').hidden=next!=='rules';
  $('results').hidden=next!=='over';
  $('home').hidden=next==='rules';
  $('word-results').hidden=next!=='word';
  const lessonDone = wordMode && game.completed.length === wordsPerFlight;
  $('heading').textContent={rules:'How to play',paused:'Paused',over:'Nice flying!',word:lessonDone?'Great reading!':'You spelled it!'}[next];
  $('action').textContent={rules:'Got it!',paused:'Resume',over:'Fly again',word:lessonDone?'Play again':'Next word'}[next];
  panel.showModal();
  $('action').focus({preventScroll:true});
}
function updateLives(){
  $('lives').setAttribute('aria-label',game.lives+' hearts');
  [...$('lives').children].forEach((el,i)=>el.classList.toggle('lost',i>=game.lives));
}
function start(learn = true){
  wordMode=learn;
  game=learn ? createWordFlight() : createFlight();
  progress=motion.matches?1:0;
  change=bump=0;
  $('stars').textContent='0';
  $('distance').textContent='0 m';
  if (!learn) updateLives();
  showState('run');
  sound.play('start');
  document.activeElement.blur();
}
function menu(){
  wordMode=false;
  progress=change=bump=0;
  game=createFlight();
  flash?.cancel();
  $('feedback').textContent='';
  showState('menu');
  sound.play('tap');
}
function finish(){
  const meters=Math.floor(game.distance);
  const record=meters>best;
  best=Math.max(best,meters);
  save('best',best);
  $('best').textContent=best+' m';
  $('cheer').textContent=record?'New best distance!':'Ready for another flight?';
  $('final-distance').textContent=meters+' m';
  $('final-stars').textContent=game.stars;
  $('final-best').textContent='Best distance  '+best+' m';
  sound.play(record?'best':'end');
  showState('over');
}
function togglePause(){
  if(state==='run'){
    showState('paused');
    sound.play('pause');
  }else if(state==='paused'){
    showState('run');
    sound.play('resume');
    document.activeElement.blur();
  }
}
function choose(direction){
  if(state!=='menu')return;
  color=(color+direction+4)%4;
  dragon.setColor(color);
  $('selection').textContent=colors[color]+' dragon';
  save('color',color);
  sound.play('change');
  change=motion.matches?0:1;
}
function audioUI(){
  sound.setEnabled(!muted);
  $('sound').setAttribute('aria-label',muted?'Turn on sound':'Mute sound');
  $('sound').querySelector('use').setAttribute('href',muted?'#muted':'#speaker');
}
audioUI();
$('selection').textContent=colors[color]+' dragon';
$('sound').onclick=()=>{
  muted=!muted;
  audioUI();
  save('mute',muted);
  sound.play('tap');
};
$('prev').onclick=()=>choose(-1);
$('next-dragon').onclick=()=>choose(1);
$('start').onclick=()=>start(true);
$('endless').onclick=()=>start(false);
wordButtons.forEach((button, i) => {
  button.onclick = () => {
    if (state === 'run' && wordMode) game.selectLane(i - 1);
  };
});
$('help').onclick=()=>{ sound.play('tap');showState('rules'); };
$('pause-btn').onclick=togglePause;
$('action').onclick=()=>{
  if (state==='rules') menu();
  else if (state==='paused') togglePause();
  else if (state==='word' && game.completed.length < wordsPerFlight) {
    game.nextWord();
    showState('run');
    sound.play('start');
  } else start(wordMode);
};
$('home').onclick=menu;
panel.oncancel=e=>{
  e.preventDefault();
  if(state==='paused') togglePause();
  else menu();
};

function steer(dir){
  game.steer(dir);
  if (!wordMode) animate($('steer').children[dir>0?1:0],[{scale:.88},{scale:1}],170);
}
for(const [i,button] of [...$('steer').children].entries()){
  button.onpointerdown=event=>{if(event.button===0)steer(i?1:-1);};
  button.onclick=event=>{if(event.detail===0)steer(i?1:-1);};
}
$('world').onpointerdown=e=>{
  if(state==='run' && e.button===0)steer(e.clientX<innerWidth/2?-1:1);
};
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  const dir=directions[e.code];
  if(dir && state==='run'){
    e.preventDefault();steer(dir);held=e.code;repeat=.38;
  }else if(dir && state==='menu'){
    e.preventDefault();choose(dir);
  }else if((e.code==='Escape'||e.code==='KeyP') && state==='run' || e.code==='KeyP' && state==='paused'){
    e.preventDefault();togglePause();
  }else if(e.code==='Space'||e.code==='Enter'){
    if(document.activeElement instanceof HTMLButtonElement)return;
    if(state==='menu')start();
    else if(state==='run')togglePause();
  }
});
addEventListener('keyup',e=>{if(held===e.code)held='';});
const autoPause=()=>{if(state==='run')togglePause();};
addEventListener('blur',autoPause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause();});

function advance(dt){
  if(held && (repeat-=dt)<=0){
    steer(directions[held]);repeat=.3;
  }
  if (wordMode) {
    advanceWordFlight(dt);
    return;
  }
  const events=game.step(dt);
  const distance=Math.floor(game.distance)+' m';
  if($('distance').textContent!==distance)$('distance').textContent=distance;
  for(const event of events){
    if(event==='end'){finish();break;}
    if(event==='star'){
      $('stars').textContent=game.stars;
      animate($('pickup'),[{scale:1},{scale:1.24},{scale:1}],290);
      if(game.stars%10===0)feedback(game.stars+' stars!');
    }else if(event==='bump'){
      updateLives();
      if(!motion.matches)bump=1;
      if(game.lives)feedback('Oops!');
    }else if(event==='milestone'){
      feedback(Math.floor(game.distance/100)*100+' m!');
    }
    if(game.lives)sound.play(event);
  }
}
function advanceWordFlight(dt) {
  const event = game.step(dt);
  wordButtons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(game.target === i - 1));
  });
  if (!event) return;
  updateWordCard();
  if (event === 'retry') feedback('Try that letter again');
  if (event === 'letter') {
    sound.play('star');
    const collected = $('word-letters').children[game.letterIndex - 1];
    animate(collected, [{ scale: 1.35 }, { scale: 1 }], 360);
  }
  if (event === 'word') {
    flash?.cancel();
    $('feedback').textContent = '';
    const finished = game.completed.length === wordsPerFlight;
    const words = finished ? game.completed : game.completed.slice(-1);
    $('word-results').replaceChildren(...words.map(([word, picture]) => {
      const badge = document.createElement('span');
      badge.textContent = picture + ' ' + word;
      return badge;
    }));
    sound.play(finished ? 'best' : 'milestone');
    showState('word');
  }
}

function tick(ms){
  const dt=Math.max(0,Math.min((ms-last)/1000,.05));
  last=ms;
  if(state==='menu'||state==='run'){
    time+=dt;
    bump=Math.max(0,bump-1.7*dt);
    change=Math.max(0,change-3.2*dt);
    if(state==='run'){
      if(progress<1)progress=Math.min(1,progress+dt*1.22);
      else advance(dt);
    }
  }
  render();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
