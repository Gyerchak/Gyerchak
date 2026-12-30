import {test} from "node:test"
import assert from "node:assert/strict"
import {readFileSync as read} from "node:fs"
import {spike,stats,calendar,luminance,tint,github} from "../../site/chart.mjs"

const data=JSON.parse(read("site/activity.json"))
test("all dates are contiguous and the calendar retains uncapped counts",()=>{
  for(const [i,[date,count,level]] of data.days.entries()) {
    assert.equal(Date.parse(date),Date.parse(data.days[0][0])+86400000*i)
    assert.ok(count>=0&&level>=0&&level<=4)
  }
  assert.equal(spike(0),0)
  assert.equal(spike(100),1)
  assert.equal(spike(734),1)
  assert.ok(spike(10)-spike(0)>spike(100)-spike(90))
  assert.deepEqual(stats([["a",0],["b",734],["c",3],["today",0]],"today"),{active:2,streak:2,best:2,total:737,peak:734})
})
test("seasonal swatches are distinct and match the GitHub levels in both themes",()=>{
  for(const mode of ["dark","light"])for(let level=1;level<=4;level++){
    const colors=new Set()
    for(let month=0;month<12;month++){
      const c=tint(month,level,mode)
      colors.add(c)
      assert.ok(Math.abs(luminance(c)-luminance(github[mode][level]))<.008)
      assert.equal(tint(month,level,mode,false),github[mode][level])
    }
    assert.equal(colors.size,12)
  }
})
test("every period projects each day once and marks the real endpoints",()=>{
  for(const length of [30,90,183,365])for(const width of [340,900])for(const tilt of [0,1.8]){
    const days=data.days.slice(-length)
    const result=calendar(days,{width,compact:width<600,tilt})
    assert.equal((result.cells.match(/data-day=/g)??[]).length,length)
    assert.ok(result.marks.includes(result.start)&&result.marks.includes(result.end))
    assert.doesNotMatch(result.cells+result.marks,/NaN|undefined|Infinity/)
  }
})
test("seven linked project headings and an expanded calendar precede extra tools",()=>{
  const text=read("README.md","utf8")
  const matches=[...text.matchAll(/<p>\s*<a href="https:\/\/github.com\/Gyerchak\/([^"]+)"><picture>[\s\S]*?<img src="(assets\/works\/[^"?]+)/g)]
  assert.equal(matches.length,7)
  const order=matches.map(row=>row[1])
  assert.deepEqual(order,["Clanker-Code","elemental-moba","Globe-Game","Minkraft","Wisla","brinewake","Embermarch"])
  for(const [,project,path] of matches){
    const rows=data.projects[project]
    const total=rows.reduce((s,r)=>s+r.size,0)
    const image=read(path,"utf8")
    const best=rows[0]
    assert.ok(image.includes(best.name+" "+(100*best.size/total).toFixed(1)+"%"))
    assert.ok(image.includes('id="strip"'))
    assert.ok(!image.includes("NaN"))
  }
  assert.match(text,/<details open>\s*<summary><b>GitHub activity &amp; languages[\s\S]+More projects &amp; tools/)
  assert.equal((text.match(/<img\b[^>]*align="left"/g)??[]).length,0)
})
