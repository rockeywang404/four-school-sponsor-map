import {gapSegment,manualSegment,type Route,type Waypoint} from './routes.ts'
import type {Point} from './schools.ts'

export function insertWaypoint(route:Route,point:Waypoint,after:number):Route{
 if(!route.points.length)return {...route,points:[point]}
 const a=route.points[after],b=route.points[after+1]
 const segment=route.segments[after]?.mode==='gap'?gapSegment:manualSegment
 const points=[...route.points.slice(0,after+1),point,...route.points.slice(after+1)]
 const added=b?[segment(a,point),segment(point,b)]:[manualSegment(a,point)]
 const segments=[...route.segments.slice(0,after),...added,...route.segments.slice(after+(b?1:0))]
 return {...route,points,segments}
}

export function moveWaypoint(route:Route,index:number,point:Point):Route{
 const points=route.points.map((old,i)=>i===index?{...old,...point}:old)
 const segments=route.segments.map((segment,i)=>{
  if(i!==index&&i!==index-1)return segment
  const replace=segment.mode==='gap'?gapSegment:manualSegment
  return replace(points[i],points[i+1])
 })
 return {...route,points,segments}
}

export function removeWaypoint(route:Route,index:number):Route{
 const points=route.points.filter((_,i)=>i!==index)
 if(index===0)return {...route,points,segments:route.segments.slice(1)}
 if(index===route.points.length-1)return {...route,points,segments:route.segments.slice(0,-1)}
 const disconnected=route.segments[index-1].mode==='gap'||route.segments[index].mode==='gap'
 const connect=disconnected?gapSegment:manualSegment
 const segments=[...route.segments.slice(0,index-1),connect(route.points[index-1],route.points[index+1]),...route.segments.slice(index+1)]
 return {...route,points,segments}
}

export function removedWalkingSegments(before:Route,after:Route):number{
 const retained=new Set(after.segments.filter(segment=>segment.mode==='walking').map(segment=>segment.id))
 return before.segments.filter(segment=>segment.mode==='walking'&&!retained.has(segment.id)).length
}
