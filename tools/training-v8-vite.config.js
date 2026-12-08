import {defineConfig} from 'vite';
import fs from 'node:fs';
import path from 'node:path';
export default defineConfig({plugins:[{name:'local-v8-training-artifact',configureServer(server){
 server.middlewares.use('/training-result-v8',(req,res)=>{
  if(req.method!=='POST'){res.statusCode=405;res.end();return;}
  const chunks=[];let size=0;
  req.on('data',chunk=>{size+=chunk.length;if(size>50*1024*1024)req.destroy();else chunks.push(chunk);});
  req.on('end',()=>{try{
   const bytes=Buffer.concat(chunks),data=JSON.parse(bytes);
   if(data.metadata?.modelName!=='yixu-garment-v8-candidate'||!data.report)throw Error('Invalid artifact');
   fs.writeFileSync(path.resolve('training/garment-v8-20261207/trained-artifact.json'),bytes,{flag:'wx'});
   res.end('saved');
  }catch(error){res.statusCode=400;res.end(error.message);}});
 });
}}],server:{host:'127.0.0.1',port:4196,strictPort:true,hmr:false}});
