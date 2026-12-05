import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
export default defineConfig({plugins:[react(),{
 name:'save-local-v6-training-artifact',
 configureServer(server){server.middlewares.use('/training-result-v6',(req,res)=>{
  if(req.method!=='POST'){res.statusCode=405;res.end();return;}
  const chunks=[];let size=0;
  req.on('data',chunk=>{size+=chunk.length;if(size>50*1024*1024)req.destroy();else chunks.push(chunk);});
  req.on('end',()=>{try{
   const bytes=Buffer.concat(chunks),data=JSON.parse(bytes);
   if(data.metadata?.modelName!=='yixu-garment-v6'||!data.report)throw Error('Invalid artifact');
   fs.writeFileSync(path.resolve('training/garment-v6-20261202/trained-artifact.json'),bytes,{flag:'wx'});
   res.end('saved');
  }catch(e){res.statusCode=400;res.end(e.message);}});
 });}
}],server:{host:'127.0.0.1',port:4181,strictPort:true,hmr:false}});
