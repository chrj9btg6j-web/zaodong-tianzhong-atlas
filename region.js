'use strict';
(()=>{
const $=(id)=>document.getElementById(id), stage=document.querySelector('.stage'), side=document.querySelector('.side');
const categories={
 road:['道路',['road-names-hit','roads-major','roads-minor','roads-path']],
 resource:['資源',['poi-data','poi-vector','parks']],
 cafe:['咖啡店',['poi-data','poi-vector']],
 water:['水域',['water-lines','water-names-hit','water-fill']],
 transport:['交通',['poi-data','poi-vector','rail-lines']],
 zone:['土地利用',['zones','landcover','parks']]
};
const subs={minor:'地方道路',tertiary:'地區道路',secondary:'次要道路',primary:'主要道路',trunk:'快速道路',motorway:'高速公路',service:'出入道路',track:'農路或便道',path:'步道',rail:'鐵道',transit:'大眾運輸鐵道',railway:'車站',station:'車站',bus:'公車站',bicycle_rental:'公共自行車',bike:'公共自行車',cafe:'咖啡店',library:'圖書館',townhall:'公所',community_centre:'活動中心',parking:'停車設施',hospital:'醫療設施',school:'教育設施',post_office:'郵局',sports_centre:'運動設施',park:'公園',public:'公共資源',museum:'博物館',attraction:'景點',wood:'林地',grass:'草地',farmland:'農地',residential:'住宅地表',commercial:'商業地表',retail:'商業地表',industrial:'工業地表',wetland:'濕地',cemetery:'墓園',river:'河道',canal:'渠道',stream:'溪流',ditch:'排水溝',drain:'排水線',lake:'湖泊',pond:'池塘',water:'水面'};
const descriptions={
 road:'OpenStreetMap 的現行道路中心線。線寬依道路層級呈現，不代表實際寬度。',
 resource:'OpenStreetMap 登錄的公共設施或地區資源。',
 cafe:'OpenStreetMap 登錄為 café、名稱可辨為咖啡店的既有店家。',
 water:'OpenStreetMap 的既有水面或水系線位；不以顏色表示水深或水位。',
 transport:'OpenStreetMap 登錄的既有站點或鐵道路線。',
 zone:'OpenStreetMap 地表利用分類，非都市計畫土地使用分區。'
};
const bounds={
 city:[[120.5375,23.8400],[120.6161,23.9120]],
 local:[[120.5532,23.8570],[120.6004,23.8950]]
};
const maxBounds=[[120.510,23.814],[120.639,23.938]];
let area='city',active=null,mode='plan',selected=null,map,loaded=false,hadData=false;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const sourceRoot=new URL('./',location.href);
function status(txt){const n=$('map-message');n.textContent=txt;n.hidden=!txt;}
function fit(){
 if(!map||mode!=='plan')return;
 const m=stage.clientWidth<570;
 const p=m?{top:30,left:13,right:16,bottom:30}:{top:48,left:36,right:38,bottom:45};
 map.fitBounds(bounds[area],{padding:p,duration:reduce.matches?0:500,maxZoom:16.6,essential:false});
}
function fmt(p,f){
 const collection=(p.kind||'').toLowerCase();
 const cl=(p.subclass||p.class||'').toLowerCase();
 const check=(xs)=>xs.includes(collection)||xs.includes(cl)||xs.includes(p.class);
 if(f.layer.id==='poi-data'||f.layer.id==='poi-vector'){
  if(check(['cafe']))return 'cafe';
  if(check(['rail','railway','station','halt','bus','bus_stop','bicycle_rental','bike','public_transport','bus_station','subway']))return 'transport';
  return 'resource';
 }
 if(f.layer.id==='parks')return active==='resource'?'resource':'zone';
 return Object.keys(categories).find(k=>categories[k][1].includes(f.layer.id))||null;
}
function geoAnchor(geom,evt){
 if(geom?.type==='Point')return geom.coordinates;
 if(!['LineString','MultiLineString'].includes(geom?.type))return [evt.lngLat.lng,evt.lngLat.lat];
 const lines=geom.type==='LineString'?[geom.coordinates]:geom.coordinates;
 let best=[Infinity];
 for(const segments of lines)for(let i=1;i<segments.length;i++){
  const a=map.project(segments[i-1]),b=map.project(segments[i]),dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((evt.point.x-a.x)*dx+(evt.point.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  const pt=[a.x+t*dx,a.y+t*dy],d=(pt[0]-evt.point.x)**2+(pt[1]-evt.point.y)**2;
  if(d<best[0])best=[d,pt];
 }
 if(!best[1])return [evt.lngLat.lng,evt.lngLat.lat];
 const ll=map.unproject(best[1]);return [ll.lng,ll.lat];
}
function colorPositions(){
 for(const b of document.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(active===b.dataset.kind));
 $('city').setAttribute('aria-pressed',String(area==='city'));$('local').setAttribute('aria-pressed',String(area==='local'));
 $('plan').setAttribute('aria-pressed','true');
}
function updateLeader(){
 const path=$('leader').querySelector('path'), dot=$('leader').querySelector('circle'),rect=stage.getBoundingClientRect();
 if(!selected||mode!=='plan'||!map){path.removeAttribute('d');dot.removeAttribute('cx');dot.style.display='none';return;}
 const p=map.project(selected.anchor),w=rect.width,h=rect.height;
 if(p.x<0||p.x>w||p.y<0||p.y>h){path.removeAttribute('d');dot.style.display='none';return;}
 const box=$('readout').getBoundingClientRect(), mobile=matchMedia('(max-width:740px)').matches;
 const clamp=(x,l,u)=>Math.max(l,Math.min(u,x));
 let d;
 if(mobile){const tx=clamp((box.right+box.left)/2-rect.left,14,w-18), bend=Math.max(0,p.y-Math.min(32,p.y/2));d='M '+p.x+' '+p.y+' L '+p.x+' '+bend+' L '+tx+' 0';}
 else{const ty=clamp((box.top+box.bottom)/2-rect.top,14,h-18), bend=Math.min(75,p.x*.52);d='M '+p.x+' '+p.y+' H '+bend+' L 0 '+ty;}
 path.setAttribute('d',d);dot.style.display='';dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
}
function display(row){
 selected=row;
 $('readout').classList.toggle('selected',!!row);$('clear').hidden=!row;
 $('kind-label').textContent=row?categories[row.kind][0]:(active?categories[active][0]:'地圖解說');
 $('feature-title').hidden=!row;$('feature-link').hidden=!row;
 $('feature-title').textContent=row?.name||'';
 $('feature-description').textContent=row?[row.hint,descriptions[row.kind]].filter(Boolean).join('。'):(active?'點選地圖上的'+categories[active][0]+'查看資料。':'點選地圖上的線、點或色塊，查看單筆資訊。');
 if(row){
  const coords=row.anchor, osmid=row.properties.osm_id, osmt=row.properties.osm_type;
  $('feature-link').href=osmid&&['node','way','relation'].includes(osmt)?
   'https://www.openstreetmap.org/'+osmt+'/'+encodeURIComponent(osmid):
   'https://www.openstreetmap.org/?mlat='+coords[1].toFixed(6)+'&mlon='+coords[0].toFixed(6)+'#map=17/'+coords[1].toFixed(6)+'/'+coords[0].toFixed(6);
 }
 requestAnimationFrame(updateLeader);
}
function setFilter(k){
 active=active===k?null:k;colorPositions();display(null);
 if(!loaded)return;
 // Keep the map legible while emphasizing only the selected family.
 for(const [layer,property,regular,faded] of [
  ['zones','fill-opacity',.63,.25],['landcover','fill-opacity',.60,.30],['parks','fill-opacity',.63,.30],
  ['water-fill','fill-opacity',1,.43],['water-lines','line-opacity',1,.47],
  ['roads-major','line-opacity',1,.70],['roads-minor','line-opacity',1,.65],['roads-path','line-opacity',.95,.64],['rail-lines','line-opacity',1,.52],['rail-ties','line-opacity',1,.45],
  ['poi-data','circle-opacity',1,.62],['poi-vector','circle-opacity',1,.62]
 ])if(map.getLayer(layer))map.setPaintProperty(layer,property,active&&!categories[active][1].includes(layer)&&!(active==='transport'&&layer==='rail-ties')?faded:regular);
 for(const name of ['poi-data','poi-vector'])if(map.getLayer(name)){
  const layer=map.getLayer(name), base=name==='poi-data'?null:rawFilters[name];
  const property=name==='poi-data'?'kind':'subclass';
  const subset=active==='cafe'?['cafe']:active==='transport'?['rail','railway','station','halt','bus','bus_stop','bicycle_rental','bike','public_transport','bus_station','subway']:active==='resource'?['public','park','library','townhall','community_centre','parking','hospital','police','fire_station','post','post_office','sports_centre','viewpoint','museum','attraction']:null;
  const selector=subset?['any',['in',['get',property],['literal',subset]],['in',['get','class'],['literal',subset]]]:name==='poi-data'?['in',['get','kind'],['literal',['cafe','rail']]]:null;
  map.setFilter(name,base&&selector?['all',base,selector]:base||selector||null);
 }
}
function choose(evt){
 if(!loaded)return;
 const box=[[evt.point.x-9,evt.point.y-9],[evt.point.x+9,evt.point.y+9]];
 const validLayers=[...new Set(Object.values(categories).flatMap(x=>x[1]))].filter(id=>map.getLayer(id));
 const results=map.queryRenderedFeatures(box,{layers:validLayers}).map((f)=>{
  const p=f.properties||{}, kind=fmt(p,f), name=p['name:zh-Hant']||p['name:zh']||p.name||p['name:latin']||p.ref||null;
  return {f,p,kind,name};
 }).filter(a=>a.kind&&(!active||a.kind===active));
 const preference={cafe:10,resource:8,transport:7,water:5,road:4,zone:2};
 const strength={'poi-data':5,'poi-vector':4,'road-names-hit':3,'water-names-hit':2,'water-lines':1};
 results.sort((a,b)=>((preference[b.kind]||0)+(strength[b.f.layer.id]||0)+(b.name?1:0))-((preference[a.kind]||0)+(strength[a.f.layer.id]||0)+(a.name?1:0)));
 const item=results[0];if(!item){display(null);return;}
 const {f,p,kind,name}=item, cl=p.subclass||p.class||p.kind||'';
 const hint=subs[cl]||subs[p.class]||categories[kind][0];
 display({kind,name:name||hint,hint:p.ref&&p.ref!==name?'路線 '+p.ref:null,anchor:geoAnchor(f.geometry,evt),properties:p});
}
const rawFilters={};
async function init(){
 try{
  const style=await fetch(new URL('region-style.json',sourceRoot)).then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
  style.sources.osm.tiles=style.sources.osm.tiles.map(u=>decodeURI(new URL(u,sourceRoot).href));
  const geo=await fetch(new URL('public-pois.geojson',sourceRoot)).then(r=>r.ok?r.json():null).catch(()=>null);
  if(geo?.type==='FeatureCollection'&&geo.features?.length){
    style.layers=style.layers.filter(l=>l.id!=='poi-vector');
    style.sources.points={type:'geojson',data:geo};
    style.layers.push({id:'poi-data',type:'circle',source:'points',minzoom:11,filter:['in',['get','kind'],['literal',['cafe','rail']]],paint:{'circle-radius':['interpolate',['linear'],['zoom'],12,3.3,15,5,19,7.5],'circle-color':['match',['get','kind'],'cafe','#bf5528','bus','#945f4c','rail','#945f4c','bike','#945f4c','#657453'],'circle-stroke-color':'#fffdf6','circle-stroke-width':1.25}});
  }
  for(const l of style.layers)if(l.id.startsWith('poi-'))rawFilters[l.id]=l.filter;
  map=new maplibregl.Map({container:'base-map',style,center:[120.5768,23.876],zoom:12.3,minZoom:11,maxZoom:19,maxBounds,attributionControl:false,renderWorldCopies:false,dragRotate:false,pitchWithRotate:false,maxPitch:0});
  window.ZAODONG_MAP=map;
  map.addControl(new maplibregl.ScaleControl({maxWidth:98,unit:'metric'}),'bottom-left');
  map.once('load',()=>{loaded=true;status('');fit();});
  map.on('sourcedata',e=>{if(e.sourceId==='osm'&&e.tile?.state==='loaded'){hadData=true;status('');}});
  map.on('error',e=>{if(!loaded&&!hadData)status('地圖未能載入，請重新整理。'); console.warn(e.error?.message||e);});
  map.on('move',updateLeader);
  map.on('click',choose);
  const obs=new ResizeObserver(()=>{if(mode==='plan'){map.resize();updateLeader();}});obs.observe(stage);
  window.ZAODONG_ATLAS={map,selection:()=>selected,bounds,mode:()=>mode,area:()=>area};
 }catch(error){status('地圖未能載入，請重新整理。');console.error(error);}
}
for(const k of Object.keys(bounds))$(k).onclick=()=>{area=k;display(null);colorPositions();fit();};
$('zoom-in').onclick=()=>map?.zoomIn({duration:reduce.matches?0:220});
$('zoom-out').onclick=()=>map?.zoomOut({duration:reduce.matches?0:220});
$('fit').onclick=()=>fit();
$('clear').onclick=()=>display(null);
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>setFilter(b.dataset.kind));
init();
})();

