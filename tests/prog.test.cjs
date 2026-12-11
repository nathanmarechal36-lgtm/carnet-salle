// Tests des charges proposées (lancer : node --test tests/)
const test=require('node:test'),assert=require('node:assert/strict');
const Prog=require('../prog.js');

// Squat 6-10 répétitions, 4 séries prévues, barre : pas de 2,5 kg
const squat={reps:'6-10',sets:4,inc:2.5};

test('toutes les séries au haut de la fourchette : on monte la charge',()=>{
  const s=Prog.nextLoad({ex:squat,last:[{w:80,r:10},{w:80,r:10},{w:80,r:10},{w:80,r:10}]});
  assert.equal(s.w,82.5);assert.equal(s.kind,'up');
});

test('séries dans la fourchette sans toucher le haut : même charge, une répétition de plus',()=>{
  const s=Prog.nextLoad({ex:squat,last:[{w:80,r:8},{w:80,r:8},{w:80,r:7},{w:80,r:7}]});
  assert.equal(s.w,80);assert.equal(s.kind,'reps');assert.equal(s.r,8);
});

test('deux séries ou plus sous le bas de la fourchette : on baisse d’environ 5 %',()=>{
  const s=Prog.nextLoad({ex:squat,last:[{w:80,r:6},{w:80,r:5},{w:80,r:4},{w:80,r:4}]});
  assert.equal(s.w,75);assert.equal(s.kind,'down');
});

test('séance notée « À fond » : on consolide au lieu de monter',()=>{
  const s=Prog.nextLoad({ex:squat,last:[{w:80,r:10},{w:80,r:10},{w:80,r:10},{w:80,r:10}],rpe:9});
  assert.equal(s.w,80);assert.equal(s.kind,'hold');
});

test('séance notée « Tranquille » : on monte dès une répétition sous le haut de la fourchette',()=>{
  const s=Prog.nextLoad({ex:squat,last:[{w:80,r:9},{w:80,r:9},{w:80,r:10},{w:80,r:9}],rpe:3});
  assert.equal(s.w,82.5);assert.equal(s.kind,'up');
});

// ---------- Retour au niveau ----------
test('reprise après 3 semaines sans faire l’exercice : on repart 10 % plus léger',()=>{
  const s=Prog.nextLoad({ex:squat,last:[{w:80,r:10},{w:80,r:10},{w:80,r:10},{w:80,r:10}],daysSince:21});
  assert.equal(s.w,72.5);assert.equal(s.kind,'reprise');
});

test('après une semaine légère : retour direct à la charge d’avant',()=>{
  const s=Prog.nextLoad({ex:squat,last:[{w:72.5,r:10},{w:72.5,r:10},{w:72.5,r:10}],wasLight:true,before:80});
  assert.equal(s.w,80);assert.equal(s.kind,'back');
});

// ---------- Semaine légère ----------
test('8 semaines d’entraînement depuis la dernière semaine légère : on en propose une',()=>{
  assert.equal(Prog.deloadDue({weeks:8,hard:0,stalled:false}).due,true);
});

test('6 semaines avec au moins 3 séances « À fond » sur les 6 dernières : semaine légère',()=>{
  assert.equal(Prog.deloadDue({weeks:6,hard:3,stalled:false}).due,true);
});

test('6 semaines sans record depuis 3 semaines (stagnation) : semaine légère',()=>{
  assert.equal(Prog.deloadDue({weeks:6,hard:0,stalled:true}).due,true);
});

test('5 semaines même très dures : pas encore de semaine légère',()=>{
  assert.equal(Prog.deloadDue({weeks:5,hard:6,stalled:true}).due,false);
});

test('7 semaines en forme (1 séance « À fond », des records) : pas de semaine légère',()=>{
  assert.equal(Prog.deloadDue({weeks:7,hard:1,stalled:false}).due,false);
});

// ---------- Bilan forme : tendance sur plusieurs jours ----------
// score = sommeil + courbatures + énergie (0 à 6) ; forme basse = 2 ou moins ; s = sommeil (0 mauvais, 2 bon)
test('3 bilans en forme basse d’affilée : conseil de récupération',()=>{
  const t=Prog.formeTrend({today:'2026-12-10',hist:[{d:'2026-12-08',score:2,s:1},{d:'2026-12-09',score:1,s:0},{d:'2026-12-10',score:2,s:1}]});
  assert.equal(t.kind,'rest');
});

test('un seul bilan correct sur les 3 derniers : pas d’alerte',()=>{
  const t=Prog.formeTrend({today:'2026-12-10',hist:[{d:'2026-12-08',score:2,s:1},{d:'2026-12-09',score:4,s:2},{d:'2026-12-10',score:2,s:1}]});
  assert.equal(t.kind,'none');
});

