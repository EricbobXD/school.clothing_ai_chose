import {defineConfig} from '@playwright/test';
const live=process.env.LIVE_SITE;
export default defineConfig({testDir:'./e2e',testMatch:'mobile-studio.spec.js',outputDir:live?'.tmp/mobile-studio-live':'.tmp/mobile-studio-local',workers:1,reporter:[['list'],['json',{outputFile:live?'.tmp/mobile-studio-live.json':'.tmp/mobile-studio-local.json'}]],timeout:45000,use:{baseURL:live||'http://127.0.0.1:4197',viewport:{width:390,height:900},headless:true,trace:'retain-on-failure'},webServer:live?undefined:{command:'npm run dev -- --port 4197',url:'http://127.0.0.1:4197',reuseExistingServer:false}});
