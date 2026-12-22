const http = require('http');
const { WebSocketServer } = require('ws');
const DAMAGE = 8, COOLDOWN = 350;

const PAGE = String.raw`<!doctype html><html lang="bn"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>Real Wars</title><style>
*{box-sizing:border-box;margin:0}body{background:#10261f;color:#f2f5e9;font-family:system-ui,sans-serif;height:100dvh;overflow:hidden;display:grid;place-items:center;touch-action:manipulation}
#stage{position:relative;width:min(100vw,177.78dvh);aspect-ratio:16/9;overflow:hidden}
video,.layer{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#menu{background:#10261f;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:10px;z-index:5;text-align:center;padding:12px}
input,button{font:600 16px system-ui;padding:10px 16px;border-radius:6px;border:2px solid #ffb000;background:#173a2f;color:#f2f5e9}
button.main{background:#ffb000;color:#10261f}
#cross{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px;border:3px solid #fff;border-radius:50%}
#cross:after{content:'';position:absolute;left:17px;top:17px;width:4px;height:4px;background:currentColor}
#cross.on{border-color:#ff2d2d;color:#ff2d2d}
#top{position:absolute;top:8px;left:8px;right:8px;display:flex;justify-content:space-between;gap:8px;font-weight:700;text-shadow:0 1px 3px #000}
#targets{position:absolute;top:36px;left:8px;display:flex;flex-direction:column;gap:4px}
#targets button{font-size:12px;padding:4px 8px}#targets .sel{background:#ff2d2d}
#gun{position:absolute;bottom:0;left:50%;width:38%;pointer-events:none}.kick{transform:translateY(8%)}
#fire{position:absolute;right:4%;bottom:8%;width:84px;height:84px;border-radius:50%;background:#d62828;border-color:#fff}
#exit{position:absolute;left:8px;bottom:8px;font-size:12px}
.hide{display:none!important}
#rotate{display:none}@media(orientation:portrait){#rotate{display:grid;place-items:center;position:fixed;inset:0;background:#10261f;z-index:9}}
</style></head><body>
<div id="stage">
<video id="cam" playsinline muted></video>
<div id="cross"></div>
<div id="top"><span id="hp"></span><span id="msg"></span></div><div id="targets"></div>
<svg id="gun" viewBox="0 0 300 160"><path d="M128 20h44l14 100h-72z" fill="#2b2f33"/><path d="M142 8h16v20h-16z" fill="#111"/><path d="M118 112h64l8 48h-80z" fill="#44494f"/><path d="M40 160l52-48q18-14 34 4l14 44zM260 160l-52-48q-18-14-34 4l-14 44z" fill="#c98d68"/></svg>
<button id="fire">FIRE</button><button id="exit">বের হন</button>
<div id="menu" class="layer"><h1>Real Wars</h1>
<input id="name" placeholder="আপনার নাম" maxlength="12">
<div><input id="code" placeholder="রুম কোড" maxlength="6" size="9"> <button id="join">রুমে ঢুকুন</button></div>
<button id="practice">প্র্যাকটিস</button>
<div id="lobby"></div><button id="start" class="main hide">খেলা শুরু</button></div>
</div><div id="rotate">ফোনটা আড়াআড়ি ধরুন</div>
<script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js"></script>
<script>
var $=function(i){return document.getElementById(i)};
var ws,model,me,target,players=[],practice=false,playing=false,aim=false,last=0,score=0,loading;
function say(t){$('msg').textContent=t}
function stream(){
 var old=$('cam').srcObject;if(old)old.getTracks().forEach(function(t){t.stop()});
 return navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:640},height:{ideal:360},aspectRatio:{ideal:16/9},frameRate:{ideal:24,max:30}}})
 .then(function(s){$('cam').srcObject=s;return $('cam').play()})}
function full(){
 var d=document.documentElement;
 if(!d.requestFullscreen)return;
 d.requestFullscreen().then(function(){return screen.orientation.lock('landscape')}).catch(function(){})}
var turn;
function turned(){clearTimeout(turn);turn=setTimeout(function(){if(loading&&$('cam').srcObject&&innerWidth>innerHeight)stream().catch(function(){})},600)}
if(screen.orientation)screen.orientation.addEventListener('change',turned);else addEventListener('orientationchange',turned);
function camera(){
 if(!loading)loading=stream()
 .then(function(){say('ডিটেক্টর লোড হচ্ছে...');return cocoSsd.load({base:'lite_mobilenet_v2'})})
 .then(function(m){model=m;say('');detect()})
 .catch(function(e){loading=null;alert('ক্যামেরা বা ডিটেক্টর চালু হয়নি: '+e.message)});
 return loading}
var shot=document.createElement('canvas'),seen=0;shot.width=shot.height=300;
function detect(){
 var v=$('cam'),t0=Date.now();
 var side=Math.min(v.videoWidth,v.videoHeight)*0.7;
 if(!side)return setTimeout(detect,200);
 shot.getContext('2d').drawImage(v,(v.videoWidth-side)/2,(v.videoHeight-side)/2,side,side,0,0,300,300);
 model.detect(shot,6,0.25).then(function(list){
  if(list.some(function(d){var b=d.bbox,p=d.class==='cell phone'?35:10;
   return (d.class==='person'||d.class==='cell phone')&&150>b[0]-p&&150<b[0]+b[2]+p&&150>b[1]-p&&150<b[1]+b[3]+p}))seen=Date.now();
  aim=Date.now()-seen<400;
  $('cross').className=aim?'on':'';
  setTimeout(detect,Math.max(60,(Date.now()-t0)*0.5))}).catch(function(){setTimeout(detect,500)})}
function enter(){playing=true;$('menu').classList.add('hide');camera()}
function draw(){
 if(practice){$('hp').textContent='হিট: '+score;$('targets').innerHTML='';return}
 var mine=players.find(function(p){return p.id===me});if(!mine)return;
 $('hp').textContent='HP '+mine.hp;
 var foes=players.filter(function(p){return p.id!==me&&p.hp>0});
 if(!foes.some(function(p){return p.id===target}))target=foes[0]&&foes[0].id;
 $('targets').innerHTML='';
 foes.forEach(function(p){var b=document.createElement('button');b.textContent=p.name+' '+p.hp;
  if(p.id===target)b.className='sel';b.onclick=function(){target=p.id;draw()};$('targets').appendChild(b)})}
$('join').onclick=function(){
 full();
 var code=$('code').value.trim().toUpperCase();if(!code)return alert('রুম কোড লিখুন');
 camera();if(ws){ws.onclose=null;ws.close()}
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host);
 ws.onopen=function(){ws.send(JSON.stringify({t:'join',code:code,name:$('name').value||'Player'}))};
 ws.onclose=function(){alert('সার্ভারের সাথে সংযোগ কেটে গেছে');location.reload()};
 ws.onmessage=function(e){var m=JSON.parse(e.data);
  if(m.t==='error')return alert(m.text);
  if(m.t==='you'){me=m.id;return}
  players=m.players;
  if(m.playing&&!playing){practice=false;say('');enter()}
  if(!m.playing){playing=false;$('menu').classList.remove('hide');
   $('lobby').textContent=(m.winner?'বিজয়ী: '+m.winner+' | ':'')+'রুমে '+players.length+'/10: '+players.map(function(p){return p.name}).join(', ');
   $('start').classList.toggle('hide',players.length<2)}
  else{var mine=players.find(function(p){return p.id===me});if(mine&&mine.hp<=0)say('আপনি আউট')}
  draw()}};
$('start').onclick=function(){ws.send('{"t":"start"}')};
$('practice').onclick=function(){full();practice=true;score=0;enter();draw()};
$('exit').onclick=function(){location.reload()};
$('fire').onpointerdown=function(){
 if(!playing||!model||Date.now()-last<350)return;last=Date.now();
 $('gun').classList.add('kick');setTimeout(function(){$('gun').classList.remove('kick')},90);
 if(navigator.vibrate)navigator.vibrate(40);
 if(!aim)return;
 if(practice){score++;draw()}else ws.send(JSON.stringify({t:'hit',target:target}))};
</script></body></html>`;

