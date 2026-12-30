import {readFileSync as read, writeFileSync as write} from "node:fs"
import {createHash} from "node:crypto"
import {calendar,escape,n,number,stats,text,theme,tint} from "../../site/chart.mjs"

const data=JSON.parse(read("site/activity.json"))
const font="system-ui, -apple-system, 'Segoe UI', sans-serif"
const svg=(w,h,alt,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escape(alt)}"><title>${escape(alt)}</title><g font-family="${font}">${body}</g></svg>\n`
const box=(x,y,w,h,fill,r=0)=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}"/>`
const dot=(x,y,color,r=5)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${color}"/>`
const percent=(size,total)=> (100*size/total).toFixed(1)+"%"
function bar(rows,x,y,w,h) {
  const total=rows.reduce((sum,row)=>sum+row.size,0)
  let offset=0
  let body=`<clipPath id="strip">${box(x,y,w,h,"white",h/2)}</clipPath><g clip-path="url(#strip)">`
  for(const row of rows) {
    const length=w*row.size/total
    body+=box(x+offset,y,length+.05,h,row.color)
    offset+=length
  }
  return body+"</g>"
}

function heading(title,icon,rows,small) {
  const w=small?324:846,h=small?43:58,d=small?35:52,y=(h-d)/2
  // One responsive SVG contains the icon, name and meter. No neighbouring
  // project depends on the height of the description or a floated image.
  const source=read("assets/"+icon+".svg","utf8")
  const glyph=source.replace(/<svg [^>]+>/,`<svg x="0" y="${y}" width="${d}" height="${d}" viewBox="${source.match(/viewBox="([^"]+)"/)[1]}" fill="none">`)
  const total=rows.reduce((sum,row)=>sum+row.size,0)
  const width=small?119:345,x=w-width-1
  const label=rows.slice(0,small?1:3)
  const names=label.map(row=>row.name+" "+percent(row.size,total))
  let body=`<style>text{fill:#1f3448} @media(prefers-color-scheme:dark){text{fill:#e3edf8}}</style>`+glyph
  body+=text(d+(small?8:15),h/2+(small?5:7),title,small?15:22,"currentColor",700)
  body+=bar(rows,x,small?11:15,width,small?5:7)
  let cursor=w-1
  for(let i=label.length-1;i>=0;i--) {
    const size=small?11:13
    const name=names[i]
    const len=name.length*size*.59
    const ty=small?32:43
    body+=text(cursor,ty,name,size,"currentColor",550,"end")
    cursor-=len+8
    body+=dot(cursor,ty-size*.34,label[i].color,small?3:4)
    cursor-=small?9:16
  }
  return svg(w,h,title+" · "+names.join(" · "),body)
}
const projects=[
  ["Clanker-Code","Clanker-Code","clanker"],
  ["elemental-moba","Elemental MOBA","element"],
  ["Globe-Game","Globe-Game","globe"],
  ["Minkraft","Minkraft","voxel"],
  ["Wisla","Wisła","wisla"],
  ["brinewake","Brinewake","brinewake"],
  ["Embermarch","Embermarch","embermarch"],
]
const versions=new Map()
function asset(file,content) {
  write(file,content)
  versions.set(file,createHash("sha256").update(content).digest("hex").slice(0,12))
}
for(const [repo,title,icon] of projects)for(const small of [false,true]) {
  const rows=data.projects[repo]
  if(!rows?.length)throw Error("Missing GitHub languages for "+repo)
  asset("assets/works/"+icon+(small?"-small":"")+".svg",heading(title,icon,rows,small))
}

function summary(mode,compact) {
  const width=compact?368:900
  const end=data.days.at(-1)[0]
  const days=data.days.slice(-365)
  const {fg,bg,line,muted,accent}=theme(mode)
  const s=stats(days,end)
  const pad=compact?14:28
  const metrics=[["Contributions",s.total],["Active days",s.active],["Current streak",s.streak+" days"],["Best streak",s.best+" days"]]
  const cols=compact?2:4
  let body=""
  metrics.forEach(([label,value],i)=>{
    const x=pad+i%cols*((width-2*pad)/cols),y=(compact?24:35)+Math.floor(i/cols)*56
    body+=text(x,y,label,compact?12:15,muted,550)
    body+=text(x,y+(compact?24:35),typeof value==="number"?number(value):value,compact?21:30,i===0?accent:fg,700)
  })
  const head=compact?122:90
  const geom=calendar(days,{width,mode,compact})
  body+=box(pad,head,width-pad*2,1,line)
  // Place the key over the empty upper-left area of the projection.
  const keyY=head+(compact?20:32)
  body+=text(pad,keyY,"Daily contributions",compact?12:16,fg,650)
  body+=text(width-pad,keyY,"Peak "+number(s.peak)+"   ·   Height limit 100",compact?10:14,muted,550,"end")
  body+=`<g transform="translate(0 ${keyY+6})">${geom.marks}${geom.cells}</g>`
  let y=keyY+geom.height+(compact?24:34)
  for(const [i,name] of ["Winter","Spring","Summer","Autumn"].entries()) {
    const start=pad+i*(width-2*pad)/4,unit=compact?6:11
    for(let j=0;j<3;j++)body+=box(start+j*(unit+1),y-unit,unit,unit,tint((11+i*3+j)%12,mode==="dark"?4:3,mode),2)
    body+=text(start+3*(unit+1)+5,y,name,compact?10.5:14,muted,550)
  }
  y+=compact?19:28
  body+=box(pad,y,width-2*pad,1,line)
  y+=compact?25:36
  const rows=data.languages
  const total=rows.reduce((sum,row)=>sum+row.size,0)
  body+=text(pad,y,"Most used languages",compact?13:18,fg,650)
  body+=text(width-pad,y,number(data.repositories)+" public repositories",compact?11:14,muted,500,"end")
  body+=bar(rows,pad,y+13,width-2*pad,compact?8:11)
  const entries=rows.slice(0,7)
  entries.push({name:"Other",size:total-entries.reduce((a,b)=>a+b.size,0),color:"#8c99ac"})
  entries.forEach((row,i)=>{
    const cell=(width-2*pad)/cols
    const x=pad+(i%cols)*cell
    const lineY=y+(compact?45:52)+Math.floor(i/cols)*(compact?23:28)
    body+=dot(x+5,lineY-4,row.color,compact?4:5)
    body+=text(x+16,lineY,row.name,compact?11.5:14,fg,550)
    body+=text(x+cell-(i%cols===cols-1?0:compact?17:32),lineY,percent(row.size,total),compact?11.5:14,muted,500,"end")
  })
  const height=y+(compact?136:107)
  return svg(width,height,number(s.total)+" contributions in 365 days. "+s.streak+" day streak. "+s.best+" day best.",box(0,0,width,height,bg,12)+body)
}
for(const mode of ["light","dark"]) {
  write("github-metrics-"+mode+".svg",summary(mode,false))
  asset("assets/activity-small-"+mode+".svg",summary(mode,true))
}
let doc=read("README.md","utf8")
for(const [path,version] of versions) {
  if(!doc.includes(path))throw Error("Missing profile asset "+path)
  doc=doc.replaceAll(new RegExp(path.replaceAll(".","\\.")+"(?:\\?v=[0-9a-f]+)?","g"),path+"?v="+version)
}
write("README.md",doc)