test('bilans bas mais l’un date de plus d’une semaine : pas d’alerte',()=>{
  const t=Prog.formeTrend({today:'2026-12-10',hist:[{d:'2026-12-01',score:1,s:0},{d:'2026-12-09',score:2,s:1},{d:'2026-12-10',score:2,s:1}]});
  assert.equal(t.kind,'none');
});

test('3 mauvaises nuits d’affilée même si la forme tient : conseil sommeil',()=>{
  const t=Prog.formeTrend({today:'2026-12-10',hist:[{d:'2026-12-08',score:4,s:0},{d:'2026-12-09',score:3,s:0},{d:'2026-12-10',score:4,s:0}]});
  assert.equal(t.kind,'sleep');
});

// ---------- Prévention des blessures : 2 blocs de 10 min par semaine (lundi à dimanche) ----------
// Semaine du lundi 7 au dimanche 13 décembre 2026
test('aucun bloc de prévention cette semaine : on en propose un',()=>{
  assert.equal(Prog.prevDue({today:'2026-12-08',done:[]}).due,true);
});

test('déjà 2 blocs cette semaine : plus rien à proposer',()=>{
  assert.equal(Prog.prevDue({today:'2026-12-11',done:['2026-12-07','2026-12-09']}).due,false);
});

test('un bloc des semaines précédentes ne compte pas pour cette semaine',()=>{
  assert.equal(Prog.prevDue({today:'2026-12-09',done:['2026-12-03','2026-12-05']}).due,true);
});

test('bloc fait hier : pas deux jours de suite',()=>{
  assert.equal(Prog.prevDue({today:'2026-12-09',done:['2026-12-08']}).due,false);
});

test('bloc déjà fait aujourd’hui : pas de deuxième',()=>{
  assert.equal(Prog.prevDue({today:'2026-12-08',done:['2026-12-08']}).due,false);
});

test('dimanche, un seul bloc fait samedi : rattrapage quand même',()=>{
  assert.equal(Prog.prevDue({today:'2026-12-13',done:['2026-12-12']}).due,true);
});

test('match demain : bloc proposé en version douce, sans Nordic',()=>{
  const p=Prog.prevDue({today:'2026-12-08',done:[],matchIn:1});
  assert.equal(p.due,true);assert.equal(p.soft,true);
});

test('match dans 3 jours : bloc complet',()=>{
  assert.equal(Prog.prevDue({today:'2026-12-08',done:[],matchIn:3}).soft,false);
});

// ---------- Mode match en direct : compteurs et annulation ----------
// ev = liste des appuis dans l’ordre : {k:'ace'} pour une stat, {k:'us',v:2} / {k:'them',v:1} pour le score
test('chaque appui sur une stat ajoute 1',()=>{
  const r=Prog.liveTally({sp:'basket',ev:[{k:'reb'},{k:'reb'},{k:'pd'}]});
  assert.equal(r.st.reb,2);assert.equal(r.st.pd,1);
});

test('volley : une attaque gagnante compte aussi comme attaque tentée',()=>{
  const r=Prog.liveTally({sp:'volley',ev:[{k:'att'},{k:'kill'},{k:'kill'}]});
  assert.equal(r.st.att,3);assert.equal(r.st.kill,2);
});

test('le score de l’équipe s’additionne et ne compte pas dans tes stats',()=>{
  const r=Prog.liveTally({sp:'rugby',ev:[{k:'us',v:5},{k:'them',v:3},{k:'us',v:2},{k:'plaq'}]});
  assert.equal(r.us,7);assert.equal(r.them,3);assert.equal(r.st.us,undefined);assert.equal(r.st.plaq,1);
});

test('Annuler retire le dernier appui (une attaque gagnante annulée retire aussi l’attaque)',()=>{
  const ev=Prog.liveUndo([{k:'ace'},{k:'kill'}]);
  const r=Prog.liveTally({sp:'volley',ev});
  assert.equal(r.st.ace,1);assert.equal(r.st.kill||0,0);assert.equal(r.st.att||0,0);
});

test('Annuler sans aucun appui ne fait rien',()=>{
  assert.deepEqual(Prog.liveUndo([]),[]);
});

// ---------- Poids + tour de taille : lecture sur les 4 dernières semaines ----------
// w = pesées {d, kg}, wa = tours de taille {d, cm} ; « stable » = moins de 1 kg ou 1 cm d’écart
const P=(d,kg)=>({d,kg}),C=(d,cm)=>({d,cm});
test('poids stable et taille qui baisse : recomposition',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',75),P('2026-12-28',75.3)],wa:[C('2026-12-01',84),C('2026-12-28',82)]});
  assert.equal(r.kind,'recompo');
});

test('poids et taille qui baissent : sèche réussie',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',80),P('2026-12-28',77.5)],wa:[C('2026-12-01',90),C('2026-12-28',87)]});
  assert.equal(r.kind,'seche');
});

