// Mimi Runner — v54
// Chats: 1 toutes les 7s, spawn hors-champ à droite, ne se touchent jamais.

const canvas=document.getElementById('gameCanvas');
const ctx=canvas.getContext('2d');
const hud=document.getElementById('hud');
const timerEl=document.getElementById('timer');
const startOverlay=document.getElementById('startOverlay');
const bigScoreEl=document.getElementById('bigScore');
const L=document.getElementById('left');
const R=document.getElementById('right');
const J=document.getElementById('jump');

function resize(){canvas.width=innerWidth;canvas.height=innerHeight;baseGroundY=canvas.height-96;}
let baseGroundY=0; resize(); addEventListener('resize',resize);

// Images (.PNG exact)
const bg=new Image();bg.src='paris.PNG';
const mimiImg=new Image();mimiImg.src='Mimi.PNG';
const boneImg=new Image();boneImg.src='bone.PNG';
const goldImg=new Image();goldImg.src='goldbone.PNG';
const catImg=new Image();catImg.src='cat.PNG';
const tombImg=new Image();tombImg.src='tomb.PNG';

// Joueur
const GRAV=0.55;
const player={x:140,y:0,w:56,h:56,vy:0,onGround:false,speed:4}; player.y=baseGroundY-player.h;

// Monde/état
let camX=0,moveL=false,moveR=false,score=0,timeLeft=30,lastTs=0,gameActive=false,overlayTimeout=null;
let bones=[],holes=[],nextHoleX=null,lastHoleEnd=-1e9,holeCount=0;

// Chats (nouvelle logique)
const CAT_W=64,CAT_H=48,CAT_SPEED=-0.9;
let cats=[];
let catSpawnTimer=0;
const CAT_SPAWN_PERIOD=7;
const CAT_MIN_GAP=220;
const CAT_OFFSCREEN_MIN=240, CAT_OFFSCREEN_MAX=360;

// Trous
const HOLE_MIN_W=60, HOLE_MAX_W=120, HOLE_GAP_MARGIN=160;

// Os
const BONE_MAX=300;

// Utils
const overlap=(ax,ay,aw,ah,bx,by,bw,bh)=> ax<bx+bw && ax+aw>bx && ay<by+bh && ay+ah>by;

function spawnBone(){
  if(!gameActive) return;
  const gap=180+Math.random()*120;
  const x=camX+canvas.width+gap;
  const y=baseGroundY-(40+Math.floor(Math.random()*70));
  const isGold=Math.random()<0.10;
  bones.push({x,y,w:28,h:22,isGold,pts:isGold?5:1});
}
setInterval(()=>{ spawnBone(); if(bones.length>BONE_MAX) bones.splice(0,bones.length-BONE_MAX); },500);

function countVisibleHoles(){ const L=camX,R=camX+canvas.width; let c=0; for(const h of holes){ if(h.x+h.w>=L && h.x<=R) c++; } return c; }

function scheduleHoleIfNeeded(){
  if(!gameActive) return;
  if (countVisibleHoles()===0 && nextHoleX===null){
    const dist=canvas.width+HOLE_GAP_MARGIN;
    nextHoleX=Math.max(camX+canvas.width+dist, lastHoleEnd+dist);
  }
  if (nextHoleX!==null && (nextHoleX-camX) < canvas.width+8){
    const w=Math.floor(HOLE_MIN_W+Math.random()*(HOLE_MAX_W-HOLE_MIN_W));
    holes.push({x:nextHoleX,w});
    lastHoleEnd=nextHoleX+w; holeCount++;
    nextHoleX=null;
  }
}

// Chats : spawn toutes les 7s, hors-champ, ne se touchent pas
function trySpawnCat(dt){
  catSpawnTimer += dt;
  if (!gameActive) return;
  if (catSpawnTimer < CAT_SPAWN_PERIOD) return;
  catSpawnTimer = 0;

  let off = CAT_OFFSCREEN_MIN + Math.random()*(CAT_OFFSCREEN_MAX - CAT_OFFSCREEN_MIN);
  let x = camX + canvas.width + off;
  const y = baseGroundY - CAT_H;

  for (const c of cats){
    if (Math.abs(x - c.x) < CAT_MIN_GAP) x = c.x + CAT_MIN_GAP;
  }
  cats.push({x,y,w:CAT_W,h:CAT_H,vx:CAT_SPEED,vy:0});
}

