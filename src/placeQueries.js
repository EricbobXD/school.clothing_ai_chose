// Common written variants missing from the provider's location index.
// These are search aliases, not fixed weather coordinates.
const groups=[
 [['台北','臺北','台北市','臺北市','台北市區','台北市区'],'Taipei','TW'],
 [['新北','新北市'],'New Taipei','TW'],[['桃園','桃园','桃園市','桃园市'],'Taoyuan','TW'],
 [['台中','臺中','台中市','臺中市'],'Taichung','TW'],[['台南','臺南','台南市','臺南市'],'Tainan','TW'],
 [['高雄','高雄市'],'Kaohsiung','TW'],[['基隆','基隆市'],'Keelung','TW'],[['新竹','新竹市'],'Hsinchu','TW'],
 [['嘉義','嘉义','嘉義市','嘉义市'],'Chiayi','TW'],[['宜蘭','宜兰','宜蘭市','宜兰市'],'Yilan','TW'],
 [['花蓮','花莲','花蓮市','花莲市'],'Hualien','TW'],[['台東','臺東','台东','臺東市','台東市','台东市'],'Taitung','TW'],
 [['屏東','屏东','屏東市','屏东市'],'Pingtung','TW'],[['彰化','彰化市'],'Changhua','TW'],
 [['南投','南投市'],'Nantou','TW'],[['苗栗','苗栗市'],'Miaoli','TW'],
 [['東京','东京','東京都'],'Tokyo','JP'],[['大阪','大阪市'],'Osaka','JP'],[['京都','京都市'],'Kyoto','JP'],
 [['首爾','首尔','ソウル'],'Seoul','KR'],[['釜山'],'Busan','KR'],[['香港'],'Hong Kong','HK'],
 [['新加坡'],'Singapore','SG'],[['紐約','纽约'],'New York','US'],[['倫敦','伦敦'],'London','GB'],[['巴黎'],'Paris','FR']
];
export function placeQueries(input){
 const name=input.normalize('NFKC').trim().replace(/\s+/g,' ');
 const alias=groups.find(([names])=>names.includes(name));
 const queries=[{name}];
 if(alias)queries.push({name:alias[1],countryCode:alias[2]});
 const variant=name.replaceAll('台','臺');
 if(!alias&&variant!==name)queries.push({name:variant});
 return queries;
}
