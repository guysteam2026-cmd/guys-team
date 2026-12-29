export const VERSION = 1;
export const PLATFORM_ORIGIN = ['localhost','127.0.0.1'].includes(globalThis.location?.hostname) || !globalThis.location ? 'http://localhost:3000' : 'https://guys-team-web.netlify.app';
export const PLATFORM_ORIGINS = Object.freeze(PLATFORM_ORIGIN.startsWith('http://localhost')
 ? [PLATFORM_ORIGIN]
 : [PLATFORM_ORIGIN, 'https://deploy-preview-1--guys-team-web.netlify.app']);
export const trustedPlatformOrigin = origin => PLATFORM_ORIGINS.includes(origin);
export const BASE_KEY = 'oyn:cursebound';
export function validScope(scope) {
 return typeof scope === 'string' && (scope === '' || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(scope));
}
export function validSave(value) {
 try { return !!value && value.v === 3 && !!value.data && typeof value.data === 'object' && !Array.isArray(value.data) && new TextEncoder().encode(JSON.stringify(value)).length <= 15000; } catch { return false; }
}
export function parseInit(event, parent) {
 const d=event.data;
 if(!trustedPlatformOrigin(event.origin) || event.source!==parent || d?.version!==VERSION || d.type!=='GUYS_CLOUD_INIT' || !validScope(d.scope)) return null;
 if(event.origin!==PLATFORM_ORIGIN && d.scope!=='') return null;
 if(d.value!==undefined && d.value!==null && !validSave(d.value)) return null;
 return {scope:d.scope,value:d.value};
}
export function saveKey(scope) { if(!validScope(scope)) throw Error('invalid scope'); return scope ? `${BASE_KEY}:${scope}` : BASE_KEY; }
