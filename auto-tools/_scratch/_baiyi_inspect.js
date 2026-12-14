const fs=require('fs');
const s=fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
const ids=['gather_nineleaf_ginseng','gather_snow_lotus','gather_taixu_lingzhi','cut_ancient_sandalwood','mine_geng_gold','fish_moon_lake','brew_qi_pill','smelt_bronze'];
for(const id of ids){
  const pat='id:`'+id+'`';
  const i=s.indexOf(pat);
  console.log('==='+id+' @'+i);
  console.log(i>=0? s.slice(Math.max(0,i-200), i+400) : 'NOT FOUND');
}
