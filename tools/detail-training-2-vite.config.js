import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
export default defineConfig({plugins:[react(),{name:'local-detail-pilot-result',configureServer(server){server.middlewares.use('/detail-pilot-result-2',(req,res)=>{
 if(req.method!=='POST'){res.statusCode=405;res.end();return;}
 const chunks=[];let size=0;req.on('data',chunk=>{size+=chunk.length;if(size>30*1024*1024)req.destroy();else chunks.push(chunk);});
 req.on('end',()=>{try{const bytes=Buffer.concat(chunks),data=JSON.parse(bytes);if(!data.artifacts?.subtype||!data.artifacts?.sleeveLength||!data.report)throw Error('Invalid pilot artifact');fs.writeFileSync('training/detail-pilot-run-2/trained-artifacts.json',bytes,{flag:'wx'});res.end('saved');}catch(e){res.statusCode=400;res.end(e.message);}});
 });}}],server:{host:'127.0.0.1',port:4181,strictPort:true,hmr:false}});
