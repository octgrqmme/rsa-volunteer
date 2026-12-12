import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../server.mjs';
test('a fresh workspace has no imported records or named signers',()=>{
  const store=createStore(':memory:');
  try {
    const state=store.state();
    for(const kind of ['tasks','budget','members','materials','decisions','bookPhotos'])
      assert.equal(state[kind].length,0,kind);
    const draft=JSON.parse(state.bookDrafts[0].payloadJson);
    assert.ok(!draft._rsa?.presidentSigner);
    for(const key of ['committee','signers','advisors','advisorSigners'])
      assert.ok(!draft[key]?.some(row=>row.name),key);
  } finally {store.db.close();}
});

import {generateBook} from '../book-export.mjs';
import {defaultProposal} from '../public/proposal.js';
import {defaultSummary} from '../public/summary.js';
import JSZip from 'jszip';

test('summary exports as Word without private attachments',async()=>{
  const bytes=await generateBook('summary',defaultSummary(),defaultProposal());
  const zip=await JSZip.loadAsync(bytes,{checkCRC32:true});
  assert.ok(zip.file('word/document.xml'));
  assert.equal(Object.keys(zip.files).filter(path=>/signature-|club-president-stamp/.test(path)).length,0);
});
