import fs from 'node:fs';import postcss from 'postcss';
// Conservative cleanup: only exact duplicate declarations and explicitly retired homepage selectors.
const retired=['hero','intro','editorial','issue','fashion-art','art-circle','garment','shirt','pants','art-tag','swatches','editorial-foot','section-title','hero-note','dot','link-button'];
const retiredPattern=new RegExp('\\.(?:'+retired.join('|')+')(?![\\w-])');
const files=fs.readdirSync('src').filter(x=>x.endsWith('.css')&&x!=='application.css');const summary=[];
for(const name of files){const file='src/'+name,root=postcss.parse(fs.readFileSync(file,'utf8'));let removedRules=0,removedDeclarations=0;
 root.walkRules(rule=>{if(rule.parent.type==='atrule'&&/keyframes$/i.test(rule.parent.name))return;const parts=postcss.list.comma(rule.selector).filter(s=>!retiredPattern.test(s));if(!parts.length){rule.remove();removedRules++;}else rule.selector=parts.join(', ');});
 const seen=new Set();const rules=[];root.walkRules(rule=>rules.push(rule));
 for(const rule of rules.reverse()){let parent=rule.parent;const context=[];while(parent?.type!=='root'){if(parent.type==='atrule')context.unshift('@'+parent.name+' '+parent.params);parent=parent.parent;}if(context.some(x=>/keyframes/.test(x)))continue;
 for(const decl of [...rule.nodes].reverse()){if(decl.type!=='decl')continue;const key=JSON.stringify([context,rule.selector,decl.prop,decl.value,!!decl.important]);if(seen.has(key)){decl.remove();removedDeclarations++;}else seen.add(key);}
 if(!rule.nodes.length){rule.remove();removedRules++;}}
 function format(container,depth=0){container.raws.semicolon=true;for(const node of container.nodes||[]){node.raws.before='\n'+'  '.repeat(depth);if(node.type==='decl'){node.raws.between=': ';node.raws.important=node.important?' !important':undefined;}else if(node.type==='rule'||node.type==='atrule'){node.raws.between=node.nodes?' ':' ';if(node.nodes){format(node,depth+1);node.raws.after='\n'+'  '.repeat(depth);}}}container.raws.after='\n'+'  '.repeat(Math.max(0,depth-1));}
 format(root);if(root.first)root.first.raws.before='';fs.writeFileSync(file,root.toString().trim()+'\n');summary.push({file,removedRules,removedDeclarations});}
console.log(JSON.stringify(summary,null,2));
