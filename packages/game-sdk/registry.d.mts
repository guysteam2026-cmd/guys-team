export type Release={id:string;version:string;entry:string;commit:string;kind:'standalone'|'sdk';active:boolean;previewCollection?:true};
export function parseReleases(raw:string|undefined,knownIds:string[],dev?:boolean,previewOrigin?:string):Release[];
export function safeExternalEntry(entry:string,hostOrigin:string,dev?:boolean):boolean;
export const idPattern:RegExp;export const versionPattern:RegExp;export const shaPattern:RegExp;
export function onlineLaunch(id:string,room?:string|null):string|null;