test('poids qui monte et taille stable : prise de masse propre',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',70),P('2026-12-28',71.5)],wa:[C('2026-12-01',80),C('2026-12-28',80.4)]});
  assert.equal(r.kind,'masse');
});

test('poids et taille qui montent : trop de gras',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',70),P('2026-12-28',72)],wa:[C('2026-12-01',80),C('2026-12-28',82)]});
  assert.equal(r.kind,'gras');
});

test('taille qui monte à poids stable : gras aussi',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',70),P('2026-12-28',70.2)],wa:[C('2026-12-01',80),C('2026-12-28',81.5)]});
  assert.equal(r.kind,'gras');
});

test('poids qui baisse sans que la taille bouge : perte d’eau ou de muscle',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',75),P('2026-12-28',73.5)],wa:[C('2026-12-01',84),C('2026-12-28',84)]});
  assert.equal(r.kind,'eau');
});

test('tout stable : stable',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',75),P('2026-12-28',75.4)],wa:[C('2026-12-01',84),C('2026-12-28',84.5)]});
  assert.equal(r.kind,'stable');
});

test('moins de 2 tours de taille sur 4 semaines : pas encore de lecture',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-01',75),P('2026-12-28',75)],wa:[C('2026-12-20',84)]});
  assert.equal(r.kind,'wait');
});

test('mesures trop proches (moins de 2 semaines d’écart) : pas encore de lecture',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-12-20',75),P('2026-12-28',74)],wa:[C('2026-12-20',84),C('2026-12-28',82)]});
  assert.equal(r.kind,'wait');
});

test('les mesures de plus de 4 semaines sont ignorées',()=>{
  const r=Prog.bodyRead({today:'2026-12-28',w:[P('2026-10-01',90),P('2026-12-01',75),P('2026-12-28',75.3)],wa:[C('2026-10-01',95),C('2026-12-01',84),C('2026-12-28',82)]});
  assert.equal(r.kind,'recompo');
});

// Banque d'aliments : recherche, portions, récents
const BANK=[
  {id:'riz',n:'Riz blanc cuit',g:150,u:'1 assiette',kc:195,pr:4},
  {id:'rizc',n:'Riz complet cuit',g:150,u:'1 assiette',kc:185,pr:4},
  {id:'galriz',n:'Galette de riz',g:10,u:'1 galette',kc:38,pr:1},
  {id:'poulet',n:'Blanc de poulet cuit',g:120,u:'1 filet',kc:198,pr:37},
  {id:'oeuf',n:'Œuf',g:55,u:'1 œuf',kc:80,pr:7},
  {id:'pate',n:'Pâtes cuites',g:200,u:'1 assiette',kc:300,pr:11},
  {id:'skyr',n:'Skyr nature',g:150,u:'1 pot',kc:95,pr:16,k:'yaourt'}
];
const ids=l=>l.map(f=>f.id);
test('recherche : sans accents ni majuscules, œ = oe',()=>{
  assert.deepEqual(ids(Prog.foodFind('PATES',BANK)),['pate']);
  assert.deepEqual(ids(Prog.foodFind('oeuf',BANK)),['oeuf']);
});
test('recherche : le nom qui commence par le mot passe en premier',()=>{
  assert.deepEqual(ids(Prog.foodFind('riz',BANK)),['riz','rizc','galriz']);
});
test('recherche : plusieurs mots doivent tous correspondre, début de mot',()=>{
  assert.deepEqual(ids(Prog.foodFind('riz comp',BANK)),['rizc']);
  assert.deepEqual(ids(Prog.foodFind('oulet',BANK)),[]);
});
test('recherche : mots-clés cachés, vide = rien, limite du nombre',()=>{
  assert.deepEqual(ids(Prog.foodFind('yaourt',BANK)),['skyr']);
  assert.deepEqual(Prog.foodFind('  ',BANK),[]);
  assert.equal(Prog.foodFind('r',BANK,2).length,2);
});
test('portions : ½, 1, 2 portions avec arrondis',()=>{
  assert.deepEqual(Prog.foodPortion(BANK[0],{m:1}),{kc:195,pr:4,q:150});
  assert.deepEqual(Prog.foodPortion(BANK[0],{m:.5}),{kc:98,pr:2,q:75});
  assert.deepEqual(Prog.foodPortion(BANK[3],{m:2}),{kc:396,pr:74,q:240});
});
test('portions : en grammes',()=>{
  assert.deepEqual(Prog.foodPortion(BANK[3],{g:200}),{kc:330,pr:62,q:200});
  assert.deepEqual(Prog.foodPortion(BANK[4],{g:0}),null);
});
test('récents : 6 derniers aliments différents, du plus récent au plus ancien',()=>{
  const f={'2026-12-05':[{fid:'riz'},{fid:'poulet'}],'2026-12-06':[{fid:'oeuf'},{n:'Ajout manuel',kc:200},{fid:'riz'}],'2026-12-07':[{fid:'skyr'}]};
  assert.deepEqual(Prog.foodRecent(f),['skyr','riz','oeuf','poulet']);
  const big={'2026-12-07':['a','b','c','d','e','f','g','h'].map(x=>({fid:x}))};
  assert.deepEqual(Prog.foodRecent(big),['h','g','f','e','d','c']);
  assert.deepEqual(Prog.foodRecent({}),[]);
});

