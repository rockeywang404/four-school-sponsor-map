import {copy,validate,validId,validTimestamp,uid,type Route,type Mode} from '../domain/routes.ts'
import {readLocal,writeLocal} from './browserStorage.ts'
import {exclusive} from './localStore.ts'
import {firebaseCloudMode,firebaseEmulatorMode} from './storageMode.ts'
export interface DraftRecord {id:string;route:Route;mode:Mode;savedAt:string}
const KEY=firebaseEmulatorMode?'four-schools-emulator-drafts-v1':firebaseCloudMode?
 'four-schools-cloud-drafts-v1:'+import.meta.env.VITE_FIREBASE_PROJECT_ID:'four-schools-drafts-v1'
export function validateDraft(record:DraftRecord){
 if(!record||!validId(record.id)||!validTimestamp(record.savedAt)||!['manual','walking'].includes(record.mode)||record.route?.status!=='active')throw Error('草稿資料無效。')
 validate(record.route,true)
}
export async function listDrafts(){
 const records=await readLocal<DraftRecord[]>(KEY,[])
 if(!Array.isArray(records))throw Error('草稿資料格式錯誤。')
 records.forEach(validateDraft)
 return copy(records).sort((a,b)=>b.savedAt.localeCompare(a.savedAt))
}
export async function putDraft(record:DraftRecord){
 validateDraft(record);return exclusive(async()=>{const records=await listDrafts();await writeLocal(KEY,[copy(record),...records.filter(r=>r.id!==record.id)])})
}
export async function forgetDraft(id:string){return exclusive(async()=>{const records=await listDrafts();await writeLocal(KEY,records.filter(r=>r.id!==id))})}

// Move recovered content to a fresh draft ID. If another tab still edits the old
// ID, its next autosave recreates its own slot instead of overwriting this one.
export async function takeDraft(id:string):Promise<DraftRecord>{
 return exclusive(async()=>{const records=await listDrafts(),record=records.find(r=>r.id===id)
  if(!record)throw Error('草稿已被其他分頁恢復或移除，請重新開啟清單。')
  const next={...copy(record),id:uid(),savedAt:new Date().toISOString()}
  await writeLocal(KEY,[next,...records.filter(r=>r.id!==id)]);return next
 })
}
