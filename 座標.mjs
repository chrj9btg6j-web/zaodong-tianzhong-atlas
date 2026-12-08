export const EXTENT=[204400,2638850,209400,2643850];
export const ORIGIN=[206845,2641250];
export const RAD=Math.PI/180;
export function forward(lon,lat){
 const a=6378137,e2=.0066943800229,u=e2/(1-e2),k=.9999,d=lon-121*RAD;
 const s=Math.sin(lat),c=Math.cos(lat),t=Math.tan(lat)**2,q=u*c*c,N=a/Math.sqrt(1-e2*s*s),A=c*d;
 const M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*lat-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*lat)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*lat)-35*e2**3/3072*Math.sin(6*lat));
 return [250000+k*N*(A+(1-t+q)*A**3/6+(5-18*t+t*t+72*q-58*u)*A**5/120),k*(M+N*Math.tan(lat)*(A**2/2+(5-t+9*q+4*q*q)*A**4/24+(61-58*t+t*t+600*q-330*u)*A**6/720))];
}
export function inverse(e,n){let x=120.5768*RAD,y=23.876*RAD;for(let i=0;i<9;i++){const [p,q]=forward(x,y);x+=(e-p)/(6378137*Math.cos(y));y+=(n-q)/6336000;}return [x/RAD,y/RAD];}
export const corners=[[EXTENT[0],EXTENT[1]],[EXTENT[2],EXTENT[1]],[EXTENT[2],EXTENT[3]],[EXTENT[0],EXTENT[3]]].map(([x,y])=>inverse(x,y));
export const bbox=[Math.min(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[1]))];
export function ecefToLonLat([x,y,z]){const a=6378137,e2=.00669437999014,p=Math.hypot(x,y),lon=Math.atan2(y,x);let lat=Math.atan2(z,p*(1-e2));for(let i=0;i<9;i++){const N=a/Math.sqrt(1-e2*Math.sin(lat)**2);lat=Math.atan2(z+e2*N*Math.sin(lat),p)}const N=a/Math.sqrt(1-e2*Math.sin(lat)**2);return [lon/RAD,lat/RAD,p/Math.cos(lat)-N];}
export function inside(e,n,pad=0){return e>=EXTENT[0]-pad&&e<=EXTENT[2]+pad&&n>=EXTENT[1]-pad&&n<=EXTENT[3]+pad;}