// Semaine de repas : plan, courses, budget, prix
const MO=['Petit-déj','Midi','Collation','Soir'];
const ING={oeuf:{pk:6,px:2},pain:{pk:500,px:2},avoine:{pk:1000,px:2},lait:{pk:1000,px:1},saumon:{pk:250,px:6},poulet:{pk:1000,px:11},lentilles:{pk:500,px:2},thon:{pk:140,px:2},riz:{pk:1000,px:2},skyr:{pk:600,px:3},huile:{pk:1000,px:9,dur:1}};
const POOL=[
  {id:'A',g:'pdj',kc:450,pr:25,ing:[['oeuf',3],['pain',60]]},
  {id:'B',g:'pdj',kc:450,pr:20,ing:[['avoine',60],['lait',250]]},
  {id:'X',g:'plat',kc:650,pr:35,ing:[['saumon',125],['riz',70],['huile',10]]},
  {id:'Y',g:'plat',kc:650,pr:45,ing:[['poulet',150],['riz',80],['huile',10]]},
  {id:'Z',g:'plat',kc:650,pr:30,ing:[['lentilles',80],['riz',60]]},
  {id:'W',g:'plat',kc:600,pr:45,ing:[['thon',140],['riz',80]]},
  {id:'V',g:'plat',kc:600,pr:40,ing:[['oeuf',4],['lentilles',60]]},
  {id:'C',g:'colla',kc:250,pr:15,ing:[['skyr',150]]},
  {id:'D',g:'colla',kc:300,pr:10,ing:[['pain',60]]}
];
const byId=Object.fromEntries(POOL.map(m=>[m.id,m]));
const sumKc=d=>MO.reduce((a,m)=>a+byId[d.m[m]].kc,0);
test('plan : jamais le même repas deux jours de suite, midi et soir différents',()=>{
  const days=Prog.weekPlan({pool:POOL,kcal:2600,off:0});
  assert.equal(days.length,7);
  days.forEach((d,i)=>{assert.notEqual(d.m.Midi,d.m.Soir);if(i)MO.forEach(m=>assert.notEqual(d.m[m],days[i-1].m[m]))});
});
test('plan : calories du jour proches de l’objectif (portions ajustées)',()=>{
  Prog.weekPlan({pool:POOL,kcal:2600,off:3}).forEach(d=>{assert.ok(Math.abs(d.kc-2600)<=2600*.03,d.kc);assert.equal(d.kc,Math.round(sumKc(d)*d.f))});
});
test('plan : +5 % les jours d’entraînement, −5 % les jours de repos',()=>{
  const days=Prog.weekPlan({pool:POOL,kcal:2600,off:0,train:[true,false,true,false,true,false,false]});
  assert.ok(Math.abs(days[0].kc-2730)<=2730*.03,days[0].kc);
  assert.ok(Math.abs(days[1].kc-2470)<=2470*.03,days[1].kc);
});
test('plan : portions bornées et repas choisi par l’utilisateur gardé',()=>{
  assert.equal(Prog.weekPlan({pool:POOL,kcal:500,off:0})[0].f,.6);
  assert.equal(Prog.weekPlan({pool:POOL,kcal:2600,off:0,sw:{'2-Midi':'Z'}})[2].m.Midi,'Z');
});
const day=(m,f=1)=>({f,m});
test('courses : additionne la semaine et arrondit aux paquets (5 % de marge)',()=>{
  const l=Prog.weekShop({days:[day({'Petit-déj':'A'}),day({'Petit-déj':'A'})],pool:POOL,ings:ING});
  const o=l.find(x=>x.id==='oeuf');assert.equal(o.need,6);assert.equal(o.packs,1);assert.equal(o.cost,2);
  const l2=Prog.weekShop({days:[day({'Petit-déj':'A'},1.05),day({'Petit-déj':'A'},1.05)],pool:POOL,ings:ING});
  assert.equal(l2.find(x=>x.id==='oeuf').packs,1);
  const l3=Prog.weekShop({days:[day({'Petit-déj':'A'},1.1),day({'Petit-déj':'A'},1.1)],pool:POOL,ings:ING});
  assert.equal(l3.find(x=>x.id==='oeuf').packs,2);
});
test('courses : ignore les repas pris dehors',()=>{
  const l=Prog.weekShop({days:[day({'Petit-déj':'A',Midi:'Y'}),day({'Petit-déj':'A',Midi:'Y'})],pool:POOL,ings:ING,away:['0-Midi','1-Midi']});
  assert.equal(l.find(x=>x.id==='poulet'),undefined);assert.ok(l.find(x=>x.id==='oeuf'));
});
test('courses : produit qui dure (huile) compté au prorata utilisé',()=>{
  const l=Prog.weekShop({days:[day({Midi:'Y'})],pool:POOL,ings:ING});
  const h=l.find(x=>x.id==='huile');assert.equal(h.packs,1);assert.equal(h.cost,.09);
});
test('prix : total selon le magasin, arrondi à l’euro',()=>{
  assert.equal(Prog.weekCost([{cost:10},{cost:5.5}],1),16);
  assert.equal(Prog.weekCost([{cost:10},{cost:5.5}],.94),15);
  assert.equal(Prog.weekCost([],1.18),0);
});
const base={pool:POOL,ings:ING,kcal:2600,P:140,off:0,storeF:1};
test('budget : rien ne change si la semaine tient déjà dans le budget',()=>{
  const r0=Prog.weekFit({...base,budget:null}),r=Prog.weekFit({...base,budget:r0.cost+20});
  assert.equal(r.ok,true);assert.deepEqual(r.days.map(d=>d.m),r0.days.map(d=>d.m));
});
test('budget : remplace les repas chers jusqu’à passer sous le budget, sans baisser les protéines',()=>{
  const r0=Prog.weekFit({...base,budget:null}),r=Prog.weekFit({...base,budget:r0.cost-8});
  assert.equal(r.ok,true);assert.ok(r.cost<=r0.cost-8,r.cost+' / '+r0.cost);
  r.days.forEach((d,i)=>assert.ok(d.pr>=Math.min(140,r0.days[i].pr),'jour '+i));
});
const plat3=days=>days.some((d,i)=>i>=2&&['Midi','Soir'].some(k=>d.m[k]===days[i-1].m[k]&&d.m[k]===days[i-2].m[k]));
test('budget : un plat peut revenir 2 jours de suite (cuisiné pour 2 jours), jamais 3, et midi ≠ soir',()=>{
  const r=Prog.weekFit({...base,budget:1});
  assert.equal(plat3(r.days),false);r.days.forEach(d=>assert.notEqual(d.m.Midi,d.m.Soir));
});
test('budget : les répétitions permettent de descendre plus bas qu’avec la variété stricte',()=>{
  const r=Prog.weekFit({...base,budget:1}),strict=Prog.weekFit({...base,budget:1,strict:true});
  assert.ok(r.cost<strict.cost,r.cost+' / '+strict.cost);
  strict.days.forEach((d,i)=>{if(i)MO.forEach(m=>assert.notEqual(d.m[m],strict.days[i-1].m[m]))});
});
test('budget : un repas choisi à la main n’est jamais remplacé',()=>{
  const r=Prog.weekFit({...base,budget:1,sw:{'0-Midi':'X'},lock:['0-Midi']});
  assert.equal(r.days[0].m.Midi,'X');
});
test('budget trop bas : semaine la moins chère possible et ok = faux',()=>{
  const r0=Prog.weekFit({...base,budget:null}),r=Prog.weekFit({...base,budget:1});
  assert.equal(r.ok,false);assert.ok(r.cost<r0.cost);
});

