// Both the README and the interactive page use this geometry, including the
// hidden faces, weekday order and the fixed height scale.
export const months="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")
export const hues=[204,185,158,133,98,68,53,42,29,14,355,222]
export const github={dark:["#151b23","#033a16","#196c2e","#2ea043","#56d364"],
  light:["#eff2f5","#aceebb","#4ac26b","#2da44e","#116329"]}
export const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
const hex=values=>"#"+values.map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,"0")).join("")
const mix=(a,b,p)=>hex(rgb(a).map((v,i)=>v*(1-p)+rgb(b)[i]*p))
export function luminance(color) {
  return rgb(color).reduce((sum,v,i)=>{
    const u=v/255
    return sum+(u<=.04045?u/12.92:((u+.055)/1.055)**2.4)*[.2126,.7152,.0722][i]
  },0)
}
// Keep the light output of each native contribution level, changing its
// hue through the year. A fixed HSL lightness makes yellow swamp blue.
function recolor(base,hue) {
  const pure=hex([0,8,4].map(n=>255*Math.max(0,Math.min(1,(Math.abs((hue/30+n)%12-6)-2)/2))))
  const target=luminance(base), bright=luminance(pure)<target
  let a=0,b=1,color
  for(let i=0;i<10;i++) {
    const t=(a+b)/2
    color=bright?mix(pure,"#ffffff",t):mix("#000000",pure,t)
    if(luminance(color)<target)a=t
    else b=t
  }
  return color
}
const palette=Object.fromEntries(["light","dark"].map(mode=>[mode,hues.map(hue=>
  github[mode].map((c,i)=>!i?c:recolor(c,hue)))]))
export const tint=(month,level,mode,seasonal=true)=>seasonal?palette[mode][month][level]:github[mode][level]
export const spike=(n,power=.54)=>Math.pow(Math.max(0,Math.min(100,n))/100,power)
export const number=n=>n.toLocaleString("en-US")
export const month=date=>Number(date.slice(5,7))-1
export const label=date=>months[month(date)]+" "+Number(date.slice(8))+", "+date.slice(0,4)
export function stats(days,today) {
  let total=0,best=0,streak=0,active=0,peak=0
  for(const [date,count] of days) {
    total+=count
    peak=Math.max(peak,count)
    if(count) {active++;streak++;best=Math.max(best,streak)}
    else if(date!==today)streak=0
  }
  return {total,best,streak,active,peak}
}

export const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;")
export const n=x=>Math.round(x*10)/10
export const text=(x,y,s,size=14,color="currentColor",weight=500,anchor="start")=>
  `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${color}">${escape(s)}</text>`
const line=(x,y,x2,y2,c,weight=1,opacity=1)=>`<path d="M${n(x)} ${n(y)}L${n(x2)} ${n(y2)}" stroke="${c}" stroke-width="${weight}" opacity="${opacity}"/>`
export function theme(mode) {
  return mode==="dark"?{bg:"#0d1117",fg:"#f0f6fc",muted:"#9baabd",line:"#303b4b",axis:"#6f829b",accent:"#75c7fc"}:
    {bg:"#ffffff",fg:"#152535",muted:"#506276",line:"#d7e0e9",axis:"#7c8fa2",accent:"#0969da"}
}

// Week columns progress to the right. The slight rise toward the back
// keeps the dates aligned while giving each day its own visible footprint.
export function calendar(days,{width=900,mode="dark",power=.54,tilt=1,seasonal=true,compact=false}={}) {
  const {fg,muted,axis,line:border}=theme(mode)
  const left=compact?33:50,right=compact?10:29
  const offset=(new Date(days[0][0]).getUTCDay()+6)%7
  const cols=Math.ceil((days.length+offset)/7)
  const depth=compact?8:13, shear=depth*.51*tilt, rise=(compact?17:36)*tilt
  const usable=width-left-right-7*shear
  const step=usable/cols, lift=compact?72:120, baseline=lift+rise+10, bottom=baseline+depth*7+9
  const point=(col,row)=>[left+shear*(7-row)+step*col,baseline+row*depth-rise*col/cols]
  const pos=i=>point(Math.floor((i+offset)/7),(i+offset)%7)
  const faces=[],marks=[],strips=[]
  let last=-1
  for(let i=0;i<days.length;i++) {
    const [date,count,level]=days[i],m=month(date),[x,y]=pos(i)
    const col=Math.floor((i+offset)/7),row=(i+offset)%7
    if(m!==last) {
      strips.push({start:i,month:m})
      last=m
    }
    const color=tint(m,level,mode,seasonal)
    const h=count?spike(count,power)*lift:0
    const a=step*.88,b=depth*.85,c=shear*.85,r=rise/cols*.88
    const shape=(d,fill)=>`<path d="${d}" fill="${fill}"/>`
    const front=point(col,row+1)
    const top=`M${n(x)} ${n(y-h)}l${n(a)} ${n(-r)} ${n(-c)} ${n(b)} ${n(-a)} ${n(r)}Z`
    let body=""
    if(h) {
      body=shape(`M${n(x-c)} ${n(y+b)}v${n(-h)}l${n(a)} ${n(-r)}v${n(h)}Z`,mix(color,"#000000",.19))
        +shape(`M${n(x+a-c)} ${n(y+b-r)}v${n(-h)}l${n(c)} ${n(-b)}v${n(h)}Z`,mix(color,"#000000",.37))
    }
    body+=shape(top,color)
    const cell=`<g id="d${i}" data-day="${i}" data-x="${n(x+(a-c)/2)}" data-y="${n(y-h+b/2)}">${body}</g>`
    faces.push({z:front[1],cell})
  }
  for(const row of [0,2,4,6]) {
    const [x,y]=point(0,row+.65)
    marks.push(text(x-6,y+4,["Mon","","Wed","","Fri","","Sun"][row],compact?10:13,muted,500,"end"))
  }
  // The segmented month ribbon follows the front edge at true day offsets.
  const at=i=>point((i+offset)/7,7.45)
  for(const [i,s] of strips.entries()) {
    const [x,y]=at(s.start),[x2,y2]=at(strips[i+1]?.start??days.length)
    const col=tint(s.month,mode==="dark"?4:3,mode,seasonal)
    if(i) {
      const [u,v]=point((s.start+offset)/7,0)
      marks.push(line(x,y,u,v,axis,.9,.42))
    }
    marks.push(line(x,y,x2-.8,y2,col,compact?2:3))
    if(x2-x>(compact?20:30))marks.push(text((x+x2)/2,(y+y2)/2+(compact?14:21),months[s.month],compact?10:14,fg,600,"middle"))
  }
  for(const i of [0,days.length]) {
    const [x,y]=at(i)
    marks.push(line(x,y-5,x,y+7,fg,2))
  }
  const ends=bottom+(compact?35:50)
  const start=label(days[0][0]),end=label(days.at(-1)[0])
  marks.push(line(left,ends-19,width-right,ends-19,border),
    text(left,ends,"◀  "+start,compact?11:14,fg,600),text(width-right,ends,end+"  ▶",compact?11:14,fg,600,"end"))
  return {width,height:ends+8,start,end,marks:marks.join(""),cells:faces.sort((a,b)=>a.z-b.z).map(x=>x.cell).join(""),step}
}
