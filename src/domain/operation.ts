// Synchronous lock closes the gap before React renders disabled controls.
export class SingleFlight {
 private running=false
 get busy(){return this.running}
 enter(){if(this.running)return false;this.running=true;return true}
 leave(){this.running=false}
}
// Route geometry mutations are applied only against the captured draft object.
export function acceptResult<T>(current:T|null,captured:T,result:T){return current===captured?result:null}