// ===== v45 : séries d'échauffement (zones validées : barre lourde, charge légère, haltères/machine, arrondis et cas vides)
test('échauffement barre lourde : barre × 10 puis 50, 70 et 85 %',()=>{
  assert.deepEqual(Prog.warmSets({w:100,bar:20,inc:2.5}),[{w:20,r:10},{w:50,r:5},{w:70,r:3},{w:85,r:1}]);
});
test('échauffement charge légère (40 kg ou moins) : barre × 10 puis un seul palier',()=>{
  assert.deepEqual(Prog.warmSets({w:40,bar:20,inc:2.5}),[{w:20,r:10},{w:25,r:5}]);
});
test('barre seule : pas d’échauffement',()=>{
  assert.deepEqual(Prog.warmSets({w:20,bar:20,inc:2.5}),[]);
});
test('échauffement machine (pas de barre) : 50 % × 10 puis 75 % × 5, au cran de la machine',()=>{
  assert.deepEqual(Prog.warmSets({w:60,inc:5}),[{w:30,r:10},{w:45,r:5}]);
});
test('échauffement haltères : paliers arrondis au cran des haltères',()=>{
  assert.deepEqual(Prog.warmSets({w:30,inc:2}),[{w:16,r:10},{w:22,r:5}]);
});
test('charge inconnue ou nulle : pas d’échauffement',()=>{
  assert.deepEqual(Prog.warmSets({w:null,bar:20,inc:2.5}),[]);
  assert.deepEqual(Prog.warmSets({w:0,inc:2}),[]);
});
test('palier égal à la charge de travail ou en double : retiré',()=>{
  assert.deepEqual(Prog.warmSets({w:10,inc:5}),[{w:5,r:10}]);
});
test('palier plus léger que la barre : retiré',()=>{
  assert.deepEqual(Prog.warmSets({w:24,bar:20,inc:2.5}),[{w:20,r:10}]);
});
test('arrondi au disque possible à la barre (2,5 kg)',()=>{
  assert.deepEqual(Prog.warmSets({w:62.5,bar:20,inc:2.5}).map(x=>x.w),[20,32.5,45,52.5]);
});

