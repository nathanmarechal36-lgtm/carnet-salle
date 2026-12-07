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