// Contrôles
addEventListener('keydown',e=>{
  if(e.code==='ArrowLeft')  moveL=true;
  if(e.code==='ArrowRight') moveR=true;
  if(e.code==='Space'||e.code==='ArrowUp') jump();
});
addEventListener('keyup',e=>{
  if(e.code==='ArrowLeft')  moveL=false;
  if(e.code==='ArrowRight') moveR=false;
});
['touchstart','mousedown'].forEach(ev=>{
  L && L.addEventListener(ev,e=>{e.preventDefault();moveL=true},{passive:false});
  R && R.addEventListener(ev,e=>{e.preventDefault();moveR=true},{passive:false});
  J && J.addEventListener(ev,e=>{e.preventDefault();jump()},{passive:false});
});
['touchend','touchcancel','mouseup','mouseleave'].forEach(ev=>{
  L && L.addEventListener(ev,()=>moveL=false);
  R && R.addEventListener(ev,()=>moveR=false);
});
function jump(){ if(gameActive && player.onGround){ player.vy=-9.2; player.onGround=false; } }

// Cycle de vie
function showEndWithScore(){
  bigScoreEl.textContent=`Score : ${score} os`;
  bigScoreEl.style.display='block';
  timerEl.textContent='30s';
  startOverlay.style.display='flex';
}
function die(){ gameActive=false; if(overlayTimeout) clearTimeout(overlayTimeout); overlayTimeout=setTimeout(showEndWithScore,1500); }
function endByTimer(){ gameActive=false; showEndWithScore(); }

function startGame(){
  gameActive=false; moveL=moveR=false; score=0; hud.textContent='Os: 0';
  timeLeft=30; timerEl.textContent='30s'; lastTs=0;
  camX=0; bones.length=0; holes.length=0; nextHoleX=null; lastHoleEnd=-1e9; holeCount=0;
  cats.length=0; catSpawnTimer=0;
  player.x=140; player.y=baseGroundY-player.h; player.vy=0; player.onGround=true;
  for(let i=0;i<12;i++) spawnBone();
  scheduleHoleIfNeeded(); scheduleHoleIfNeeded();
  bigScoreEl.style.display='none';
  startOverlay.style.display='none';
  gameActive=true;
}
window.startGame=startGame;