// ===== v46 : séries par muscle et par semaine (zones validées : comptage, semaine, verdict, muscles affichés)
const MEX={dc:{mp:['pec'],ms:['tri','epa'],g:'pecs'},cmj:{mp:['qua','fes'],ms:['mol'],g:'plyo'},sdt:{mp:['isc','fes'],ms:['lom','avb'],g:'jambes'},rotext:{mp:['coi'],ms:['epa'],g:'prev'}};
const S=(d,n)=>Array.from({length:n},(_,i)=>({d:i<d}));
const nOf=(r,m)=>r.find(x=>x.m===m).n;
test('séries par muscle : 1 par série validée pour les principaux, 0,5 pour les secondaires, pliométrie ignorée',()=>{
  const r=Prog.muscleSets({entries:[{date:'2026-12-08',exId:'dc',sets:S(3,4)},{date:'2026-12-08',exId:'cmj',sets:S(4,4)}],ex:MEX,from:'2026-12-07',to:'2026-12-13'});
  assert.equal(nOf(r,'pec'),3);assert.equal(nOf(r,'tri'),1.5);assert.equal(nOf(r,'epa'),1.5);assert.equal(nOf(r,'qua'),0);
});
test('séries par muscle : seules les séances du lundi au dimanche demandés comptent',()=>{
  const r=Prog.muscleSets({entries:[{date:'2026-12-06',exId:'dc',sets:S(4,4)},{date:'2026-12-07',exId:'dc',sets:S(2,2)},{date:'2026-12-13',exId:'dc',sets:S(1,1)},{date:'2026-12-14',exId:'dc',sets:S(5,5)}],ex:MEX,from:'2026-12-07',to:'2026-12-13'});
  assert.equal(nOf(r,'pec'),3);
});
test('verdict : moins de 10 à renforcer, 10 à 20 bonne zone, plus de 20 beaucoup',()=>{
  const z=n=>Prog.muscleSets({entries:[{date:'2026-12-08',exId:'dc',sets:S(n,n)}],ex:MEX,from:'2026-12-07',to:'2026-12-13'}).find(x=>x.m==='pec').z;
  assert.equal(z(9),'low');assert.equal(z(10),'ok');assert.equal(z(20),'ok');assert.equal(z(21),'high');
});
test('muscles affichés : les 10 grands toujours listés (même à 0), les petits jamais',()=>{
  const r=Prog.muscleSets({entries:[{date:'2026-12-08',exId:'rotext',sets:S(3,3)},{date:'2026-12-08',exId:'sdt',sets:S(2,2)}],ex:MEX,from:'2026-12-07',to:'2026-12-13'});
  assert.deepEqual(r.map(x=>x.m),['pec','dor','epa','bic','tri','qua','isc','fes','mol','abs']);
  assert.equal(nOf(r,'epa'),1.5);assert.equal(nOf(r,'isc'),2);assert.equal(nOf(r,'bic'),0);
});

// ===== v47 : découpage du programme selon les séances par semaine (zones validées : 3 inchangé, 2 A/B, 1 et 4, identifiants stables)
const SES=[{id:'vb-a',name:'Jambes',sub:'S',legs:true,warm:'W',ex:['squat','sdt','hipthrust','fentes','nordic','calfsl','spanish']},
 {id:'vb-b',name:'Haut · Tirage',sub:'T',rt:'v',warm:'WT',ex:['trac','rowc','face','rotext','curlm','pallof']},
 {id:'vb-c',name:'Haut · Poussée',sub:'P',rt:'a',warm:'WP',ex:['dih','dm','mbthrow','dipst','ytw','copen']}];
