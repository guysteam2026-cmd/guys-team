// A separate public queue; private/casual matches can never update rating.
export const seasonAt=(date=new Date())=>date.toISOString().slice(0,7)+'-01';
const reservations=new Map();
export function claimRanked(uid,room){if(reservations.has(uid))return false;reservations.set(uid,room);return true;}
export function releaseRanked(uid,room){if(reservations.get(uid)===room)reservations.delete(uid);}
export const hasRanked=uid=>reservations.has(uid);
export const rankedOwner=uid=>reservations.get(uid);
export const rankedReady=lobby=>lobby.players.size===2&&[...lobby.players.values()].every(p=>p.ready);
