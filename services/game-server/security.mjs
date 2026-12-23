// Per-connection token bucket; monotonic clock avoids wall-clock adjustments.
export class MessageBudget {
 constructor({capacity=20,perSecond=10,now=()=>performance.now()}={}){this.capacity=capacity;this.rate=perSecond;this.now=now;this.tokens=capacity;this.last=now();}
 allow(){const t=this.now();this.tokens=Math.min(this.capacity,this.tokens+Math.max(0,t-this.last)*this.rate/1000);this.last=t;if(this.tokens<1)return false;this.tokens--;return true;}
}
export function validHit(data){return !!data&&typeof data==='object'&&Number.isSafeInteger(data.target)&&data.target>0;}
export function validToken(token){return typeof token==='string'&&token.length>0&&token.length<=8192;}