const server = http.createServer((q, r) => {
  r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  r.end(PAGE);
});
const rooms = new Map();
let nextId = 1;
function send(room, winner) {
  const msg = JSON.stringify({ t: 'state', playing: room.playing, winner,
    players: room.list.map(p => ({ id: p.id, name: p.name, hp: p.hp })) });
  room.list.forEach(p => p.ws.send(msg));
}
function checkWin(room) {
  const alive = room.list.filter(p => p.hp > 0);
  if (room.playing && alive.length <= 1) {
    room.playing = false;
    send(room, alive[0] && alive[0].name);
  } else send(room);
}
new WebSocketServer({ server, maxPayload: 1024 }).on('connection', ws => {
  let room, me, code;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    const fail = text => ws.send(JSON.stringify({ t: 'error', text }));
    if (m.t === 'join' && !me) {
      code = String(m.code).slice(0, 6);
      const r = rooms.get(code) || { list: [], playing: false };
      if (r.playing) return fail('খেলা চলছে, পরে ঢুকুন');
      if (r.list.length >= 10) return fail('রুম ভর্তি');
      rooms.set(code, room = r);
      me = { id: nextId++, name: String(m.name).slice(0, 12), hp: 100, ws, last: 0 };
      room.list.push(me);
      ws.send(JSON.stringify({ t: 'you', id: me.id }));
      send(room);
    } else if (!me) return;
    else if (m.t === 'start' && !room.playing && room.list.length >= 2) {
      room.playing = true;
      room.list.forEach(p => p.hp = 100);
      send(room);
    } else if (m.t === 'hit' && room.playing && me.hp > 0 && Date.now() - me.last >= COOLDOWN - 50) {
      const t = room.list.find(p => p.id === m.target && p !== me && p.hp > 0);
      if (!t) return;
      me.last = Date.now();
      t.hp = Math.max(0, t.hp - DAMAGE);
      checkWin(room);
    }
  });
  ws.on('close', () => {
    if (!me) return;
    room.list = room.list.filter(p => p !== me);
    if (!room.list.length) rooms.delete(code); else checkWin(room);
  });
});
server.listen(process.env.PORT || 3000, () => console.log('Real Wars চলছে'));