// Boucle
function loop(ts){
  if (gameActive){
    if(!lastTs) lastTs=ts; const dt=(ts-lastTs)/1000; lastTs=ts;
    timeLeft-=dt; if(timeLeft<=0){ timeLeft=0; endByTimer(); }
    timerEl.textContent=`${Math.ceil(timeLeft)}s`;

    const worldX=camX+player.x;
    const overHole=holes.some(h=>worldX+player.w*0.5>h.x && worldX+player.w*0.5<h.x+h.w);
    const gY=overHole ? canvas.height+1000 : baseGroundY;
    player.y+=player.vy;
    if(player.y+player.h<gY){ player.vy+=GRAV; player.onGround=false; }
    else { player.vy=0; player.y=gY-player.h; player.onGround=true; }
    if(player.y>canvas.height) die();
    if(moveR) camX+=player.speed;
    if(moveL) camX=Math.max(0, camX-player.speed);

    trySpawnCat(dt);
  } else {
    lastTs=ts;
  }

  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawBackground();
  scheduleHoleIfNeeded();
  drawGround();
  drawBones();
  drawMimi();
  updateAndDrawCats();

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Dessins
function drawBackground(){
  if(!bg.complete){ ctx.fillStyle='#87c7ff'; ctx.fillRect(0,0,canvas.width,canvas.height); return; }
  const w=bg.width,h=bg.height, scale=Math.max(canvas.height/h,1);
  const dw=w*scale, dh=h*scale, shift=(camX*0.5)%dw;
  for(let x=-shift; x<=canvas.width; x+=dw) ctx.drawImage(bg,x,0,dw,dh);
}

function drawGround(){
  const vis=holes.map(h=>({sx:h.x-camX,ex:h.x-camX+h.w})).filter(h=>h.ex>0 && h.sx<canvas.width).sort((a,b)=>a.sx-b.sx);
  const segments=[]; let from=0;
  for(const h of vis){ const a=Math.max(0,h.sx), b=Math.min(canvas.width,h.ex); if(a>from) segments.push([from,a]); from=Math.max(from,b); }
  if(from<canvas.width) segments.push([from,canvas.width]);

  ctx.fillStyle='#3b2a1d'; for(const [a,b] of segments) ctx.fillRect(a,baseGroundY,b-a,canvas.height-baseGroundY);

  const tw=48,th=20;
  for(const [a,b] of segments){
    let x=a - ((camX*0.8)%tw);
    for(; x<b; x+=tw){
      const xx=Math.max(x,a), w=Math.min(tw-2,b-xx); if(w<=0) continue;
      ctx.fillStyle='#b8743b'; ctx.fillRect(xx,baseGroundY-20,w,th);
      ctx.strokeStyle='#8b5a2b'; ctx.strokeRect(xx+0.5,baseGroundY-20.5,w-1,th-1);
    }
  }
}

function drawMimi(){
  if(mimiImg.complete) ctx.drawImage(mimiImg,player.x,player.y,player.w,player.h);
  ctx.font='16px system-ui,-apple-system'; ctx.fillStyle='#fff'; ctx.textAlign='center';
  ctx.fillText('Mimi', player.x+player.w/2, player.y-10);
}

function drawBones(){
  for(let i=bones.length-1;i>=0;i--){
    const b=bones[i];
    b.x -= (gameActive&&moveR?player.speed:0);
    b.x += (gameActive&&moveL?player.speed:0);
    const sx=b.x-camX, img=b.isGold?goldImg:boneImg;
    if(img.complete) ctx.drawImage(img,sx,b.y,b.w,b.h);
    const padX=b.w*0.45,padY=b.h*0.50, bx=sx+padX,by=b.y+padY,bw=b.w-padX*2,bh=b.h-padY*2;
    if(gameActive && overlap(player.x,player.y,player.w,player.h,bx,by,bw,bh)){ bones.splice(i,1); score+=(b.pts||1); hud.textContent='Os: '+score; }
  }
}

// Chats
function updateAndDrawCats(){
  for (let i=cats.length-1;i>=0;i--){
    const c = cats[i];
    const cx=c.x+c.w*0.5;
    const overHole=holes.some(h=>cx>h.x && cx<h.x+h.w);
    const gY=overHole ? canvas.height+1000 : baseGroundY;
    if (c.y+c.h<gY){ c.vy+=GRAV; c.y+=c.vy; } else { c.vy=0; c.y=gY-c.h; }

    c.x += c.vx;
    c.x -= (gameActive&&moveR?player.speed:0);
    c.x += (gameActive&&moveL?player.speed:0);

    for (let j=0;j<cats.length;j++){
      if (i===j) continue;
      const o = cats[j];
      if (o.x < c.x && (c.x - o.x) < CAT_MIN_GAP){
        c.x = o.x + CAT_MIN_GAP;
      }
    }

    if ((c.x - camX) < -400 || c.y > canvas.height){
      cats.splice(i,1);
      continue;
    }

    if (catImg.complete){
      const sx=c.x-camX;
      ctx.drawImage(catImg, sx, c.y, c.w, c.h);
      const px=c.w*0.45,py=c.h*0.50, hx=sx+px,hy=c.y+py,hw=c.w-px*2,hh=c.h-py*2;
      if (gameActive && overlap(player.x,player.y,player.w,player.h,hx,hy,hw,hh)) die();
    }
  }
}
