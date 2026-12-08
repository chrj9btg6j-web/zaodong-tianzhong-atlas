// Only the main concourse component is replaced; the same source ID also contains a platform roof.
export function replaceStationConcourse(feature,outline){
 if(feature.props?.BUILD_ID!=='1X2FC63MB5')return feature;
 const a=outline[0],u=outline[1].map((v,i)=>v-a[i]),v=outline[3].map((v,i)=>v-a[i]),det=u[0]*v[1]-u[1]*v[0];
 const inside=(x,y)=>{const dx=x-a[0],dy=y-a[1],s=(dx*v[1]-dy*v[0])/det,t=(u[0]*dy-u[1]*dx)/det;return s>=-.025&&s<=1.025&&t>=-.025&&t<=1.025};
 const indices=[];for(let i=0;i<feature.indices.length;i+=3){const tri=feature.indices.slice(i,i+3),x=tri.reduce((s,j)=>s+feature.vertices[j*4]/3,0),y=tri.reduce((s,j)=>s+feature.vertices[j*4+1]/3,0);if(!inside(x,y))indices.push(...tri);}
 return {...feature,indices};
}
