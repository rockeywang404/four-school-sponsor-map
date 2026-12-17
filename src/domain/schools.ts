export type SchoolId = 'first' | 'second' | 'wenhua' | 'girls'
export interface Point { lat:number; lng:number }
export const SCHOOLS = [
  {id:'first', name:'台中一中', color:'#2563EB', address:'北區育才街2號', position:{lat:24.150252,lng:120.6864899}},
  {id:'second', name:'台中二中', color:'#D93643', address:'北區英士路109號', position:{lat:24.153056,lng:120.675278}},
  {id:'wenhua', name:'文華高中', color:'#16835C', address:'西屯區寧夏路240號', position:{lat:24.170278,lng:120.66000}},
  {id:'girls', name:'台中女中', color:'#8248CB', address:'西區自由路一段95號', position:{lat:24.135846,lng:120.677596}}
] as const
export function school(id:SchoolId){return SCHOOLS.find(s=>s.id===id)!}
