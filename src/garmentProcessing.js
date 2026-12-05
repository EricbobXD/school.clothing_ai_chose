import {inspectPhoto,assertPhotoDimensions} from './photoLimits.js';
import {makeThumbnail} from './imageThumbnail.js';
import {normalizeGarment} from './garmentSchema.js';
import { classifyGarment } from './classification.js';
import { extractColorAnalysis } from './dominantColor.js';
import {automaticCategory} from './classificationReview.js';
export async function prepareGarment(file, classifier,{signal}={}) {
  signal?.throwIfAborted();await inspectPhoto(file);signal?.throwIfAborted();
  const image = new Image();
  const preview = URL.createObjectURL(file);
  let color = null;
  let colorAnalysis = null;
  let thumbnail = null;
  try {
    image.src = preview; await image.decode();
    assertPhotoDimensions({width:image.naturalWidth,height:image.naturalHeight});signal?.throwIfAborted();
    thumbnail=await makeThumbnail(image);
    try { colorAnalysis = extractColorAnalysis(image); color = colorAnalysis.primary; } catch { /* Keep the image editable if Canvas extraction fails. */ }
  }
  finally { URL.revokeObjectURL(preview); }
  signal?.throwIfAborted();
  const prediction = await classifyGarment(file,classifier);
  return normalizeGarment({
    id:crypto.randomUUID(),name:file.name,blob:file,thumbnail,
    category:'未分類',fit:'未設定',thickness:'未設定',occasion:'不限',notes:'',
    ...prediction.fields,
    ...automaticCategory(prediction),
    color:color || prediction.fields.color || '#78816a',
    colorSource:color ? 'image' : prediction.fields.color ? 'model' : 'default',
    colorAnalysis,
    secondaryColor:colorAnalysis?.secondary || null,
    processing:{classification:prediction.status,backgroundRemoval:'not-configured',colorExtraction:color ? 'completed' : 'failed'},
    prediction:prediction.fields,modelAssessment:prediction.assessment,reviewed:false,
  });
}
