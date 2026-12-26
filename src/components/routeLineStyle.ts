export type RouteDisplayState = 'saved' | 'draft' | 'deletion'

export function routeLineStyle(schoolColor:string,state:RouteDisplayState){
 return {
  color:state==='deletion'?'#DC2626':schoolColor,
  dashArray:state==='saved'?undefined:state==='deletion'?'11 9':'11 8'
 }
}
