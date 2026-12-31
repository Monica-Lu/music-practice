import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAppearance,selectedAccent,themeMotifs} from '../src/themeModel.ts';
import {report,type PracticeData} from '../src/practiceModel.ts';
import {emptySync,mergeSync,validateSync} from '../shared/sync-core.mjs';
import {decodeRow,rowKey,rowsFor} from '../src/cloudModel.ts';
import {selectProfile,scoped,scopedDb} from '../src/profile.ts';
test('account storage namespaces keep guest and two accounts distinct',()=>{
 selectProfile('');assert.equal(scoped('journal'),'journal');
 selectProfile('accountA');const a=scoped('journal'),aDb=scopedDb('scores');selectProfile('accountB');assert.notEqual(scoped('journal'),a);assert.notEqual(scopedDb('scores'),aDb);selectProfile('');
});
test('custom emoji and photo colors are separate, invalid image URI is dropped',()=>{
 const a=normalizeAppearance({theme:'emoji-custom',emojiAccent:'#112233',photoAccent:'#334455',customEmojis:['🎹','😄','🌊','🧸'],customPhoto:'https://example.com/picture'});
 assert.equal(selectedAccent(a),'#112233');assert.deepEqual(themeMotifs(a),['🎹','😄','🌊','🧸']);assert.equal(a.customPhoto,undefined);
 assert.equal(selectedAccent({...a,theme:'photo-custom'}),'#334455');
});
test('journal time is derived from the current note exactly once and edits/deletions change totals',()=>{
 const base:PracticeData={days:[{day:'2026-12-30',category:'rhythm',ms:60000}],attempts:[],notes:[{id:'n',kind:'practice',date:'2026-12-30',piece:'Bach',text:'slow practice',updatedAt:1,minutes:30}]};
 assert.equal(report(base,'2026-12').total,31*60000);
 const changed={...base,notes:[{...base.notes[0],minutes:40}]};assert.equal(report(changed,'2026').total,41*60000);assert.equal(report({...base,notes:[]},'2026').total,60000);
});
test('separate device day counters combine; repeated downloads and stale counters do not duplicate',()=>{
 const a={...emptySync(),days:[{day:'2026-12-30',category:'rhythm' as const,source:'mac',ms:60000}]},b={...emptySync(),days:[{day:'2026-12-30',category:'rhythm' as const,source:'phone',ms:120000}]};
 for(const row of rowsFor(a)){assert.ok(decodeRow({kind:row.kind,payload:JSON.stringify(row.row)}));}
 const merged=mergeSync(a,b);assert.equal(report(mergeSync(merged,a),'2026').total,180000);
 assert.equal(rowKey('days',a.days[0]),rowKey('days',{...a.days[0],ms:200000}));
});
test('immutable note revision keys differ and merge respects deletion; routines and prefs converge',()=>{
 const note={id:'n',date:'2026-12-30',kind:'practice',piece:'',text:'one',updatedAt:1,minutes:10};
 const other={...note,text:'two',updatedAt:2,minutes:15};
 assert.notEqual(rowKey('notes',note),rowKey('notes',other));
 const a={...emptySync(),notes:[note],routines:[{id:'r',name:'Standard',updatedAt:1,steps:[{id:'s',title:'Scales',minutes:10,instructions:'Slow'}]}],preferences:[{id:'appearance',updatedAt:1,value:'{}'}]};
 const b={...emptySync(),notes:[other],deletedRoutines:[{id:'r',at:2}],deletedNotes:[{id:'n',at:3}]};
 assert.ok(validateSync(a));assert.ok(validateSync(b));const m=mergeSync(a,b);assert.equal(m.notes.length,0);assert.equal(m.routines?.length,0);assert.equal(m.preferences?.length,1);
 assert.equal(decodeRow({kind:'notes',payload:'{"id":"invalid"}'}),null);
});
