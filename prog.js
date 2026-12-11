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
  // Semaine de repas : rotation des repas, portions ajustées aux calories du jour, courses en paquets, budget
  const WMO=['Petit-déj','Midi','Collation','Soir'],WG={'Petit-déj':'pdj',Midi:'plat',Collation:'colla',Soir:'plat'};
  const wById=pool=>Object.fromEntries(pool.map(m=>[m.id,m]));
  function wDay(m,by,t){const s=k=>Object.values(m).reduce((a,id)=>a+(by[id]?by[id][k]:0),0),kc0=s('kc')||1,f=Math.min(2,Math.max(.6,Math.round(t/kc0*20)/20));
    return{m,f,t,kc:Math.round(kc0*f),pr:Math.round(s('pr')*f)}}
  function weekPlan({pool,kcal,off=0,train,sw={}}){const by=wById(pool),days=[];
    for(let d=0;d<7;d++){const m={};WMO.forEach(k=>{const l=pool.filter(x=>x.g===WG[k]);if(!l.length)return;
      m[k]=sw[d+'-'+k]||l[(d+off+(k==='Soir'?Math.floor(l.length/2):0))%l.length].id});
      days.push(wDay(m,by,kcal*(train?(train[d]?1.05:.95):1)))}
    return days}
  function weekShop({days,pool,ings,away=[]}){const by=wById(pool),need={};
    days.forEach((d,i)=>Object.entries(d.m).forEach(([k,id])=>{if(away.includes(i+'-'+k)||!by[id])return;by[id].ing.forEach(([g,q])=>{need[g]=(need[g]||0)+q*d.f})}));
    return Object.keys(need).filter(id=>ings[id]).map(id=>{const I=ings[id],n=need[id],packs=Math.max(1,Math.ceil(Math.round((n/I.pk-.05)*1000)/1000));
      return{id,need:Math.round(n),packs,cost:Math.round((I.dur?I.px*n/I.pk:packs*I.px)*100)/100}})}
  const wRaw=(l,f)=>l.reduce((a,x)=>a+x.cost,0)*f,weekCost=(l,f=1)=>Math.round(wRaw(l,f));
  // Budget : on remplace des repas tant que la semaine dépasse le budget, sans baisser les protéines du jour.
  // 1re passe sur ce qui est réellement consommé (évolue en douceur), 2e passe sur les paquets entiers achetés.
  // Avec un budget, un plat peut revenir 2 jours de suite (cuisiné pour 2 jours) et le petit-déj ou la collation se répéter ; strict : jamais 2 jours de suite.
  function weekFit({pool,ings,kcal,P,off,train,sw={},lock=[],away=[],budget,storeF=1,strict=false}){const by=wById(pool);
    let days=weekPlan({pool,kcal,off,train,sw});const floor=days.map(d=>Math.min(P||0,d.pr)),shop=ds=>weekShop({days:ds,pool,ings,away});
    const pack=ds=>wRaw(shop(ds),storeF),use=ds=>shop(ds).reduce((a,x)=>a+ings[x.id].px*x.need/ings[x.id].pk,0)*storeF,over=ds=>Math.round(pack(ds))>budget;
    const okRep=(ds,i,k,id)=>{if(strict||WG[k]!=='plat')return strict?!((ds[i-1]&&ds[i-1].m[k]===id)||(ds[i+1]&&ds[i+1].m[k]===id)):true;
      const at=j=>j===i?id:ds[j]&&ds[j].m[k];for(let a=i-2;a<=i;a++)if(at(a)===id&&at(a+1)===id&&at(a+2)===id)return false;return true};
    const run=score=>{let c=score(days);while(over(days)){let best=null;
      days.forEach((d,i)=>WMO.forEach(k=>{const key=i+'-'+k,cur=d.m[k];if(!cur||lock.includes(key)||away.includes(key))return;
        pool.forEach(x=>{if(x.g!==WG[k]||x.id===cur||!okRep(days,i,k,x.id))return;
          if(WG[k]==='plat'&&d.m[k==='Midi'?'Soir':'Midi']===x.id)return;
          const nd=wDay({...d.m,[k]:x.id},by,d.t);if(nd.pr<floor[i])return;
          const ds=days.slice();ds[i]=nd;const c2=score(ds);if(c2<c-1e-6&&(!best||c2<best.c))best={ds,c:c2}})}));
      if(!best)return;days=best.ds;c=best.c}};
    if(budget!=null){run(use);run(ds=>pack(ds)*1000+use(ds))}
    const list=shop(days),cost=weekCost(list,storeF);return{days,list,cost,ok:budget==null||cost<=budget}}
  // Séries d'échauffement avant la charge de travail w (bar : poids de la barre, inc : cran de charge)
  function warmSets({w,bar,inc}){if(!(w>0))return [];bar=bar||0;
    const steps=!bar?[[.5,10],[.75,5]]:w<=40?[[.6,5]]:[[.5,5],[.7,3],[.85,1]],out=bar&&w>bar?[{w:bar,r:10}]:[];
    steps.forEach(([p,r])=>{const x=Math.round(Math.round(w*p/inc)*inc*100)/100,lo=out.length?out[out.length-1].w:0;if(x>lo&&x>=bar&&x<w)out.push({w:x,r})});
    return out}
  // Séries par muscle sur une période : 1 par série validée (muscles principaux), 0,5 (secondaires)
  const MSETS=['pec','dor','epa','bic','tri','qua','isc','fes','mol','abs'];
  function muscleSets({entries,ex,from,to}){const n={};MSETS.forEach(m=>n[m]=0);
    entries.forEach(e=>{const x=ex[e.exId];if(!x||x.g==='plyo'||x.g==='vit'||e.date<from||e.date>to)return;const d=e.sets.filter(s=>s.d).length;
      x.mp.forEach(m=>{if(m in n)n[m]+=d});x.ms.forEach(m=>{if(m in n)n[m]+=d/2})});
    return MSETS.map(m=>({m,n:n[m],z:n[m]<10?'low':n[m]>20?'high':'ok'}))}
  // Découpage d'un programme de sport (Jambes + 2 séances du haut) selon les séances de salle par semaine
  function splitSessions(ss,n){const L=ss.find(s=>s.legs),U=ss.filter(s=>s!==L);if(!L||U.length!==2||n===3)return ss;
    const p=L.id.split('-')[0],half=k=>L.ex.filter((x,i)=>i%2===k),take=(l,k,no)=>l.filter(x=>!no.includes(x)).slice(0,k);
    if(n===2){const a=half(0).concat(take(U[0].ex,3,half(0))),b0=half(1);const b=b0.concat(take(U[1].ex,3,a.concat(b0)));
      return [{id:p+'-2a',name:'Full body A',sub:L.name+' · '+U[0].name,rt:U[0].rt,warm:L.warm,ex:a},{id:p+'-2b',name:'Full body B',sub:L.name+' · '+U[1].name,rt:U[1].rt,warm:L.warm,ex:b}]}
    if(n===1){const l=[L.ex[0],L.ex[1],U[0].ex[0],U[0].ex[1],U[1].ex[0],U[1].ex[1],L.ex[L.ex.length-1]];
      return [{id:p+'-1',name:'Full body',sub:'Jambes · Haut · Prévention',rt:U[0].rt,warm:L.warm,ex:l.filter((x,i)=>x&&l.indexOf(x)===i)}]}
    if(n===4)return [{id:p+'-4a',name:'Bas A',sub:L.sub,legs:true,warm:L.warm,ex:half(0)},U[0],{id:p+'-4b',name:'Bas B',sub:L.sub,legs:true,warm:L.warm,ex:half(1)},U[1]];
    return ss}
  // Mini-jeu « Le coup décisif » : points d'un tir selon la distance au centre de la zone (c : centre, h : demi-largeur)
  function gameShot(pos,{c,h}){const d=Math.abs(pos-c);return d<=h*.4+1e-9?100:d<=h+1e-9?60:0}
  const gameTotal=l=>l.reduce((a,x)=>a+x,0);
  // Score du rival au mini-jeu : selon son niveau (0 à 100), avec un écart fixe propre à la semaine
  function rivalGame(ovr,wk){let hs=0;for(const ch of String(wk))hs=(hs*31+ch.charCodeAt(0))%9973;
    return Math.max(0,Math.min(500,Math.round((150+ovr*3+(hs%9-4)*10)/10)*10))}
  // Essais de la semaine : un par jour d'entraînement, moins les parties jouées ; meilleur score retenu
  function gameWeek({days,plays,from,to}){const inW=d=>d>=from&&d<=to,nd=new Set(days.filter(inW)).size,pw=plays.filter(p=>inW(p.d));
    return{left:Math.max(0,nd-pw.length),best:pw.reduce((a,p)=>Math.max(a,p.s),0),played:pw.length}}
  const gameRound=(u,v)=>u>v?1:u<v?-1:0;
  // Cartes : boosters gagnés (objectif de la semaine « g », duel gagné « d »), sans doublon de semaine, moins ceux déjà ouverts
  function cardBoosters(weeks,opened){const out=[];for(const w of weeks){if(w.goalMet&&!out.includes('g'+w.wk))out.push('g'+w.wk);if(w.duelWon&&!out.includes('d'+w.wk))out.push('d'+w.wk)}
    const op=new Set(opened);return out.filter(id=>!op.has(id))}
  // Tirage reproductible d'une carte pour un booster : rareté 60/30/10 %, puis une carte de cette rareté
  function cardHash(str,salt){let h=2166136261^salt;for(const ch of String(str)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15;return (h>>>0)/4294967296}
  function cardDraw(bid,deck){const u=cardHash(bid,1),r=u<.6?0:u<.9?1:2,L=deck.filter(c=>c.r===r),P=L.length?L:deck;return P[Math.floor(cardHash(bid,2)*P.length)].id}
  // Ajout d'une carte (doublon = 1 fragment) et échange de 5 fragments contre une carte manquante ; ne modifie pas l'entrée
  function cardAdd(coll,id){const have={...coll.have},isNew=!have[id];have[id]=(have[id]||0)+1;return{isNew,coll:{have,frag:coll.frag+(isNew?0:1)}}}
  function cardCraft(coll,id){if(coll.frag<5||coll.have[id])return null;return{have:{...coll.have,[id]:1},frag:coll.frag-5}}
  // Progression : [obtenues, total] par rareté, cartes inconnues du jeu ignorées
  function cardProgress(coll,deck){const by=[[0,0],[0,0],[0,0]];let n=0;for(const c of deck){by[c.r][1]++;if(coll.have[c.id]){by[c.r][0]++;n++}}return{by,n,tot:deck.length,pct:deck.length?Math.round(n/deck.length*100):0}}
  // v52 : compagnon esprit. Rang (tierIdx −1..5) → forme 1..5 ; humeur du jour → expression ; compagnon du rival fixe par graine
  const spiritStage=t=>t<=0?1:t===1?2:t===2?3:t<=4?4:5;
  const spiritMood=m=>m==='proud'||m==='tired'?'happy':m==='sleep'?'tired':'norm';
  function rivalSpirit(seed){const u=k=>cardHash(seed,10+k);return{sp:Math.floor(u(0)*3),body:Math.floor(u(1)*8),acc:Math.floor(u(2)*8),eye:Math.floor(u(3)*6)}}
  const gameSpeed=i=>Math.min(1.4,Math.round(.6*Math.pow(1.18,i)*1000)/1000);
  const Prog={nextLoad,gameShot,gameTotal,gameSpeed,rivalGame,gameWeek,gameRound,cardBoosters,cardDraw,cardAdd,cardCraft,cardProgress,spiritStage,spiritMood,rivalSpirit,splitSessions,muscleSets,warmSets,deloadDue,formeTrend,prevDue,liveTally,liveUndo,bodyRead,foodFind,foodPortion,foodRecent,fnorm,weekPlan,weekShop,weekCost,weekFit};
  if(typeof module!=='undefined'&&module.exports)module.exports=Prog;else root.Prog=Prog;
})(typeof window!=='undefined'?window:this);
