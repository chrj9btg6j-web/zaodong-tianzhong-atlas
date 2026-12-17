(()=>{"use strict";
const fov=1.02, pitchMax=1.33;
window.zaoPanorama=(canvas,url,status)=>{
let gl,frame=0,yaw=0,pitch=0,down=null,ready=false,tex;
try{gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'})}catch{}
if(!gl){status.textContent='此裝置無法啟動可拖動全景。';return null}
const shader=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
try{
let v=shader(gl.VERTEX_SHADER,'attribute vec2 a; varying vec2 p; void main(){p=a;gl_Position=vec4(a,0.,1.);}'),f=shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec2 p; uniform sampler2D t; uniform vec4 cam; void main(){vec3 q=normalize(vec3(p.x*cam.z,p.y*cam.w,1.));float cp=cos(cam.y),sp=sin(cam.y); q=vec3(q.x,q.y*cp+q.z*sp,q.z*cp-q.y*sp);float u=fract(.5+atan(q.x,q.z)/6.2831853+cam.x/6.2831853);float y=.5-asin(clamp(q.y,-1.,1.))/3.14159265;gl_FragColor=texture2D(t,vec2(u,y));}'),program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let attr=gl.getAttribLocation(program,'a'),cam=gl.getUniformLocation(program,'cam'),b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
const draw=()=>{frame=0;if(!ready||!canvas.clientWidth||!canvas.clientHeight)return;const scale=Math.min(devicePixelRatio||1,1.5,1250/canvas.clientWidth);let w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);const s=Math.tan(fov*.5);gl.uniform4f(cam,yaw,pitch,s*w/h,s);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
const render=()=>{if(!frame)frame=requestAnimationFrame(draw)};
const look=(x,y)=>{yaw=(yaw+x)%(2*Math.PI);pitch=Math.max(-pitchMax,Math.min(pitchMax,pitch+y));render()};
canvas.addEventListener('pointerdown',e=>{down={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(down?.id!==e.pointerId)return;look((down.x-e.clientX)*.008,(e.clientY-down.y)*.008);down.x=e.clientX;down.y=e.clientY});
for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,()=>{down=null});
canvas.addEventListener('keydown',e=>{const d={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,.18],ArrowDown:[0,-.18]}[e.key];if(d){e.preventDefault();look(...d)}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;status.textContent='全景已暫停，重新整理可重啟。'});
if(window.ResizeObserver)new ResizeObserver(render).observe(canvas);else window.addEventListener('resize',render);
const img=new Image();img.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);ready=gl.getError()===gl.NO_ERROR;status.textContent=ready?'拖動可環視；也可用方向鍵。':'全景未能載入。';render()};img.onerror=()=>{status.textContent='全景圖片未能載入。'};img.src=url;
return {look,render,reset:()=>{yaw=0;pitch=0;render()}};
}catch{status.textContent='此裝置無法啟動可拖動全景。';return null}
};
})();
