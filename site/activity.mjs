import {calendar,escape,label,n,number,stats,tint} from "./chart.mjs"

const $=id=>document.getElementById(id)
const chart=$("chart"),pan=$("pan"),reading=$("reading")
const themeQuery=matchMedia("(prefers-color-scheme: dark)")
const reduced=matchMedia("(prefers-reduced-motion: reduce)")
const defaults={range:365,theme:"system",palette:"seasonal",tilt:1,power:.54,motion:!reduced.matches}
const prefKey="gyerchak.activity.1"
const options={...defaults}
try{
  const saved=JSON.parse(localStorage.getItem(prefKey))
  if([30,90,183,365].includes(saved?.range))options.range=saved.range
  if(["system","dark","light"].includes(saved?.theme))options.theme=saved.theme
  if(saved?.palette==="classic")options.palette="classic"
  if(typeof saved?.motion==="boolean")options.motion=saved.motion
  for(const key of ["tilt","power"])if(typeof saved?.[key]==="number"&&saved[key]>=+$(key).min&&saved[key]<=+$(key).max)options[key]=saved[key]
}catch{}
function persist(){
  try{localStorage.setItem(prefKey,JSON.stringify(options))}catch{}
}
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
function init(data) {
  const all=data.days,today=all.at(-1)[0],end=all.length-1
  let right=end,current,geometry,focus=-1,drag,locked=false,frame=0,lastWidth
  const chartMode=()=>options.theme==="system"?(themeQuery.matches?"dark":"light"):options.theme
  const renderLanguages=()=>{
    $("scope").textContent=number(data.repositories)+" public repositories · "+number(data.releases)+" releases · "+number(data.stars)+" stars"
    const rows=data.languages
    const total=rows.reduce((sum,row)=>sum+row.size,0)
    $("bar").innerHTML=rows.map(({color,size})=>`<i style="background:${color};width:${size*100/total}%"></i>`).join("")
    $("languages").innerHTML=rows.map(({name,color,size})=>{
      const percent=size*100/total
      return `<li><i style="background:${color}"></i>${escape(name)}<span>${percent<.1?"&lt;0.1":percent.toFixed(1)}%</span></li>`
    }).join("")
  }
  function showDay(i) {
    if(!current)return
    for(const node of chart.querySelectorAll(".obscures"))node.classList.remove("obscures")
    chart.classList.toggle("focus",i>=0)
    focus=i
    const index=i<0?current.length-1:i
    const [date,count]=current[index]
    const full=label(date)+" · "+number(count)+(count===1?" contribution":" contributions")
    chart.setAttribute("aria-valuenow",index+1)
    chart.setAttribute("aria-valuetext",full)
    const overlay=chart.querySelector(".focusDay")
    if(i<0){overlay.replaceChildren();reading.textContent=geometry.start+" – "+geometry.end;return}
    reading.textContent=full
    const cell=chart.querySelector("#d"+i)
    const x=+cell.dataset.x,y=+cell.dataset.y
    for(const node of chart.querySelectorAll("[data-day]")) {
      if(Math.abs(+node.dataset.x-x)<geometry.step*1.35)node.classList.add("obscures")
    }
    overlay.innerHTML=`<use href="#d${i}"/><circle cx="${n(x)}" cy="${n(y)}" r="3.3"/>`
  }
  function render() {
    const mode=chartMode(),seasonal=options.palette==="seasonal"
    const compact=chart.clientWidth<590
    lastWidth=chart.clientWidth
    document.documentElement.dataset.theme=mode
    document.documentElement.dataset.motion=options.motion?"on":"off"
    const range=Math.min(options.range,all.length)
    right=clamp(right,range-1,end)
    current=all.slice(right-range+1,right+1)
    const width=compact?Math.max(340,chart.clientWidth):Math.max(740,chart.clientWidth)
    geometry=calendar(current,{...options,width,mode,compact,seasonal})
    const {total,best,active,streak,peak}=stats(current,today)
    $("stats").innerHTML=[["Contributions",number(total)],["Active days",active],[right===end?"Current streak":"Ending streak",streak+(streak===1?" day":" days")],["Best streak",best+(best===1?" day":" days")]]
      .map(([name,value])=>`<div><span>${name}</span><b>${value}</b></div>`).join("")
    $("peak").textContent="Peak day · "+number(peak)
    chart.setAttribute("aria-valuemax",range)
    chart.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 ${geometry.width} ${geometry.height}">
      ${geometry.marks}<g class="row">${geometry.cells}</g><g class="focusDay"></g></svg>`
    $("legend").innerHTML=seasonal?["Winter","Spring","Summer","Autumn"].map((name,i)=>{
      const swatches=[0,1,2].map(j=>`<i style="background:${tint((11+i*3+j)%12,mode==="dark"?4:3,mode)}"></i>`).join("")
      return "<span>"+swatches+name+"</span>"
    }).join(""):"<span>Less "+[0,1,2,3,4].map(level=>`<i style="background:${tint(0,level,mode,false)}"></i>`).join("")+"More</span>"
    pan.min=range-1;pan.max=end;pan.value=right
    pan.setAttribute("aria-valuetext",geometry.start+" to "+geometry.end)
    $("back").disabled=right===range-1
    $("ahead").disabled=$("latest").disabled=right===end
    for(const b of document.querySelectorAll("[data-range]"))b.setAttribute("aria-pressed",Number(b.dataset.range)===options.range)
    locked=false;showDay(-1)
  }
  function move(value) {
    const dest=clamp(Math.round(value),options.range-1,end)
    if(dest===right&&!frame)return
    right=dest
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>{frame=0;render()})
  }
  function location(event) {
    const closest=event.target.closest?.("[data-day]")
    // The thin gaps between tiles select the nearest cap. This also covers
    // taps on touch devices where the chart holds pointer capture.
    const rect=chart.getBoundingClientRect()
    const scale=geometry.width/rect.width
    const x=(event.clientX-rect.left)*scale,y=(event.clientY-rect.top)*scale
    let best=closest?Number(closest.dataset.day):-1,dist=closest?36:Math.max(14,Math.min(geometry.step*.5,20))**2
    for(const node of chart.querySelectorAll("[data-day]")){
      const d=(x-node.dataset.x)**2+(y-node.dataset.y)**2
      if(d<dist){dist=d;best=Number(node.dataset.day)}
    }
    return best
  }
  chart.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return
    drag={id:e.pointerId,x:e.clientX,from:right,index:location(e),moved:false}
    chart.setPointerCapture(e.pointerId)
  })
  chart.addEventListener("pointermove",e=>{
    if(drag) {
      if(drag.id!==e.pointerId)return
      const delta=e.clientX-drag.x
      if(!drag.moved&&Math.abs(delta)<5)return
      if(!drag.moved) {drag.moved=true;locked=false;showDay(-1);chart.classList.add("drag")}
      move(drag.from-delta*options.range/chart.clientWidth)
    }else if(!locked && e.pointerType!=="touch"){
      const i=location(e)
      if(i!==focus)showDay(i)
    }
  })
  function release(e) {
    if(!drag||drag.id!==e.pointerId)return
    if(e.type==="pointerup"&&!drag.moved) {
      locked=drag.index>=0&&!(locked&&focus===drag.index)
      showDay(locked?drag.index:-1)
    }
    drag=null
    chart.classList.remove("drag")
  }
  for(const event of ["pointerup","pointercancel","lostpointercapture"])chart.addEventListener(event,release)
  chart.addEventListener("pointerleave",()=>{if(!drag&&!locked)showDay(-1)})
  chart.addEventListener("keydown",e=>{
    if(e.key==="Escape"){locked=false;showDay(-1);return}
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key]
    if(!step&&e.key!=="Home"&&e.key!=="End")return
    e.preventDefault()
    const first=right-current.length+1, previous=focus<0?right:first+focus
    const next=clamp(step?previous+step:e.key==="Home"?first:right,0,end)
    if(next<first||next>right){right=next<first?next+current.length-1:next;render()}
    locked=true;showDay(next-right+current.length-1)
  })
  pan.oninput=()=>move(Number(pan.value))
  $("latest").onclick=()=>move(end)
  $("back").onclick=()=>move(right-options.range)
  $("ahead").onclick=()=>move(right+options.range)
  for(const button of document.querySelectorAll("[data-range]"))button.onclick=()=>{
    options.range=Number(button.dataset.range);persist();render()
  }
  $("custom").onclick=()=>{
    const hidden=$("options").hidden=!$("options").hidden
    $("custom").setAttribute("aria-expanded",!hidden)
  }
  function setup() {
    for(const key of ["tilt","power","palette","theme","motion"]) {
      const field=$(key)
      if(field.type==="checkbox")field.checked=options[key]
      else field.value=options[key]
      field.oninput=()=>{
        options[key]=field.type==="checkbox"?field.checked:field.type==="range"?Number(field.value):field.value
        persist();render()
      }
    }
  }
  $("reset").onclick=()=>{Object.assign(options,defaults);right=end;setup();persist();render()}
  $("first").textContent=label(all[0][0]);$("last").textContent=label(today)
  $("updated").textContent="GitHub data through "+label(today)
  setup();render();renderLanguages()
  themeQuery.addEventListener("change",render)
  new ResizeObserver(()=>{if(chart.clientWidth!==lastWidth)render()}).observe(chart)
}
fetch("./activity.json",{cache:"no-cache"}).then(response=>{
  if(!response.ok)throw Error("Calendar unavailable")
  return response.json()
}).then(init).catch(()=>{reading.textContent="Couldn’t load the calendar. Reload or open Gyerchak on GitHub."})
