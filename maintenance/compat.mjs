import fs from 'node:fs'
const s=JSON.parse(fs.readFileSync('build/gkd.json'))
const all=[...s.globalGroups,...s.apps.flatMap(a=>a.groups)]
const selectors=new Set(all.flatMap(g=>g.rules.flatMap(r=>[...r.matches??[],...r.anyMatches??[],...r.excludeMatches??[],...r.excludeAllMatches??[]])))
for(const name of ['selold','selmid']){
 const api=await import(name),model=api.initDefaultTypeInfo(false).globalType
 let bad=0
 for(const t of selectors)try{api.Selector.Companion.parse(t).checkType(model)}catch(e){bad++;console.log(String(e.message).slice(0,95),t.slice(0,135))}
 console.log(name,selectors.size,bad);if(bad)process.exitCode=1
}
