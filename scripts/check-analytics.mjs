// No network calls. Exercise the same queue Vercel consumes on script load.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const source = read('Js/web-analytics.js');
const origin = 'https://amrelharony.com';

function run(url=origin+'/', navigator={}, referrer='') {
  const window = {};
  const tags = [];
  const document = {
    referrer,
    querySelector: () => tags[0],
    createElement: () => ({}),
    head: {appendChild: script => tags.push(script)}
  };
  const context = { window, navigator, document, URL, location:new URL(url) };
  runInNewContext(source,context);
  runInNewContext(source,context);
  return { tags, queue:window.vaq };
}

test('Analytics is production-only and respects privacy signals',()=>{
  for (const [url,nav,from] of [
    ['https://preview.example/'],[origin+'/private'],[origin.replace('https:','http:')+'/'],
    [origin+'/',{globalPrivacyControl:true}],[origin+'/',{doNotTrack:'1'}],
    [origin+'/',{},'https://example.com/secret?id=private']
  ]) assert.equal(run(url,nav,from).tags.length,0);
});

test('Only sanitized pageviews can pass through the single analytics loader',()=>{
  const {tags,queue} = run(origin+'/?link=private#invitation');
  assert.equal(tags.length,1);
  assert.equal(tags[0].src,'/_vercel/insights/script.js');
  assert.equal(tags[0].referrerPolicy,'no-referrer');
  assert.equal(queue.length,1);
  const [method,filter] = queue[0];
  assert.equal(method,'beforeSend');
  const view = path => filter({type:'pageview',url:origin+path,payload:'sensitive'});
  assert.equal(JSON.stringify(view('/?data=private#draft')),JSON.stringify({type:'pageview',url:origin+'/'}));
  assert.equal(view('/unlisted'),null);
  assert.equal(filter({type:'event',url:origin+'/'}),null);
  assert.equal(filter({type:'pageview',url:'https://example.com/'}),null);
  assert.equal(view('/books?person=private').url,origin+'/books');
  for (const name of ['_index','books','speaking','mentoring']) {
    const html=read(name+'.html');
    assert.equal((html.match(/src="\/Js\/web-analytics\.js"/g)||[]).length,name==='_index'?1:0);
  }
});
