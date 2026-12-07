'use strict';
(()=>{
const $=(id)=>document.getElementById(id), stage=document.querySelector('.stage');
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
let area='city',selected=null,map,loaded=false,hadData=false,legendKey='';
const live=new Set(['road','cafe','water','transport','zone']);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const sourceRoot=new URL('./',location.href);
function status(txt){const n=$('map-message');n.textContent=txt;n.hidden=!txt;}
function fit(){
 if(!map)return;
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
 if(f.layer.id==='parks')return live.has('zone')?'zone':'resource';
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
 for(const b of document.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(live.has(b.dataset.kind)));
 $('city').setAttribute('aria-pressed',String(area==='city'));$('local').setAttribute('aria-pressed',String(area==='local'));
}
function shutMenus(){for(const d of [ $('layers-menu'), $('sources') ])d.open=false;}
function updateLegend(){
 if(!loaded)return;
 const legend=$('live-legend'), has=new Set();
 const ids=[...new Set(Object.values(categories).flatMap(g=>g[1]))].filter(id=>map.getLayer(id)&&!id.endsWith('-hit')&&map.getLayoutProperty(id,'visibility')!=='none');
 if(ids.length)for(const f of map.queryRenderedFeatures({layers:ids})){
  const k=fmt(f.properties||{},f);
  if(k&&live.has(k))has.add(k);
 }
 const rows=Object.keys(categories).filter(k=>has.has(k)),key=rows.join('|');
 legend.hidden=!rows.length;
 if(legendKey===key)return;
 legendKey=key;
 legend.replaceChildren(...rows.map(k=>{
  const row=document.createElement('span');row.className='legend-item';row.dataset.kind=k;row.setAttribute('role','listitem');
  const sw=document.createElement('i');sw.className='legend-swatch';sw.setAttribute('aria-hidden','true');
  row.append(sw,document.createTextNode(categories[k][0]));return row;
 }));
}
function updateLeader(){
 const path=$('leader').querySelector('path'),dot=$('leader').querySelector('circle'),card=$('readout'),w=stage.clientWidth,h=stage.clientHeight;
 if(!selected||!map){path.removeAttribute('d');dot.style.display='none';card.hidden=true;return;}
 const p=map.project(selected.anchor), off=p.x<0||p.x>w||p.y<0||p.y>h;
 if(off){path.removeAttribute('d');dot.style.display='none';card.hidden=true;return;}
 card.hidden=false;
 const margin=w<550?9:16, navReserve=p.y>h-145?41:0;
 const cw=card.offsetWidth,ch=card.offsetHeight;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 let x,y,ex,ey;
 if(w>520&&p.x+cw+65<=w-navReserve){
  x=clamp(p.x+58,margin,w-cw-margin-navReserve);y=clamp(p.y-45,59,h-ch-29);ex=x;ey=y+Math.min(22,ch/2);
 }else if(w>520&&p.x>cw+75){
  x=clamp(p.x-cw-58,margin,w-cw-margin-navReserve);y=clamp(p.y-45,59,h-ch-29);ex=x+cw;ey=y+Math.min(22,ch/2);
 }else{
  x=clamp(p.x-cw*.45,margin,w-cw-margin);
  const above=p.y>ch+94;
  y=clamp(above?p.y-ch-37:p.y+36,57,h-ch-140);
  ex=clamp(p.x,x+13,x+cw-13);ey=above?y+ch:y;
 }
 card.style.left=x+'px';card.style.top=y+'px';
 const bend=(p.x+ex)*.5;
 const d=Math.abs(p.x-ex)>28?'M '+p.x+' '+p.y+' H '+bend+' L '+ex+' '+ey:'M '+p.x+' '+p.y+' L '+ex+' '+ey;
 path.setAttribute('d',d);dot.style.display='';dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
}
function display(row){
 selected=row;
 $('readout').hidden=!row;
 if(row){
  $('kind-label').textContent=categories[row.kind][0];
  $('feature-title').textContent=row.name;
  $('feature-description').textContent=[row.hint,descriptions[row.kind]].filter(Boolean).join('。');
  const coords=row.anchor,osmid=row.properties.osm_id,osmt=row.properties.osm_type;
  $('feature-link').href=osmid&&['node','way','relation'].includes(osmt)?
   'https://www.openstreetmap.org/'+osmt+'/'+encodeURIComponent(osmid):
   'https://www.openstreetmap.org/?mlat='+coords[1].toFixed(6)+'&mlon='+coords[0].toFixed(6)+'#map=17/'+coords[1].toFixed(6)+'/'+coords[0].toFixed(6);
 }
 updateLeader();
}
function syncLayers(){
 if(!loaded)return;
 const layers={road:['roads-path','roads-casing','roads-minor','roads-major-casing','roads-major','road-names-hit'],
 water:['water-fill','water-lines','water-names-hit'],transport:['rail-lines','rail-ties'],zone:['zones','landcover']};
 const visible=(id,on)=>{if(map.getLayer(id))map.setLayoutProperty(id,'visibility',on?'visible':'none');};
 for(const [k,ids] of Object.entries(layers))for(const id of ids)visible(id,live.has(k));
 visible('parks',live.has('zone')||live.has('resource'));
 const types=[...(live.has('cafe')?['cafe']:[]),...(live.has('transport')?['rail','bus','bike']:[]),...(live.has('resource')?['park','public']:[])];
 if(map.getLayer('poi-data')){
  visible('poi-data',types.length!==0);
  map.setFilter('poi-data',['all',['in',['get','kind'],['literal',types]],
    ['any',['in',['get','kind'],['literal',['cafe','rail']]],['>=',['zoom'],12.2]]]);
 }
 if(map.getLayer('poi-vector')){
  visible('poi-vector',types.length!==0);
 }
 updateLegend();
}
function setFilter(k){
 if(live.has(k))live.delete(k);else live.add(k);
 if(selected?.kind===k&&!live.has(k))display(null);
 colorPositions();syncLayers();
}
function choose(evt){
 if(!loaded)return;
 shutMenus();
 const box=[[evt.point.x-9,evt.point.y-9],[evt.point.x+9,evt.point.y+9]];
 const validLayers=[...new Set(Object.values(categories).flatMap(x=>x[1]))].filter(id=>map.getLayer(id));
 const results=map.queryRenderedFeatures(box,{layers:validLayers}).map((f)=>{
  const p=f.properties||{}, kind=fmt(p,f), name=p['name:zh-Hant']||p['name:zh']||p.name||p['name:latin']||p.ref||null;
  return {f,p,kind,name};
 }).filter(a=>a.kind&&live.has(a.kind));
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
  map.once('load',()=>{loaded=true;status('');syncLayers();fit();});
  map.on('sourcedata',e=>{if(e.sourceId==='osm'&&e.tile?.state==='loaded'){hadData=true;status('');}});
  map.on('error',e=>{if(!loaded&&!hadData)status('地圖未能載入，請重新整理。'); console.warn(e.error?.message||e);});
  map.on('move',updateLeader);
  map.on('moveend',updateLegend);map.on('idle',updateLegend);
  map.on('click',choose);
  const obs=new ResizeObserver(()=>{map.resize();updateLeader();updateLegend();});obs.observe(stage);
  window.ZAODONG_ATLAS={map,selection:()=>selected,bounds,mode:()=>'plan',area:()=>area,visible:()=>[...live]};
 }catch(error){status('地圖未能載入，請重新整理。');console.error(error);}
}
for(const k of Object.keys(bounds))$(k).onclick=()=>{area=k;display(null);shutMenus();colorPositions();fit();};
$('zoom-in').onclick=()=>map?.zoomIn({duration:reduce.matches?0:220});
$('zoom-out').onclick=()=>map?.zoomOut({duration:reduce.matches?0:220});
$('fit').onclick=()=>fit();
$('clear').onclick=()=>display(null);
for(const id of ['layers-menu','sources'])$(id).addEventListener('toggle',()=>{if($(id).open)$(id==='sources'?'layers-menu':'sources').open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){shutMenus();display(null);}});
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>setFilter(b.dataset.kind));
init();
})();

