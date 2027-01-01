// A separate public queue; private/casual matches can never update rating.
export const seasonAt=(date=new Date())=>date.toISOString().slice(0,7)+'-01';
const reservations=new Map();
export function claimRanked(uid,room){if(reservations.has(uid))return false;reservations.set(uid,room);return true;}
export function releaseRanked(uid,room){if(reservations.get(uid)===room)reservations.delete(uid);}
export const hasRanked=uid=>reservations.has(uid);
export const rankedOwner=uid=>reservations.get(uid);
export const rankedReady=lobby=>lobby.players.size===2&&[...lobby.players.values()].every(p=>p.ready);

// Preserve synchronous helpers for single-process unit checks; production calls the fenced wrappers.
import {runtimeLease} from './runtime.mjs';
export async function reserveRanked(uid,owner){if(!claimRanked(uid,owner))return false;if(await runtimeLease('claim',uid,owner))return true;releaseRanked(uid,owner);return false;}
export async function transferRanked(uid,from,to){if(rankedOwner(uid)!==from)return false;if(!await runtimeLease('transfer',uid,to,from))return false;if(rankedOwner(uid)!==from){await runtimeLease('release',uid,to);return false;}reservations.set(uid,to);return true;}
export async function dropRanked(uid,owner){if(rankedOwner(uid)!==owner)return;releaseRanked(uid,owner);await runtimeLease('release',uid,owner);}
