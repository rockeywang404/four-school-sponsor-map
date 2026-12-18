import {useEffect,useRef,useState} from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {SCHOOLS,school,type Point} from '../domain/schools'
import {type Route} from '../domain/routes'
import {firebaseEmulatorMode} from '../services/storageMode'
interface Props{
 routes:Route[]; draft:Route|null; activeId:string|null; deleting:boolean; range:number[];
 selectedIndex:number|null; canEdit:boolean; busy:boolean; focus:{type:'schools'|'route';route?:Route;seq:number}
 onMapClick:(p:Point)=>void; onPointClick:(i:number)=>void; onPointMove:(i:number,p:Point)=>void;
 onRouteClick:(id:string)=>void; onTileError:(error:boolean)=>void
}
const xy=(p:Point):L.LatLngTuple=>[p.lat,p.lng]
export function MapView(props:Props){
 const el=useRef<HTMLDivElement>(null), mapRef=useRef<L.Map|null>(null),draw=useRef<L.LayerGroup|null>(null)
 const latest=useRef(props); latest.current=props
 const [ready,setReady]=useState(false)
 useEffect(()=>{
  if(!el.current)return
  const map=L.map(el.current,{zoomControl:false,attributionControl:true,zoomSnap:.5,zoomDelta:.5,minZoom:3,maxZoom:19,preferCanvas:false}).setView([24.153062,120.673245],13)
  mapRef.current=map
  if(firebaseEmulatorMode){
   map.attributionControl.addAttribution('模擬器測試地圖')
  }else{
   if(import.meta.env.VITE_ROUTING_PROXY_URL)map.attributionControl.addAttribution('<a href="https://openrouteservice.org/">openrouteservice.org</a>');
   const tile=L.tileLayer(import.meta.env.VITE_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
     maxZoom:19,attribution:import.meta.env.VITE_TILE_ATTRIBUTION||'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
   }).addTo(map)
   let hasLoaded=false, errors=0
   tile.on('tileerror',()=>{if(++errors>=3&&!hasLoaded)latest.current.onTileError(true)})
   tile.on('tileload',()=>{hasLoaded=true;latest.current.onTileError(false)})
  }
  const schools=L.layerGroup().addTo(map)
  SCHOOLS.forEach(s=>{
    const marker=L.marker(xy(s.position),{icon:L.divIcon({className:'school-marker',html:'<span class="school-pin">學</span>',iconSize:[30,30],iconAnchor:[15,15]})}).addTo(schools)
    marker.bindTooltip(s.name,{permanent:true,direction:'top',offset:[0,-15],className:'school-label',opacity:1})
    marker.bindPopup('<strong>'+s.name+'</strong><br>'+s.address)
  })
  L.control.zoom({position:'bottomright'}).addTo(map)
  L.control.scale({position:'bottomleft',imperial:false,maxWidth:100}).addTo(map)
  draw.current=L.layerGroup().addTo(map)
  const bounds=L.latLngBounds(SCHOOLS.map(s=>xy(s.position)))
  const fit=()=>map.fitBounds(bounds,{paddingTopLeft:[42,54],paddingBottomRight:[42,52],maxZoom:15})
  fit()
  let sizeTimeout:ReturnType<typeof setTimeout>
  const observer=new ResizeObserver(()=>{clearTimeout(sizeTimeout);sizeTimeout=setTimeout(()=>{map.invalidateSize();},80)})
  observer.observe(el.current)
  map.on('click', e=>latest.current.onMapClick({lat:e.latlng.lat,lng:e.latlng.lng}))
  setReady(true)
  return()=>{clearTimeout(sizeTimeout);observer.disconnect();map.remove();mapRef.current=null;draw.current=null}
 },[])
 useEffect(()=>{
  const map=mapRef.current;if(!map||!ready)return
  const route=props.focus.route
  if(props.focus.type==='route'&&route?.points.length){
   map.fitBounds(L.latLngBounds(route.segments.flatMap(s=>s.geometry).concat(route.points).map(xy)),{paddingTopLeft:[45,55],paddingBottomRight:[45,55],maxZoom:17})
  }else map.fitBounds(L.latLngBounds(SCHOOLS.map(s=>xy(s.position))),{paddingTopLeft:[42,54],paddingBottomRight:[42,52],maxZoom:15})
 },[props.focus,ready])
 useEffect(()=>{
  const group=draw.current;if(!group||!ready)return
  group.clearLayers()
  const makeLine=(s:Route['segments'][number],color:string,weight:number,dash:string|undefined,onClick?:()=>void)=>{
   if(s.geometry.length<2)return
   L.polyline(s.geometry.map(xy),{color:'#fff',weight:weight+4,opacity:.9,interactive:false}).addTo(group)
   const line=L.polyline(s.geometry.map(xy),{color,weight,opacity:.94,dashArray:dash,lineJoin:'round',lineCap:dash?'butt':'round',bubblingMouseEvents:false,interactive:!!onClick}).addTo(group)
   if(onClick)line.on('click',onClick)
  }
  props.routes.filter(r=>r.id!==props.draft?.id).forEach(route=>{
   const color=school(route.schoolId).color
   route.segments.forEach(s=>makeLine(s,color,route.id===props.activeId?7:5,s.mode==='manual'?'11 8':undefined,props.draft?undefined:()=>latest.current.onRouteClick(route.id)))
   if(route.id===props.activeId){
    const endpoints=[route.points[0],route.points.at(-1)].filter(Boolean)
    endpoints.forEach((p,i)=>L.circleMarker(xy(p!),{radius:7,color:'white',weight:2,fillColor:color,fillOpacity:1,interactive:false}).addTo(group).bindTooltip(i?'終點':'起點'))
   }
  })
  if(props.draft){
   const route=props.draft,color=school(route.schoolId).color
   const lo=Math.min(...props.range),hi=Math.max(...props.range)
   route.segments.forEach((s,i)=>makeLine(s,props.range.length===2&&i>=lo&&i<hi?'#DC2626':color,7,props.range.length===2&&i>=lo&&i<hi?'11 9':s.mode==='manual'?'11 8':undefined))
   route.points.forEach((p,i)=>{
    const selected=props.range.includes(i)||i===props.selectedIndex
    const marker=L.marker(xy(p),{draggable:props.canEdit&&!props.deleting&&!props.busy,keyboard:true,zIndexOffset:500,
     icon:L.divIcon({className:'waypoint-marker',html:'<span style="--point-color:'+color+'" class="waypoint '+(selected?'selected':'')+'">'+(i===0?'起':i===route.points.length-1?'終':String(i+1))+'</span>',iconSize:[34,34],iconAnchor:[17,17]}),title:'途經點 '+(i+1)}).addTo(group)
    marker.on('click',()=>latest.current.onPointClick(i))
    marker.on('dragend',()=>{const position=marker.getLatLng();latest.current.onPointMove(i,{lat:position.lat,lng:position.lng})})
   })
  }
 },[ready,props.routes,props.draft,props.activeId,props.deleting,props.range,props.selectedIndex,props.canEdit,props.busy])
 return <div className="map-canvas" ref={el} aria-label="四校互動地圖"/>
}
