// BANDERAS — configurar Supabase en CONFIG antes de publicar.
const CONFIG = {
  supabaseUrl: "https://lmfowbzcwtigjmwcbfzh.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxtZm93Ynpjd3RpZ2ptd2NiZnpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4ODExNDgsImV4cCI6MjExMzQ1NzE0OH0.4DyMjHg0rPhZ1otqif8qLl9geJqaC0cKCFGD0u7OzbI"
};

const $ = (id) => document.getElementById(id);
const screens = ["home","game","result","ranking"];
let countries = [], questions = [], current = 0, score = 0, timerId = null;
let seconds = 10, locked = false, player = "";
let homeFlagTimer = null, homeFlagIndex = 0;
let db = null;
const configured = !CONFIG.supabaseUrl.startsWith("PEGAR_") && !CONFIG.supabaseAnonKey.startsWith("PEGAR_");
if (configured && window.supabase) db = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);

function show(name){ screens.forEach(s => $(s).classList.toggle("hidden",s!==name)); }
function shuffle(a){ const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];} return b; }
function countryName(c){
  const code=(c.alpha2Code || c.cca2 || "").toUpperCase();
  const fallback=c.translations?.spa?.common || (typeof c.name === "string" ? c.name : c.name?.common || c.name?.official) || code;
  if(code){
    try{
      const spanishName=new Intl.DisplayNames(["es"],{type:"region"}).of(code);
      if(spanishName && spanishName.toUpperCase()!==code) return spanishName;
    }catch(e){}
  }
  return fallback;
}
async function loadCountries(){
  if(countries.length) return countries;
  // REST Countries v3.1 fue discontinuado; usamos countries.dev, sin API key.
  const res = await fetch("https://countries.dev/countries?fields=name,alpha2Code,flags&sort=name");
  if(!res.ok) throw new Error(`Error al cargar países (${res.status}).`);
  const data = await res.json();
  if(!Array.isArray(data)) throw new Error("La respuesta del servicio de países no tiene el formato esperado.");
  countries = data.filter(c=>(c.alpha2Code || c.cca2) && (c.flags?.svg || c.flags?.png)).map(c=>({code:(c.alpha2Code || c.cca2).toLowerCase(),name:countryName(c),flag:c.flags?.svg || c.flags?.png})).filter(c=>c.name && c.flag);
  if(countries.length < 10) throw new Error("El servicio devolvió menos de 10 países.");
  countries.sort((a,b)=>a.name.localeCompare(b.name,"es"));
  return countries;
}
const EASY_CODES = new Set("ar uy br cl py bo pe ec co ve us ca mx cu es pt fr it de gb ie nl ch at be se no fi ru cn jp kr in au nz eg za".split(" "));
const MEDIUM_CODES = new Set((
  "ar uy br cl py bo pe ec co ve us ca mx cu es pt fr it de gb ie nl ch at be se no fi ru cn jp kr in au nz eg za " +
  "is dk pl cz sk hu ro bg gr ua tr il sa ae qa ir pk bd lk np th vn kh my sg id ph tw mn kz uz ge am az " +
  "ma tn dz ng ke gh et tz zw na bw zm ao mz mg mu sn ci cm ug rw sd jo lb sy iq af mm la bn fj pg"
).split(/\s+/));
function makeQuestions(){
  const level=$("difficulty").value;
  const pool=countries.filter(c=>level==="easy"?EASY_CODES.has(c.code):level==="medium"?MEDIUM_CODES.has(c.code):true);
  if(pool.length<10) throw new Error("No hay suficientes países para esta dificultad.");
  const seenKey="banderas_seen_"+level;
  let seen=JSON.parse(localStorage.getItem(seenKey)||"[]");
  let available=pool.filter(c=>!seen.includes(c.code));
  if(available.length<10){seen=[];available=[...pool];}
  const picked=shuffle(available).slice(0,10);
  localStorage.setItem(seenKey,JSON.stringify([...seen,...picked.map(c=>c.code)]));
  return picked.map(correct=>{
    const wrong=shuffle(pool.filter(c=>c.code!==correct.code)).slice(0,3);
    return {correct,options:shuffle([correct,...wrong])};
  });
}
function startTimer(){
  clearInterval(timerId);seconds=10;locked=false;$("timer").textContent=seconds;
  $("timer").style.borderColor="#fbbf24";$("timer").style.color="#fbbf24";
  timerId=setInterval(()=>{seconds--;$("timer").textContent=seconds;
    if(seconds<=3){$("timer").style.borderColor="#fb7185";$("timer").style.color="#fb7185";}
    if(seconds<=0){clearInterval(timerId);choose(null);}
  },1000);
}
function renderQuestion(){
  const q=questions[current];locked=false;
  $("questionCount").textContent=`PREGUNTA ${current+1} / 10`;
  $("score").textContent=score;$("progressBar").style.width=`${(current+1)*10}%`;
  $("flag").src=q.correct.flag;$("flag").alt="Bandera de un país";
  $("feedback").textContent="";
  const area=$("answers");area.innerHTML="";
  q.options.forEach(option=>{
    const btn=document.createElement("button");btn.className="answer";btn.textContent=option.name;
    btn.addEventListener("click",()=>choose(option));area.appendChild(btn);
  });
  startTimer();
}
function choose(option){
  if(locked)return;locked=true;clearInterval(timerId);
  const q=questions[current],correct=!!option&&option.code===q.correct.code;
  const buttons=[...$("answers").children];
  buttons.forEach((b,i)=>{b.disabled=true;if(q.options[i].code===q.correct.code)b.classList.add("correct");else if(option&&q.options[i].code===option.code)b.classList.add("wrong");});
  if(correct){score+=seconds;$("feedback").textContent=`¡Correcto! +${seconds} puntos`;}
  else $("feedback").textContent=option?`No era esa. La respuesta es ${q.correct.name}.`:`¡Se terminó el tiempo! Era ${q.correct.name}.`;
  $("score").textContent=score;
  setTimeout(()=>{current++;if(current<10)renderQuestion();else finishGame();},1050);
}
function resultRoast(points){
  const messages = points <= 10 ? [
    "¿Eso fue una partida o un intento de desorientar al planeta?",
    "La geografía acaba de pedir que no la relaciones con vos.",
    "Tranqui, no todos pueden ubicar un país… aparentemente.",
    "Con ese resultado, el globo terráqueo está preocupado."
  ] : points <= 20 ? [
    "Bueno… al menos reconociste que el mundo tiene países.",
    "Estuviste cerca. Cerca de necesitar un atlas, digo.",
    "La brújula te quiere ayudar, pero no sabe por dónde empezar.",
    "No fue brillante, pero tampoco llamemos a la ONU."
  ] : points <= 30 ? [
    "Aprobaste raspando. El mapa te da una segunda oportunidad.",
    "Mitad geógrafo, mitad turista perdido.",
    "Hay esperanza: ya no confundís todos los continentes.",
    "Correcto a ratos. Como el GPS cuando pierde señal."
  ] : points <= 40 ? [
    "¡Bastante bien! El atlas empieza a respetarte.",
    "Se nota que alguna vez miraste un mapa.",
    "Buen resultado. Ya podés opinar en una sobremesa.",
    "Casi experto. No te agrandes, que quedan países."
  ] : [
    "¡Impecable! ¿Tenés un mapa tatuado o qué?",
    "¡Una bestia! National Geographic quiere tu teléfono.",
    "¡50 puntos! El mundo es tuyo… por lo menos en este juego.",
    "¡Excelente! Ya podés dar clases de geografía (con humildad)."
  ];
  return messages[Math.floor(Math.random()*messages.length)];
}
async function saveScore(){
  if(!db){$("resultDetail").textContent="Para guardar tu puntaje y compartir el ranking, falta conectar Supabase.";return;}
  try{
    const {error}=await db.from("scores").insert({player_name:player,score});
    if(error)throw error;
    $("resultDetail").textContent="Tu puntaje quedó guardado en el ranking.";
  }catch(e){console.error("Error guardando puntaje en Supabase:",e);const detail=e?.message||e?.details||e?.hint||String(e);$("resultDetail").textContent="Error de Supabase: "+detail;}
}
function finishGame(){
  show("result");$("resultName").textContent=player;$("finalScore").textContent=score;$("roastMessage").textContent=resultRoast(score);
  $("resultDetail").textContent="Guardando tu resultado…";saveScore();
}
async function startGame(){
  player=$("playerName").value.trim();
  if(!player){$("playerName").focus();$("playerName").placeholder="Primero escribí tu nombre";return;}
  $("startBtn").disabled=true;$("startBtn").textContent="CARGANDO…";
  try{await loadCountries();questions=makeQuestions();current=0;score=0;show("game");renderQuestion();}
  catch(e){alert("No se pudo cargar el banco de banderas. Revisá tu conexión e intentá de nuevo.");}
  finally{$("startBtn").disabled=false;$("startBtn").innerHTML='JUGAR <span>→</span>';}
}
async function showRanking(){
  show("ranking");const list=$("rankingList");list.innerHTML="";
  if(!db){list.innerHTML='<li class="empty">Conectá Supabase para ver el ranking compartido.</li>';return;}
  $("rankingStatus").textContent="Cargando…";
  const {data,error}=await db.from("scores").select("player_name,score").order("score",{ascending:false}).limit(10);
  if(error){$("rankingStatus").textContent="No se pudo cargar el ranking.";return;}
  $("rankingStatus").textContent="";
  if(!data?.length){list.innerHTML='<li class="empty">Todavía no hay partidas registradas.</li>';return;}
  data.forEach(row=>{const li=document.createElement("li");const name=document.createElement("span");name.className="person";name.textContent=row.player_name;const pts=document.createElement("strong");pts.textContent=`${row.score} pts`;li.append(name,pts);list.appendChild(li);});
}
async function startHomeFlagRotation(){
  try{
    await loadCountries();
    const preview=countries.filter(c=>c.flag);
    if(!preview.length)return;
    const canvas=$("homeFlagCanvas"),ctx=canvas.getContext("2d"),name=$("homeFlagName");
    const W=canvas.width,H=canvas.height;
    let flagImage=null,phase=0,last=0;
    function draw(t){
      const dt=Math.min((t-last)/1000,.05)||0;last=t;phase+=dt*2;
      ctx.clearRect(0,0,W,H);
      if(flagImage){
        const ratio=Math.min(W/flagImage.naturalWidth,H/flagImage.naturalHeight);
        const fw=flagImage.naturalWidth*ratio,fh=flagImage.naturalHeight*ratio;
        const left=(W-fw)/2,top=(H-fh)/2,step=2;
        for(let x=0;x<fw;x+=step){
          const u=x/fw;
          const wave=Math.sin(u*Math.PI*5-phase)*13+Math.sin(u*Math.PI*2.5-phase*.65)*4;
          const nu=Math.min(1,(x+step)/fw);
          const nw=Math.sin(nu*Math.PI*5-phase)*13+Math.sin(nu*Math.PI*2.5-phase*.65)*4;
          const stretch=step+nw-wave;
          const yWave=Math.sin(u*Math.PI*5-phase)*7;
          ctx.drawImage(flagImage,x/ratio,0,Math.min(step/ratio,flagImage.naturalWidth-x/ratio),flagImage.naturalHeight,left+x+wave,top+yWave,Math.max(1,stretch),fh);
        }
        for(let x=0;x<fw;x+=2){
          const u=x/fw,fold=Math.sin(u*Math.PI*5-phase);
          ctx.fillStyle="rgba(5,15,30,"+(.035+Math.pow(Math.max(0,-fold),2)*.25)+")";
          ctx.fillRect(left+x+Math.sin(u*Math.PI*5-phase)*13,top,2,fh);
        }
      }
      if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)requestAnimationFrame(draw);
    }
    function next(){
      const country=preview[homeFlagIndex++%preview.length];
      canvas.classList.remove("loaded");flagImage=null;
      const img=new Image();
      img.onload=()=>{flagImage=img;canvas.classList.add("loaded");};
      img.onerror=()=>canvas.classList.remove("loaded");
      img.src=country.flag;name.textContent=country.name;
    }
    next();last=0;requestAnimationFrame(draw);
    if(homeFlagTimer)clearInterval(homeFlagTimer);
    homeFlagTimer=setInterval(next,4000);
  }catch(e){console.warn("No se pudo cargar la bandera de portada:",e);}
}
$("startBtn").addEventListener("click",startGame);
startHomeFlagRotation();
$("playerName").addEventListener("keydown",e=>{if(e.key==="Enter")startGame();});
$("rankingBtn").addEventListener("click",showRanking);
$("rankingTop").addEventListener("click",showRanking);
$("backHome").addEventListener("click",()=>show("home"));
$("resultRanking").addEventListener("click",showRanking);
$("againBtn").addEventListener("click",()=>show("home"));
