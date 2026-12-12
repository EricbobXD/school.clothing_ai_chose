import {defineConfig} from '@playwright/test';
const live=process.env.LIVE_SITE;
export default defineConfig({testDir:'./e2e',testMatch:'studio-five-flows.spec.js',outputDir:live?'.tmp/five-flows-live':'.tmp/five-flows-local',workers:1,reporter:[['list'],['json',{outputFile:live?'.tmp/five-flows-live.json':'.tmp/five-flows-local.json'}]],timeout:45000,use:{baseURL:live||'http://127.0.0.1:4196',viewport:{width:1440,height:900},headless:true,trace:'retain-on-failure'},webServer:live?undefined:{command:'npm run dev -- --port 4196',url:'http://127.0.0.1:4196',reuseExistingServer:false}});
