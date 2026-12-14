const fs=require('fs');
const s=fs.readFileSync('island-chores-D7IPcKmW.js','utf8');
for(const pat of ['若木古林','北岭云台','南离焰海','西极建木渊','北冥玄冰原','坤岳古墟']){
  let i=-1,n=0;
  while((i=s.indexOf(pat,i+1))>=0 && n<6){
    const seg=s.slice(Math.max(0,i-260), i+120).replace(/\s+/g,' ');
    if(/unlock|require|lv|level|realm|条件|境界|层/.test(seg)){ console.log('--- '+pat+' @'+i); console.log(seg); n++; }
  }
}
