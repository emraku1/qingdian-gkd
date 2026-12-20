import {Selector,JsNodeAdapter,MatchOptions,FastQuery} from '@gkd-kit/selector'
class Nodes extends JsNodeAdapter{
 *getFastQueryDescendants(root,queries){
  // Respect explicitly recorded failures. Missing flags in old snapshots are unknown.
  const visited=new Set(), stack=[...root.children].reverse()
  while(stack.length){
   const n=stack.pop(), b=n.attr
   stack.push(...n.children.slice().reverse())
   if(!b)continue
   for(const f of queries){
    const ok=f instanceof FastQuery.Text
     ? n.textQf!==false&&[b.text,b.desc].some(t=>t?.toLowerCase().includes(f.value.toLowerCase()))
     : n.idQf!==false&&(f instanceof FastQuery.Vid?b.vid===f.value:b.id===f.value)
    if(ok&&!visited.has(n.id)){visited.add(n.id);yield n}
   }
  }
 }
 getName(n){return n.attr?.name??null}
 getAttr(n,k){if(k==='parent')return n.parent??null;return n.attr?.[k]??null}
 getChild(n,k){return n.children[k]?.attr?n.children[k]:null}
 getParent(n){return n.parent??null}
 getNodeKey(n){return n.id}
 getChildCount(n){return n.indexOnly?0:n.children.length}
 getInvoke(n,k,args){return k==='getChild'?this.getChild(n,args[0]):null}
}
const adapter=new Nodes()
export function query(nodes,canon=new Map(),sourceId=0,indexOnly=false){
 const tree=new Map(nodes.map(n=>[n.id,{...n,children:[]}]))
 for(let n of tree.values()){const p=tree.get(n.pid);if(p){n.parent=p;p.children.push(n)}}
 // Simulate a window with no traversable children whose native lookup still returns controls.
 if(indexOnly)tree.get(0).indexOnly=true
 const results=new Map(),start=tree.get(sourceId)
 if(!start)throw Error('Missing query source')
 return (t,fast)=>{
   const key=String(fast)+t
   if(!canon.has(t))canon.set(t,Selector.parse(t).value)
   if(!results.has(key)){
     const selector=canon.get(t), options=new MatchOptions(fast)
     const base=selector.isMatchRoot?tree.get(0):start
     const self=adapter.match(base,selector,options)
     results.set(key,self??(selector.isMatchRoot?null:adapter.querySelector(base,selector,options)))
   }
   return results.get(key)
 }
}
