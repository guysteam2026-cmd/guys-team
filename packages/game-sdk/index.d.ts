export type Json = null | boolean | number | string | Json[] | {[key:string]:Json};
export interface SDK {auth:{getPlayer():Promise<{id:string;displayName:string}|null>};save:{get(key:string):Promise<Json>;set(key:string,value:Json):Promise<unknown>};achievements:{list():Promise<string[]>};session:{get():Promise<{gameId:string;version:string;sessionId:string}>};multiplayer:{join():Promise<never>};dispose():void}
export const GuysSDK:{initialize(options:{gameId:string;version:string}):Promise<SDK>};
