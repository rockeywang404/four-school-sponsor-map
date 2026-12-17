import {SCHOOLS,type SchoolId} from './schools.ts'
import {validTimestamp} from './routes.ts'
export interface Fundraising {schoolId:SchoolId;target:number;raised:number;version:number;updatedAt:string}
export const defaultFunds=():Fundraising[]=>SCHOOLS.map(s=>({schoolId:s.id,target:60000,raised:0,version:0,updatedAt:''}))
export function normalizeFunds(rows:Fundraising[]):Fundraising[]{return defaultFunds().map(d=>rows.find(r=>r.schoolId===d.schoolId)??d)}
export function validateFunds(row:Fundraising){
 if(!row||!SCHOOLS.some(s=>s.id===row.schoolId))throw Error('學校無效。')
 if(!Number.isSafeInteger(row.version)||row.version<0||(row.version===0?row.updatedAt!==''&&!validTimestamp(row.updatedAt):!validTimestamp(row.updatedAt)))throw Error('招商金額版本或時間無效。')
 if(!Number.isSafeInteger(row.target)||row.target<=0||row.target>100000000)throw Error('目標金額須為 1 至 100,000,000 元的整數。')
 if(!Number.isSafeInteger(row.raised)||row.raised<0||row.raised>100000000)throw Error('已募得金額須為 0 至 100,000,000 元的整數。')
}
export const metrics=(target:number,raised:number)=>({target,raised,remaining:Math.max(0,target-raised),rate:target>0?raised/target*100:0,surplus:Math.max(0,raised-target)})
export function totals(rows:Fundraising[]){return metrics(rows.reduce((a,r)=>a+r.target,0),rows.reduce((a,r)=>a+r.raised,0))}
