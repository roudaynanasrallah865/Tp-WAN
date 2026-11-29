(function(){
'use strict';
var S=window.SIM, steps=S.steps, N=steps.length;
var $=function(id){return document.getElementById(id)};
var stage=$('stage'), img=$('shot'), prog=$('prog'), cap=$('cap'), todo=$('todo'), err=$('err'), cnt=$('cnt');
var btnPrev=$('prev'), btnNext=$('next'), btnMode=[$('m-play'),$('m-demo')], btnStop=$('stop');
var cur=0, mode='play', solved=[], firstTry=[], tries=[], demoTimer=null, typing=null;
var total=steps.filter(function(s){return s.type!=='info'}).length;
function fix(t){return (t||'').replace(/'/g,'\u2019')}
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function norm(s){return s.trim().replace(/\s+/g,' ').toLowerCase()}
function same(input,expected,loose){
  var a=norm(input), b=norm(expected);
  if(a===b) return true;
  if(!loose) return false;
  var x=a.split(' '), y=b.split(' ');
  if(x.length!==y.length) return false;
  for(var i=0;i<x.length;i++){
    if(x[i]===y[i]) continue;
    var min=i===0?2:1;
    if(/^[a-z-]+$/.test(y[i]) && x[i].length>=min && y[i].indexOf(x[i])===0) continue;
    return false;
  }
  return true;
}
function accepts(step,val){
  return step.accept.some(function(e){return same(val,e,step.mode==='cmd')});
}
function clearDemo(){ if(demoTimer){clearTimeout(demoTimer);demoTimer=null} if(typing){clearInterval(typing);typing=null} }
function render(){
  clearDemo();
  var st=steps[cur];
  img.src=st.img;
  var nx=steps[cur+1]; if(nx){ var p=new Image(); p.src=nx.img; }
  stage.querySelectorAll('.field,.hit,.end').forEach(function(n){n.remove()});
  var c=fix(st.caption||''), i=c.indexOf(' -- ');
  cap.innerHTML=i>0?'<b>'+esc(c.slice(0,i))+'</b>'+esc(c.slice(i+4)):esc(c);
  err.className='err'; err.textContent='';
  if(st.type==='info'){
    todo.style.display='none';
  }else{
    todo.style.display='';
    var h=fix(st.hint||'').replace(/^(Tapez le filtre|Tapez|Cliquez sur)\s*:?\s*/,'');
    var lead=st.type==='click'?'Cliquez sur ':(st.mode==='filter'?'Tapez le filtre : ':'Tapez : ');
    var tail=st.type==='click'?'':' puis Entrée';
    var body=(st.hint||'').replace(/ puis Entr\S+$/,'').replace(/^(Tapez le filtre|Tapez|Cliquez sur)\s*:?\s*/,'');
    todo.innerHTML=esc(lead)+(st.type==='click'?esc(fix(body)):'<code>'+esc(body)+'</code>')+esc(tail);
  }
  var r=st.rect;
  if(st.type==='input'){
    var f=document.createElement('input');
    f.className='field '+st.mode; f.type='text'; f.autocomplete='off'; f.spellcheck=false;
    f.setAttribute('autocapitalize','off'); f.setAttribute('aria-label',st.mode==='cmd'?'Commande IOS':'Filtre Wireshark');
    f.placeholder=st.mode==='cmd'?'Commande IOS':'Filtre Wireshark';
    place(f,r); stage.appendChild(f);
    f.addEventListener('keydown',function(e){ if(e.key==='Enter'){e.preventDefault();submit(f.value)} });
    if(!solved[cur]) setTimeout(function(){f.focus()},30); else {f.value=st.accept[0];f.disabled=true;f.classList.add('ok')}
  }else if(st.type==='click'){
    var b=document.createElement('button');
    b.className='hit'+(solved[cur]?' done':''); b.setAttribute('aria-label','Zone à cliquer');
    place(b,r); stage.appendChild(b);
    b.addEventListener('click',function(e){e.stopPropagation();success()});
    stage.onclick=function(){ if(steps[cur].type==='click'&&!solved[cur]) fail() };
  }
  if(st.type!=='click') stage.onclick=null;
  var pct=N>1?cur/(N-1)*100:100; prog.style.width=pct+'%';
  cnt.textContent=(cur+1)+' / '+N;
  btnPrev.disabled=cur===0;
  var gate=st.type!=='info'&&!solved[cur]&&mode==='play';
  btnNext.disabled=cur===N-1||gate;
  if(cur===N-1) showEnd();
  scale();
  if(mode==='demo') demoStep();
}
function place(el,r){
  el.style.left=(r[0]/1242*100)+'%'; el.style.top=(r[1]/1060*100)+'%';
  el.style.width=(r[2]/1242*100)+'%'; el.style.height=(r[3]/1060*100)+'%';
}
function scale(){
  var u=stage.clientWidth/1242;
  stage.querySelectorAll('.field').forEach(function(f){f.style.setProperty('--fs',Math.max(11,12.5*u*1.05)+'px')});
}
window.addEventListener('resize',scale);
function submit(v){
  var st=steps[cur]; if(solved[cur]) return;
  tries[cur]=(tries[cur]||0)+1;
  if(accepts(st,v)) success(); else fail();
}
function fail(){
  var st=steps[cur];
  if(!solved[cur]) { tries[cur]=(tries[cur]||0)+(st.type==='click'?1:0); }
  err.textContent=fix(st.error||'Réessayez.'); err.className='err on';
  var f=stage.querySelector('.field'); if(f){f.classList.remove('bad');void f.offsetWidth;f.classList.add('bad')}
}
function success(){
  var st=steps[cur];
  if(solved[cur]) return;
  if(firstTry[cur]===undefined) firstTry[cur]=(tries[cur]||0)===0||(st.type==='input'&&tries[cur]===1);
  solved[cur]=true;
  var f=stage.querySelector('.field'); if(f){f.classList.add('ok');f.classList.remove('bad');f.disabled=true;}
  var h=stage.querySelector('.hit'); if(h) h.classList.add('done');
  err.className='err';
  if(mode==='play') setTimeout(function(){ if(cur<N-1) go(cur+1) },650);
}
function go(n){ if(n<0||n>=N) return; cur=n; render(); }
function showEnd(){
  var ok=firstTry.filter(Boolean).length, el=document.createElement('div'); el.className='end';
  var demoNote=mode==='demo'?'<p>Le mode Démo tape les commandes à votre place : il n’y a pas de score.</p>':'<p>commandes et actions réussies du premier coup.</p>';
  el.innerHTML='<h2>Simulation terminée</h2>'+(mode==='demo'?'':'<div class="score">'+ok+' / '+total+'</div>')+demoNote+
    '<div class="row"><button class="btn main" id="again">Recommencer</button><a class="btn" href="../../index.html" style="text-decoration:none">Retour aux TP</a></div>';
  stage.appendChild(el);
  el.querySelector('#again').onclick=function(){solved=[];firstTry=[];tries=[];setMode('play',true)};
}
function demoStep(){
  var st=steps[cur];
  if(cur===N-1){return}
  if(st.type==='info'){
    var w=Math.min(6500,2200+(st.caption||'').length*28);
    demoTimer=setTimeout(function(){go(cur+1)},w);
  }else if(st.type==='input'){
    var f=stage.querySelector('.field'), txt=st.accept[0], i=0;
    if(solved[cur]){demoTimer=setTimeout(function(){go(cur+1)},900);return}
    f.value='';
    demoTimer=setTimeout(function(){
      typing=setInterval(function(){
        f.value=txt.slice(0,++i);
        if(i>=txt.length){clearInterval(typing);typing=null;
          demoTimer=setTimeout(function(){ solved[cur]=true; f.classList.add('ok'); f.disabled=true; demoTimer=setTimeout(function(){go(cur+1)},1000)},500)}
      },45);
    },700);
  }else{
    demoTimer=setTimeout(function(){
      var h=stage.querySelector('.hit'); if(h) h.classList.add('done'); solved[cur]=true;
      demoTimer=setTimeout(function(){go(cur+1)},1100);
    },1600);
  }
}
function setMode(m,restart){
  mode=m; btnMode[0].setAttribute('aria-pressed',m==='play'); btnMode[1].setAttribute('aria-pressed',m==='demo');
  btnStop.style.display=m==='demo'?'':'none';
  if(restart){ if(m==='demo'){solved=[]} cur=0; }
  else if(m==='demo'){ /* resume from current slide */ }
  render();
}
btnMode[0].onclick=function(){ if(mode!=='play'){ solved=[];firstTry=[];tries=[]; setMode('play',true)} };
btnMode[1].onclick=function(){ if(mode!=='demo'){ solved=[]; setMode('demo',true)} };
btnStop.onclick=function(){ clearDemo(); firstTry=[]; tries=[]; setMode('play',false); };
btnPrev.onclick=function(){go(cur-1)};
btnNext.onclick=function(){go(cur+1)};
document.addEventListener('keydown',function(e){
  var t=e.target&&e.target.tagName; if(t==='INPUT') return;
  if(e.key==='ArrowRight'&&!btnNext.disabled) go(cur+1);
  if(e.key==='ArrowLeft'&&cur>0) go(cur-1);
});
setMode('play',true);
})();
