// Yosha — charges proposées (progression double : d’abord les répétitions, puis la charge).
// Module sans dépendance à l’écran : testé par tests/prog.test.cjs
(function(root){
  const range=reps=>{const m=String(reps||'').match(/\d+/g);return m?[+m[0],+m[m.length-1]]:null};
  function nextLoad({ex,last,rpe,daysSince,wasLight,before}){const [lo,hi]=range(ex.reps),top=Math.max(...last.map(s=>s.w||0)),bar=rpe!=null&&rpe<=3?hi-1:hi,snap=w=>Math.max(ex.inc,Math.round(w/ex.inc)*ex.inc);
    if(daysSince>=14)return{w:snap(top*.9),kind:'reprise',r:hi};
    if(wasLight&&before>top)return{w:before,kind:'back',r:lo};
    if(last.length>=ex.sets&&last.every(s=>s.r>=bar))return rpe>=9?{w:top,kind:'hold',r:hi}:{w:top+ex.inc,kind:'up',r:lo};
    const minR=Math.min(...last.map(s=>s.r));
    if(last.filter(s=>s.r<lo).length>=2)return{w:snap(top*.95),kind:'down',r:hi};
    return{w:top,kind:'reps',r:Math.min(hi,minR+1)}}
  function deloadDue({weeks,hard,stalled}){
    if(weeks>=8)return{due:true,why:'8 semaines d’entraînement d’affilée'};
    if(weeks>=6&&hard>=3)return{due:true,why:'Beaucoup de séances « À fond » ces derniers temps'};
    if(weeks>=6&&stalled)return{due:true,why:'Plus de record depuis 3 semaines : le corps a besoin de souffler'};
    return{due:false}}
  // Bilan forme : tendance sur les derniers bilans (score 0 à 6, forme basse = 2 ou moins)
  function formeTrend({today,hist}){const day=s=>Date.parse(s+'T12:00:00Z')/864e5,last=hist.filter(h=>day(today)-day(h.d)<7).slice(-3);
    if(last.length===3&&last.every(h=>h.score<=2))return{kind:'rest'};
    if(last.length===3&&last.every(h=>h.s===0))return{kind:'sleep'};
    return{kind:'none'}}
  // Prévention des blessures : 2 blocs par semaine (lundi à dimanche)
  const dayN=s=>Math.round(Date.parse(s+'T12:00:00Z')/864e5),dow=s=>(new Date(s+'T12:00:00Z').getUTCDay()+6)%7;
  function prevDue({today,done,matchIn}){const t0=dayN(today),mon=t0-dow(today),wk=done.map(dayN).filter(d=>d>=mon&&d<=t0);
    if(wk.length>=2)return{due:false};
    if(wk.includes(t0))return{due:false};
    const left=7-dow(today);if(left>2-wk.length&&wk.includes(t0-1))return{due:false};
    return{due:true,soft:matchIn!=null&&matchIn<=1}}
  // Mode match en direct : la liste des appuis donne les totaux
  function liveTally({sp,ev}){const st={};let us=0,them=0;
    ev.forEach(e=>{if(e.k==='us')us+=e.v||1;else if(e.k==='them')them+=e.v||1;else{st[e.k]=(st[e.k]||0)+1;if(sp==='volley'&&e.k==='kill')st.att=(st.att||0)+1}});
    return{st,us,them}}
  const liveUndo=ev=>ev.slice(0,-1);
  // Poids + tour de taille : lecture des 4 dernières semaines
  function bodyRead({today,w,wa}){const t0=dayN(today),win=l=>l.filter(x=>t0-dayN(x.d)<=28&&dayN(x.d)<=t0).sort((a,b)=>a.d<b.d?-1:1),ok=l=>l.length>=2&&dayN(l[l.length-1].d)-dayN(l[0].d)>=14;
    w=win(w);wa=win(wa);if(!ok(w)||!ok(wa))return{kind:'wait'};
    const dW=w[w.length-1].kg-w[0].kg,dC=wa[wa.length-1].cm-wa[0].cm;
    const k=dC<=-1?(dW<=-1?'seche':'recompo'):dC>=1?'gras':dW>=1?'masse':dW<=-1?'eau':'stable';
    return{kind:k,dW,dC}}
  // Banque d’aliments : recherche sans accents (début de mot), portions, aliments récents
  const fnorm=t=>String(t||'').toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  function foodFind(q,bank,max=8){const w=fnorm(q).split(' ').filter(Boolean);if(!w.length)return[];const qq=w.join(' ');
    const out=[];bank.forEach((f,i)=>{const n=fnorm(f.n),words=(n+' '+fnorm(f.k)).split(' ');
      if(!w.every(x=>words.some(y=>y.startsWith(x))))return;
      out.push({f,i,s:n.startsWith(qq)?0:n.split(' ').some(y=>y.startsWith(w[0]))?1:2})});
    return out.sort((a,b)=>a.s-b.s||a.i-b.i).slice(0,max).map(o=>o.f)}
  function foodPortion(f,{m,g}){if(g!=null)m=g/f.g;if(!(m>0))return null;return{kc:Math.round(f.kc*m),pr:Math.round(f.pr*m),q:Math.round(f.g*m)}}
  function foodRecent(days,n=6){const out=[];Object.keys(days).sort().reverse().forEach(d=>[...days[d]].reverse().forEach(x=>{if(x.fid&&!out.includes(x.fid))out.push(x.fid)}));return out.slice(0,n)}
  const Prog={nextLoad,deloadDue,formeTrend,prevDue,liveTally,liveUndo,bodyRead,foodFind,foodPortion,foodRecent,fnorm};
  if(typeof module!=='undefined'&&module.exports)module.exports=Prog;else root.Prog=Prog;
})(typeof window!=='undefined'?window:this);
