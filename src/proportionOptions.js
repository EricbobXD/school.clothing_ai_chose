import {matchesStyleRange} from './stylePreferences.js';
import {matchesPreference} from './profilePreferences.js';
export const PROPORTIONS=['自然','平衡肩線','凸顯腰線','拉長比例'];
export const proportionLabel=value=>value==='自然'?'不特別指定':value;
export function availableProportions(items,styleRange='不限'){const scoped=items.filter(item=>matchesStyleRange(item,styleRange));return PROPORTIONS.filter(value=>value==='自然'||scoped.some(item=>matchesPreference(item,value)));}
export function resolveProportion(value,items,styleRange='不限'){return availableProportions(items,styleRange).includes(value)?value:'自然';}
export function nextProportion(value,items,styleRange='不限'){const available=availableProportions(items,styleRange),index=available.indexOf(value);return available[(index+1)%available.length];}
