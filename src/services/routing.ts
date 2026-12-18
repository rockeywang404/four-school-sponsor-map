import {manualSegment,uid,validateSegment,type Mode,type Segment,type Waypoint} from '../domain/routes'
import {firebaseEmulatorMode} from './storageMode'
export const walkingAvailable=!firebaseEmulatorMode && Boolean(import.meta.env.VITE_ROUTING_PROXY_URL)
export async function connect(a:Waypoint,b:Waypoint,mode:Mode):Promise<Segment> {
  if(mode==='manual')return manualSegment(a,b)
  if(!walkingAvailable)throw Error('尚未設定步行路線服務，請切換手動繪製。')
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000)
  try {
    const response=await fetch(import.meta.env.VITE_ROUTING_PROXY_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({coordinates:[[a.lng,a.lat],[b.lng,b.lat]]}),signal:controller.signal})
    if(!response.ok)throw Error('步行服務暫時無法計算此路段（'+response.status+'）。請重試或切換手動繪製。')
    const data=await response.json(), feature=data.features?.[0]
    const coordinates=feature?.geometry?.coordinates
    if(!Array.isArray(coordinates)||coordinates.length<2)throw Error('步行服務未回傳有效道路。')
    const geometry=coordinates.map((p:number[])=>({lat:p[1],lng:p[0]}))
    if(geometry.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lng)))throw Error('步行服務回傳錯誤座標。')
    const d=feature?.properties?.summary?.distance
    const segment:Segment={id:uid(),from:a.id,to:b.id,mode:'walking',geometry,distanceMeters:d===undefined||d===null?null:d};validateSegment(segment,a,b);return segment
  } catch(e){if(e instanceof Error&&e.name==='AbortError')throw Error('道路計算逾時，請重試。');throw e}
  finally {clearTimeout(timer)}
}
