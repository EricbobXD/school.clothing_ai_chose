export function validateAnnotation(row){
 const errors=[];if(row.reviewStatus!=='confirmed')errors.push('needs-human-review');
 if(!['Pant.short','Pant.default','Pant.skirt','Shose','Shirt.outside','Shirt.default','Other.decoration'].includes(row.label))errors.push('invalid-label');
 if(!['front-opening-knit','shirt','pullover','vest','jacket','pants','skirt','footwear','accessory'].includes(row.garmentKind))errors.push('unconfirmed-garment-structure');
 if(typeof row.source!=='string'||!row.source.trim()||typeof row.sourceProductGroup!=='string'||!row.sourceProductGroup.trim())errors.push('missing-source-or-product-group');
 if(!['flat','hanger','worn','mannequin'].includes(row.captureMode))errors.push('missing-capture-mode');
 if(!['plain','indoor-complex','outdoor-complex'].includes(row.background))errors.push('missing-background');
 if(row.targetCount!==1)errors.push('requires-single-target');
 if(['skort','dress','jumpsuit','unknown'].includes(row.garmentKind))errors.push('ambiguous-or-out-of-scope-structure');
 if(row.garmentKind==='front-opening-knit'&&row.label!=='Shirt.outside')errors.push('front-opening-knit-is-outer');
 if(row.garmentKind==='shirt'&&row.label!=='Shirt.default')errors.push('shirt-is-top');
 if(row.garmentKind==='pants'&&row.hemPosition==='at-or-above-knee'&&row.label!=='Pant.short')errors.push('knee-or-shorter-is-short-pants');
 if(row.garmentKind==='pants'&&row.hemPosition==='below-knee'&&row.label!=='Pant.default')errors.push('below-knee-is-long-pants');
 if(row.garmentKind==='pants'&&!['at-or-above-knee','below-knee'].includes(row.hemPosition))errors.push('unknown-pants-length');
 if(row.garmentKind==='skirt'&&row.label!=='Pant.skirt')errors.push('skirt-label-required');
 const expected={pullover:'Shirt.default',vest:'Shirt.default',jacket:'Shirt.outside',footwear:'Shose',accessory:'Other.decoration'}[row.garmentKind];
 if(expected&&row.label!==expected)errors.push('structure-label-conflict');
 return {valid:errors.length===0,errors};
}
