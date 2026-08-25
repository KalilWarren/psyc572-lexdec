const fs = require('fs');
const html = fs.readFileSync('index.html','utf8');

// Pull the stimulus block out between its markers, plus the shuffle helpers.
// The stimulus block sits between two markers, inside comment delimiters,
// so re-wrap it as a valid comment at each end before evaluating.
const stim = '/*' + html.split('=====  STIMULI START  =')[1]
                        .split('/* =====  STIMULI END  =')[0];
const helpers = `
function shuffle(a0){const a=a0.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t;}return a;}
function shuffleWithLag(arr,minLag,attempts){for(let k=0;k<attempts;k++){const c=shuffle(arr);let ok=true;const seen={};
for(let i=0;i<c.length&&ok;i++){const s=[c[i].top,c[i].bottom];for(let x=0;x<2;x++){const w=s[x];
if(seen[w]!==undefined&&(i-seen[w])<minLag){ok=false;break;}seen[w]=i;}}if(ok)return c;}return null;}
function orderTrials(t){return shuffleWithLag(t,4,300)||shuffleWithLag(t,2,300)||shuffle(t);}
`;
const mod = new Function(stim + helpers + '; return {buildTestTrials,buildPracticeTrials,orderTrials,FIRST_WORDS,TARGETS,DERANGEMENT,WORD_NONWORD,NONWORD_NONWORD,PRACTICE};')();

let fail = 0;
const ok  = (c,msg)=>{ console.log((c?'  PASS  ':'  FAIL  ')+msg); if(!c) fail++; };

const T = mod.buildTestTrials();
const P = mod.buildPracticeTrials();

console.log('\n=== TRIAL COUNTS ===');
ok(T.length===32, 'test trials = 32 (got '+T.length+')');
ok(P.length===8,  'practice trials = 8 (got '+P.length+')');
const cnt = {};
T.forEach(t=>cnt[t.condition]=(cnt[t.condition]||0)+1);
['associated','unassociated','word_nonword','nonword_nonword'].forEach(c=>
  ok(cnt[c]===8, c+' = 8 (got '+(cnt[c]||0)+')'));

console.log('\n=== CORRECT-RESPONSE MAPPING ===');
ok(T.filter(t=>t.correct==='YES').length===16, '16 YES trials');
ok(T.filter(t=>t.correct==='NO').length===16,  '16 NO trials');
ok(T.filter(t=>(t.condition==='associated'||t.condition==='unassociated')).every(t=>t.correct==='YES'),
   'all word-word pairs -> YES');
ok(T.filter(t=>(t.condition==='word_nonword'||t.condition==='nonword_nonword')).every(t=>t.correct==='NO'),
   'all pairs containing a nonword -> NO');

console.log('\n=== THE CRITICAL CONTROL: target overlap ===');
const A = T.filter(t=>t.condition==='associated');
const U = T.filter(t=>t.condition==='unassociated');
const aT = A.map(t=>t.bottom).sort(), uT = U.map(t=>t.bottom).sort();
const aF = A.map(t=>t.top).sort(),    uF = U.map(t=>t.top).sort();
ok(JSON.stringify(aT)===JSON.stringify(uT),
   'identical SECOND-word (target) sets in both conditions');
ok(JSON.stringify(aF)===JSON.stringify(uF),
   'identical FIRST-word sets in both conditions');
ok(new Set(aT).size===8, '8 distinct targets, each used once per condition');
ok(new Set(aF).size===8, '8 distinct first words, each used once per condition');
const der = mod.DERANGEMENT;
ok(der.every((v,i)=>v!==i), 'derangement: no word re-paired with its own associate');
ok(new Set(der).size===8,   'derangement is a permutation (each target used once)');
const aPairs = new Set(A.map(t=>t.top+'/'+t.bottom));
ok(U.every(t=>!aPairs.has(t.top+'/'+t.bottom)), 'no unassociated pair duplicates an associated pair');
console.log('\n  associated      ->  unassociated');
A.forEach((t,i)=>console.log('  '+(t.top+'/'+t.bottom).padEnd(16)+'->  '+U[i].top+'/'+U[i].bottom));

console.log('\n=== NONWORD / POSITION BALANCE ===');
const wnwTopIsWord = mod.WORD_NONWORD.filter(r=>r[2]==='top').length;
ok(wnwTopIsWord===4, 'word/nonword: word on top in 4, on bottom in 4 (got '+wnwTopIsWord+' top)');
console.log('\n=== LENGTH MATCHING (word/nonword pairs) ===');
mod.WORD_NONWORD.forEach(r=>ok(r[0].length===r[1].length,
  r[0]+'('+r[0].length+') / '+r[1]+'('+r[1].length+')'));

console.log('\n=== NONWORD CONSTRUCTION (Meyer & Schvaneveldt rule) ===');
/* The paper built nonwords from common words by "replacing at least one
   letter with another letter. Vowels were used to replace vowels, and
   consonants were used to replace consonants." Each nonword in index.html
   carries its source word in a trailing comment; parse those out of the
   shipped file and check the rule actually holds. */
const src = {};
[...html.matchAll(/\/\*\s*([A-Z]{3,7})\s*<-\s*([A-Z]{3,7})/g)]
  .forEach(m => { src[m[1]] = m[2]; });
