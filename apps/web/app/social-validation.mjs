export const validPeer=(peer,self)=>typeof peer==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(peer)&&peer.toLowerCase()!==self.toLowerCase();
export const validRoom=code=>typeof code==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(code);
