import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:['blind-replacement-review.spec.js','suitability-review.spec.js','group-review-63.spec.js','group-batch-review.spec.js','issue11-review.spec.js','t05-handoff.spec.js'],workers:1,reporter:'line',outputDir:'../.tmp/blind-review-check',use:{headless:true,viewport:{width:1100,height:900}}});