/* NONWORD_NONWORD rows carry two source words, comma separated, positionally. */
[...html.matchAll(/\["([A-Z]{3,7})",\s*"([A-Z]{3,7})"(?:,\s*"\w+")?\],?\s*\/\*\s*([A-Z]{3,7})\s*,\s*([A-Z]{3,7})\s*\*\//g)]
  .forEach(m => { src[m[1]] = m[3]; src[m[2]] = m[4]; });

const VOWELS = 'AEIOU';
const cls = ch => VOWELS.includes(ch) ? 'V' : 'C';
const allNonwords = [].concat(
  ...mod.NONWORD_NONWORD,
  mod.WORD_NONWORD.map(r => r[2] === 'top' ? r[1] : r[0]),
  ...mod.PRACTICE.filter(r => r[2] === 'nonword_nonword').map(r => [r[0], r[1]]),
  mod.PRACTICE.filter(r => r[2] === 'word_nonword').map(r => src[r[0]] ? r[0] : r[1])
);
ok(allNonwords.every(n => src[n]),
   'every one of the ' + allNonwords.length + ' nonwords declares a source word');
allNonwords.forEach(n => {
  const w = src[n];
  if (!w) return;
  let diffs = 0, classViolation = null;
  if (w.length !== n.length) { ok(false, n + ' <- ' + w + ' : length differs'); return; }
  for (let i = 0; i < w.length; i++) {
    if (w[i] !== n[i]) {
      diffs++;
      if (cls(w[i]) !== cls(n[i])) classViolation = w[i] + '->' + n[i];
    }
  }
  ok(diffs >= 1 && !classViolation,
     (n + ' <- ' + w).padEnd(20) + ' ' + diffs + ' letter changed, class preserved' +
     (classViolation ? '  VIOLATION: ' + classViolation : ''));
});
ok(new Set(Object.values(src)).size === Object.keys(src).length,
   'no two nonwords were derived from the same source word');
ok(Object.values(src).every(w => allNonwords.indexOf(w) === -1),
   'no source word is itself used as a nonword anywhere');

console.log('\n=== NW/NW LENGTH MATCHING ===');
mod.NONWORD_NONWORD.forEach(r => ok(r[0].length === r[1].length,
  r[0] + '(' + r[0].length + ') / ' + r[1] + '(' + r[1].length + ')'));

console.log('\n=== STRING UNIQUENESS ===');
const allStr = [].concat(...T.map(t=>[t.top,t.bottom]));
const freq = {}; allStr.forEach(s=>freq[s]=(freq[s]||0)+1);
const twice = Object.keys(freq).filter(k=>freq[k]===2).sort();
const more  = Object.keys(freq).filter(k=>freq[k]>2);
ok(more.length===0, 'no string appears more than twice in the test list');
ok(twice.length===16, 'exactly 16 strings appear twice = the 8 first words + 8 targets (got '+twice.length+')');
const expected = mod.FIRST_WORDS.concat(mod.TARGETS).sort();
ok(JSON.stringify(twice)===JSON.stringify(expected),
   'the repeated strings are exactly the associated/unassociated items, nothing else');
const nonwords = [].concat(...mod.NONWORD_NONWORD).concat(
  mod.WORD_NONWORD.map(r=>r[2]==='top'?r[1]:r[0]));
ok(new Set(nonwords).size===nonwords.length, 'all '+nonwords.length+' test nonwords are distinct');
const realWords = mod.FIRST_WORDS.concat(mod.TARGETS).concat(
  mod.WORD_NONWORD.map(r=>r[2]==='top'?r[0]:r[1]));
ok(realWords.filter(w=>nonwords.indexOf(w)>=0).length===0, 'no string is used as both a word and a nonword');
ok(allStr.every(s=>/^[A-Z]+$/.test(s)), 'all strings are uppercase A-Z only');

console.log('\n=== PRACTICE SET ===');
const pc={}; P.forEach(t=>pc[t.condition]=(pc[t.condition]||0)+1);
['associated','unassociated','word_nonword','nonword_nonword'].forEach(c=>
  ok(pc[c]===2, 'practice '+c+' = 2 (got '+(pc[c]||0)+')'));
const pStr = new Set([].concat(...P.map(t=>[t.top,t.bottom])));
const tStr = new Set(allStr);
ok([...pStr].every(s=>!tStr.has(s)), 'no practice string reappears in the test list');
const pA=P.filter(t=>t.condition==='associated').map(t=>t.bottom).sort();
const pU=P.filter(t=>t.condition==='unassociated').map(t=>t.bottom).sort();
ok(JSON.stringify(pA)===JSON.stringify(pU), 'practice set demonstrates the same re-pairing control');

console.log('\n=== RANDOMISATION (1000 simulated participants) ===');
let lagFails=0, badLen=0, badCounts=0, firstCond={};
for(let i=0;i<1000;i++){
  const o = mod.orderTrials(mod.buildTestTrials());
  if(o.length!==32) badLen++;
  const c={}; o.forEach(t=>c[t.condition]=(c[t.condition]||0)+1);
  if(Object.values(c).some(v=>v!==8)) badCounts++;
  for(let j=1;j<o.length;j++){
    if(o[j].top===o[j-1].top||o[j].top===o[j-1].bottom||
       o[j].bottom===o[j-1].top||o[j].bottom===o[j-1].bottom) lagFails++;
  }
  firstCond[o[0].condition]=(firstCond[o[0].condition]||0)+1;
}
ok(badLen===0,'every shuffle returns 32 trials');
ok(badCounts===0,'every shuffle preserves 8 per condition');
ok(lagFails===0,'no shuffle ever placed a repeated string on adjacent trials');
console.log('  first-trial condition spread over 1000 sims:', JSON.stringify(firstCond));
const spread=Object.values(firstCond);
ok(Object.keys(firstCond).length===4 && Math.min(...spread)>180,
   'all four conditions occur first at roughly chance rate (no ordering bias)');

console.log('\n'+(fail?('*** '+fail+' CHECK(S) FAILED ***'):'*** ALL CHECKS PASSED ***'));
process.exit(fail?1:0);
