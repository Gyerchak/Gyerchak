// Fetch the same daily contribution totals and language byte sizes GitHub
// displays. No account tokens, repository paths or commit contents in the UI.
import {execFileSync} from "node:child_process"
import {writeFileSync} from "node:fs"
import assert from "node:assert/strict"

const query = fields => {
  const result=JSON.parse(execFileSync("gh",["api","graphql","-f","query=query { user(login:\"Gyerchak\") { "+fields+" } }"],{encoding:"utf8",maxBuffer:4e6}))
  assert(!result.errors)
  return result.data.user
}
const calendar = "contributionCalendar { weeks { contributionDays {date contributionCount contributionLevel} } }"
const fields = `name stargazerCount licenseInfo {spdxId} releases {totalCount}
  languages(first:100,orderBy:{field:SIZE,direction:DESC}){totalSize edges{size node{name color}}}`
const repos=[], languages=new Map()
let cursor=null,user
do {
  user=query(`createdAt contributionsCollection { ${calendar} }
    repositories(first:50, after:${JSON.stringify(cursor)},ownerAffiliations:[OWNER],privacy:PUBLIC,isFork:false) {
      pageInfo {hasNextPage endCursor} nodes{${fields}}
    }`)
  const page=user.repositories
  repos.push(...page.nodes)
  cursor=page.pageInfo.hasNextPage?page.pageInfo.endCursor:null
} while(cursor)

function totals(edges) {
  return edges.map(({size,node})=>({name:node.name,color:node.color??"#8493a3",size})).sort((a,b)=>b.size-a.size||a.name.localeCompare(b.name))
}
const projects={}
for(const repo of repos) {
  const rows=totals(repo.languages.edges)
  assert.equal(rows.reduce((acc,row)=>acc+row.size,0),repo.languages.totalSize)
  if(["Clanker-Code","elemental-moba","Globe-Game","Minkraft","Wisla","brinewake","Embermarch"].includes(repo.name))projects[repo.name]=rows
  for(const row of rows) {
    const saved=languages.get(row.name)??{...row,size:0}
    saved.size+=row.size
    languages.set(row.name,saved)
  }
}
assert.equal(Object.keys(projects).length,7)

const first=user.createdAt.slice(0,10), end=new Date().toISOString().slice(0,10)
const recorded=new Map(), levels=["NONE","FIRST_QUARTILE","SECOND_QUARTILE","THIRD_QUARTILE","FOURTH_QUARTILE"]
function add(collection,from,to) {
  for(const week of collection.contributionCalendar.weeks)for(const d of week.contributionDays) {
    if(d.date<from||d.date>to)continue
    const level=levels.indexOf(d.contributionLevel)
    assert(level>=0 && Number.isInteger(d.contributionCount) && d.contributionCount>=0)
    recorded.set(d.date,[d.contributionCount,level])
  }
}
for(let year=Number(first.slice(0,4));year<Number(end.slice(0,4));year++) {
  const start=year+"-01-01",last=year+"-12-31"
  const previous=query(`contributionsCollection(from:"${start}T00:00:00Z",to:"${last}T23:59:59Z") { ${calendar} }`)
  add(previous.contributionsCollection,first>start?first:start,last)
}
add(user.contributionsCollection,first,end)
const days=[...recorded].sort(([a],[b])=>a.localeCompare(b)).map(([date,[count,level]])=>[date,count,level])
assert.equal(days.length,(Date.parse(end)-Date.parse(first))/86400000+1,"Calendar has missing days")
assert.equal(days.at(-1)[0],end)
const data={days,projects,languages:[...languages.values()].sort((a,b)=>b.size-a.size||a.name.localeCompare(b.name)),
  repositories:repos.length,stars:repos.reduce((n,r)=>n+r.stargazerCount,0),releases:repos.reduce((n,r)=>n+r.releases.totalCount,0)}
writeFileSync("site/activity.json",JSON.stringify(data)+"\n")
console.log(first,end,days.length,"days",repos.length,"public repositories")
