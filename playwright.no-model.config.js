import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e',testMatch:['body-style.spec.js','workspace-layout.spec.js'],workers:1,reporter:'list',timeout:45000,use:{baseURL:'http://127.0.0.1:4192',headless:true,viewport:{width:1280,height:900}},webServer:{command:'npm run dev -- --port 4192',url:'http://127.0.0.1:4192',reuseExistingServer:false}});
