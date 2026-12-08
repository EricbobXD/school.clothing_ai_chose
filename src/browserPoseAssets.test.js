import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
test('瀏覽器姿態SDK與模型固定版本，公開資產SHA可重現',()=>{
 const root=new URL('../public/body-camera/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('assets-manifest.json',root),'utf8'));
 assert.equal(manifest.sdk.version,'0.10.35');assert.equal(manifest.sdk.license,'Apache-2.0');
 for(const item of manifest.files){const bytes=fs.readFileSync(new URL(item.file,root));assert.equal(bytes.length,item.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),item.sha256,item.file);}
 assert.equal(manifest.files.find(f=>f.file.endsWith('.task')).sha256,'59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a');
});