test('découpage : 3 séances par semaine, programme d’origine inchangé',()=>{
  assert.deepEqual(Prog.splitSessions(SES,3),SES);
});
test('découpage 2 séances : A = moitié jambes + 1re séance du haut, B = autre moitié + 2e, sans doublon, routine gardée',()=>{
  const [A,B]=Prog.splitSessions(SES,2);
  assert.deepEqual(A.ex,['squat','hipthrust','nordic','spanish','trac','rowc','face']);
  assert.deepEqual(B.ex,['sdt','fentes','calfsl','dih','dm','mbthrow']);
  assert.equal(A.rt,'v');assert.equal(B.rt,'a');assert.ok(!A.legs&&!B.legs);
  assert.equal(A.ex.filter(x=>B.ex.includes(x)).length,0);
});
test('découpage 2 séances : un exercice présent dans les deux séances du haut n’est pas mis deux fois',()=>{
  const ss=[SES[0],SES[1],{...SES[2],ex:['trac','dm','dipst','ytw']}];
  const [A,B]=Prog.splitSessions(ss,2);
  assert.deepEqual(B.ex,['sdt','fentes','calfsl','dm','dipst','ytw']);
});
test('découpage 1 séance : full body de 7 exercices (2 jambes, 2 + 2 du haut, la prévention des jambes à la fin)',()=>{
  const r=Prog.splitSessions(SES,1);assert.equal(r.length,1);
  assert.deepEqual(r[0].ex,['squat','sdt','trac','rowc','dih','dm','spanish']);assert.equal(r[0].rt,'v');
});
test('découpage 4 séances : Bas A, 1re séance du haut, Bas B, 2e séance du haut',()=>{
  const r=Prog.splitSessions(SES,4);
  assert.deepEqual(r.map(s=>s.name),['Bas A','Haut · Tirage','Bas B','Haut · Poussée']);
  assert.deepEqual(r[0].ex,['squat','hipthrust','nordic','spanish']);assert.deepEqual(r[2].ex,['sdt','fentes','calfsl']);
  assert.ok(r[0].legs&&r[2].legs);assert.deepEqual(r[1],SES[1]);
});
test('identifiants stables : mêmes ids d’un appel à l’autre, distincts selon le découpage, ceux du haut gardés en 4 séances',()=>{
  const ids=n=>Prog.splitSessions(SES,n).map(s=>s.id);
  assert.deepEqual(ids(2),['vb-2a','vb-2b']);assert.deepEqual(ids(2),ids(2));
  assert.deepEqual(ids(1),['vb-1']);assert.deepEqual(ids(4),['vb-4a','vb-b','vb-4b','vb-c']);
});
test('découpage : nombre hors 1 à 4, programme sans séance jambes : rien ne change',()=>{
  assert.deepEqual(Prog.splitSessions(SES,0),SES);assert.deepEqual(Prog.splitSessions(SES,5),SES);
  const ppl=SES.map(s=>({...s,legs:false}));assert.deepEqual(Prog.splitSessions(ppl,2),ppl);
});

// ===== v50 : mini-jeu « Le coup décisif » (zones validées : points par tir, accélération, score du rival, essais et manche)
test('points par tir : parfait 100 près du centre, bon 60 dans la zone, raté 0 dehors ; total sur 5 tirs',()=>{
  const z={c:.5,h:.1};
  assert.equal(Prog.gameShot(.52,z),100);assert.equal(Prog.gameShot(.46,z),100);
  assert.equal(Prog.gameShot(.58,z),60);assert.equal(Prog.gameShot(.4,z),60);
  assert.equal(Prog.gameShot(.65,z),0);assert.equal(Prog.gameShot(.2,z),0);
  assert.equal(Prog.gameTotal([100,60,0,100,100]),360);
});
test('accélération : la vitesse (allers-retours par seconde) monte à chaque tir, plafonnée à 1,4',()=>{
  assert.equal(Prog.gameSpeed(0),.6);
  const v=[0,1,2,3,4].map(Prog.gameSpeed);for(let i=1;i<5;i++)assert.ok(v[i]>v[i-1]);
  assert.ok(v[4]<=1.4);assert.equal(Prog.gameSpeed(20),1.4);
});
test('score du rival : fixe pour une semaine, plus haut si son niveau est plus haut, entre 0 et 500 par pas de 10',()=>{
  const wk='2026-12-07',a=Prog.rivalGame(50,wk);
  assert.equal(Prog.rivalGame(50,wk),a);assert.ok(a>=260&&a<=340);assert.equal(a%10,0);
  assert.ok(Prog.rivalGame(80,wk)>Prog.rivalGame(30,wk));
  assert.ok(Prog.rivalGame(200,wk)<=500);assert.ok(Prog.rivalGame(0,wk)>=0);
});
test('essais : un par jour d’entraînement de la semaine, moins les parties jouées ; meilleur score retenu',()=>{
  const g=Prog.gameWeek({days:['2026-12-07','2026-12-09','2026-12-09'],plays:[{d:'2026-12-07',s:200},{d:'2026-12-08',s:340},{d:'2026-11-30',s:480}],from:'2026-12-07',to:'2026-12-13'});
  assert.equal(g.left,0);assert.equal(g.best,340);
  const g2=Prog.gameWeek({days:['2026-12-07','2026-12-10'],plays:[{d:'2026-12-10',s:120}],from:'2026-12-07',to:'2026-12-13'});
  assert.equal(g2.left,1);assert.equal(g2.best,120);
});
test('manche mini-jeu : gagnée, perdue ou nulle ; sans partie jouée, ton score vaut 0',()=>{
  assert.equal(Prog.gameRound(300,250),1);assert.equal(Prog.gameRound(200,250),-1);assert.equal(Prog.gameRound(250,250),0);
  assert.equal(Prog.gameWeek({days:[],plays:[],from:'2026-12-07',to:'2026-12-13'}).best,0);
});

