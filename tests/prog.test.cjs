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
