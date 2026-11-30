import {matchesPreference} from './profilePreferences.js';
export const PROPORTIONS=['自然','平衡肩線','凸顯腰線','拉長比例'];
export const proportionLabel=value=>value==='自然'?'不特別指定':value;
export function availableProportions(items){return PROPORTIONS.filter(value=>value==='自然'||items.some(item=>matchesPreference(item,value)));}
export function resolveProportion(value,items){return availableProportions(items).includes(value)?value:'自然';}
export function nextProportion(value,items){const available=availableProportions(items),index=available.indexOf(value);return available[(index+1)%available.length];}