// ===== v51 : cartes à collectionner (zones validées : boosters, tirage et rareté, doublons, progression)
test('boosters : 1 par objectif de semaine atteint, 1 par duel gagné ; une semaine ne compte qu’une fois ; déjà ouverts retirés',()=>{
  const weeks=[{wk:'2026-11-30',goalMet:true,duelWon:true},{wk:'2026-11-30',goalMet:true,duelWon:false},{wk:'2026-12-07',goalMet:true,duelWon:false},{wk:'2026-11-23',goalMet:false,duelWon:false}];
  assert.deepEqual(Prog.cardBoosters(weeks,[]),['g2026-11-30','d2026-11-30','g2026-12-07']);
  assert.deepEqual(Prog.cardBoosters(weeks,['g2026-11-30']),['d2026-11-30','g2026-12-07']);
  assert.deepEqual(Prog.cardBoosters([],[]),[]);
});
test('tirage : même booster = même carte ; environ 60 % communes, 30 % rares, 10 % légendaires',()=>{
  const deck=[];for(let i=0;i<18;i++)deck.push({id:'c'+i,r:0});for(let i=0;i<9;i++)deck.push({id:'r'+i,r:1});for(let i=0;i<3;i++)deck.push({id:'l'+i,r:2});
  assert.equal(Prog.cardDraw('g2026-12-07',deck),Prog.cardDraw('g2026-12-07',deck));
  const n=[0,0,0];const d0=new Date('2020-01-06');
  for(let i=0;i<1000;i++){const dt=new Date(d0.getTime()+i*7*864e5).toISOString().slice(0,10);for(const p of ['g','d']){const id=Prog.cardDraw(p+dt,deck);n[deck.find(c=>c.id===id).r]++}}
  assert.ok(n[0]>1050&&n[0]<1350,'communes '+n[0]);assert.ok(n[1]>480&&n[1]<720,'rares '+n[1]);assert.ok(n[2]>120&&n[2]<280,'légendaires '+n[2]);
});
test('doublons : une carte déjà obtenue donne 1 fragment ; 5 fragments échangés contre une carte manquante au choix',()=>{
  let c={have:{},frag:0};
  let r=Prog.cardAdd(c,'c1');assert.equal(r.isNew,true);assert.deepEqual(r.coll,{have:{c1:1},frag:0});
  r=Prog.cardAdd(r.coll,'c1');assert.equal(r.isNew,false);assert.deepEqual(r.coll,{have:{c1:2},frag:1});
  assert.equal(Prog.cardCraft({have:{c1:1},frag:4},'l0'),null);
  assert.equal(Prog.cardCraft({have:{c1:1},frag:9},'c1'),null);
  assert.deepEqual(Prog.cardCraft({have:{c1:1},frag:7},'l0'),{have:{c1:1,l0:1},frag:2});
  assert.deepEqual(c,{have:{},frag:0});
});
test('progression : cartes obtenues par rareté et pourcentage arrondi',()=>{
  const deck=[{id:'a',r:0},{id:'b',r:0},{id:'c',r:1},{id:'d',r:2}];
  assert.deepEqual(Prog.cardProgress({have:{a:2,c:1,zz:1},frag:0},deck),{by:[[1,2],[1,1],[0,1]],n:2,tot:4,pct:50});
  assert.deepEqual(Prog.cardProgress({have:{},frag:0},deck).pct,0);
});

// v52 : compagnon esprit
test('compagnon : une forme par rang, Légende réservée au rang Maître',()=>{
  assert.deepEqual([-1,0,1,2,3,4,5].map(Prog.spiritStage),[1,1,2,3,4,4,5]);
});
test('compagnon : humeur reprise de l’humeur du jour',()=>{
  assert.equal(Prog.spiritMood('proud'),'happy');
  assert.equal(Prog.spiritMood('tired'),'happy');   // séance faite aujourd’hui
  assert.equal(Prog.spiritMood('sleep'),'tired');   // 5 jours ou plus sans entraînement
  assert.equal(Prog.spiritMood(null),'norm');
});
test('compagnon du rival : tiré au sort mais fixe pour un même rival',()=>{
  const a=Prog.rivalSpirit('2026-03-02|Kenji'),b=Prog.rivalSpirit('2026-03-02|Kenji');
  assert.deepEqual(a,b);
  assert.ok(a.sp>=0&&a.sp<3&&a.body>=0&&a.body<8&&a.acc>=0&&a.acc<8&&a.eye>=0&&a.eye<6);
  const sps=new Set(['a','b','c','d','e','f','g','h','i','j'].map(s=>Prog.rivalSpirit(s).sp));
  assert.ok(sps.size>1);
});
