// Run against a local seeded demo with both servers started. Only changes test sessions.
import assert from "node:assert/strict"
import {PrismaClient} from "@prisma/client"
const db=new PrismaClient()
const base="http://127.0.0.1:3000/api/"
const request=(path,cookie="",body)=>fetch(base+path,{headers:{cookie,"content-type":"application/json"},method:body?"POST":"GET",body:JSON.stringify(body)})
const session=r=>r.headers.getSetCookie().find(c=>c.startsWith('bankSession=')).split(';')[0]
const claims=c=>JSON.parse(Buffer.from(c.split('.')[1],'base64url'))
const login=async()=>session(await request("auth/login","",{email:"liam@bank.local",password:process.env.DEMO_PASSWORD}))
try {
const first=await login(),other=await login()
const {sid,iat,exp,sub}=claims(first)
assert.equal(exp-iat,600)
const get=()=>db.bankSession.findUniqueOrThrow({where:{id:sid}})
const original=await get()
await request("qr/status?reqId=idle-test",first)
await request("auth/status",first)
assert.equal(+(await get()).lastActiveAt,+original.lastActiveAt)
await db.bankSession.update({where:{id:sid},data:{lastActiveAt:new Date(Date.now()-540000),expiresAt:new Date(Date.now()+60000)}})
const response=await request("account",first)
assert.equal(response.status,200)
const renewed=session(response)
assert.ok(claims(renewed).exp>exp)
const row=await get()
assert.equal(+row.expiresAt-+row.lastActiveAt,600000)
const account=()=>db.account.findFirstOrThrow({where:{userId:BigInt(sub)}})
const before=await account()
await db.bankSession.update({where:{id:sid},data:{lastActiveAt:new Date(Date.now()-600001),expiresAt:new Date(Date.now()-1)}})
const results=await Promise.all([request("transactions",renewed,{action:'withdraw',amount:10,channel:'Partner Counter'}),request("cards",renewed),request("auth/activity",renewed,{})])
for(const r of results){
 assert.equal(r.status,401)
 const body=await r.json()
 assert.equal(body.code,"ERR_SESSION_TIMEOUT")
 assert.equal(body.reason,"SESSION_EXPIRED_INACTIVITY")
 assert.equal(body.reauthenticationRequired,true)
}
assert.equal((await get()).active,false)
assert.equal(String((await account()).balance),String(before.balance))
assert.equal((await request("account",other)).status,200)
assert.equal((await request("auth/logout",other,{})).status,200)
assert.equal((await request("account",other)).status,401)
console.log('Idle session tests passed')
}finally{await db.$disconnect()}
