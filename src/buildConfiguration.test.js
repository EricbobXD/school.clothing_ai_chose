import test from 'node:test';import assert from 'node:assert/strict';import config from '../vite.config.js';
test('GitHub Actions 中開發測試保留根路徑，只有正式建置使用 Pages base',()=>{
 const previous=process.env.GITHUB_ACTIONS;try{process.env.GITHUB_ACTIONS='true';assert.equal(config({command:'serve'}).base,'./');assert.equal(config({command:'build'}).base,'/school.clothing_ai_chose/');delete process.env.GITHUB_ACTIONS;assert.equal(config({command:'build'}).base,'./');}finally{if(previous===undefined)delete process.env.GITHUB_ACTIONS;else process.env.GITHUB_ACTIONS=previous;}
});
