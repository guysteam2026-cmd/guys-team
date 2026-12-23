const headers = [
 {key:'X-Content-Type-Options',value:'nosniff'},
 {key:'Referrer-Policy',value:'no-referrer'},
 {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
 {key:'X-Frame-Options',value:'DENY'},
];
export default {poweredByHeader:false,async headers(){return [{source:'/((?!game-builds/).*)',headers},{source:'/game-builds/:path*',headers:headers.filter(h=>h.key!=='X-Frame-Options')}];}};
