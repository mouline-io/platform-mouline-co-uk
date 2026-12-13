// Cutaway of the shared Platform. Dimensions are in model units, with Y up.
import * as T from './three.js';

export function mount(canvas) {
  const pi = Math.PI, v = (...a)=>new T.Vector3(...a);
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(23,1,.25,130);
  const V = new T.Vector3();
  // Linear HDR studio panorama. The narrow vertical windows define the metal edges.
  const map = new Float32Array(512*256*4);
  for (let j=0;j<256;j++) for(let i=0;i<512;i++){
    const u=i/512,y=j/256;
    let power=.07+.16*y;
    for (const [x,h,w,d,f] of [[.62,.55,.055,.205,3.8],[.09,.66,.1,.275,3.8],[.42,.55,.019,.38,5],[.51,.49,.028,.31,2],[.69,.71,.123,.15,2.8],[.87,.54,.016,.28,7],[.65,.93,.57,.068,2.5],[.225,.21,.21,.045,1.6]]){
      if (Math.abs(u-x)<w && Math.abs(y-h)<d) power+=f;
    }
    const bounce = (u>.62&&u<.77&&y>.29&&y<.44) ? .48:0;
    map.set([power+bounce,power*.976,power*.945,1],4*(i+j*512));
  }
  const env = new T.DataTexture(map,512,256,T.RGBAFormat,T.FloatType);
  env.mapping=T.EquirectangularReflectionMapping; env.needsUpdate=true;
  scene.environment=env;
  scene.environmentIntensity=.405;
  const key = new T.DirectionalLight(0xfff1df,2.95);
  key.position.set(-5,10,4);key.target.position.set(0,2,0);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.2,far:32});
  key.shadow.normalBias=.012; key.shadow.bias=-.00012;
  const side=new T.DirectionalLight(0xd7e9ff,1.15);
  side.position.set(2,6,-5);
  scene.add(key,key.target,side,new T.HemisphereLight(0xfffdfa,0xb99c80,.175));

  const mat=(color,roughness=.47,metalness=.06,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
  const ivory=mat(0xe7dfcc),white=mat(0xfaf5e7),putty=mat(0xc3bfae),shadow=mat(0x22201d),
    black=mat(0x15191a,.47,.24),steel=mat(0xa9acac,.32,.9),chrome=mat(0xe6e5de,.21,.97),
    brass=mat(0xd19954,.36,.88),rubber=mat(0x202122,.66),red=mat(0xe53211,.255,.18),
    heat=mat(0xd73211,.31,.18),pine=mat(0x23504a,.42,.26),pcb=mat(0x18433c,.65,.11),
    inside=mat(0x414447,.48,.72),tape=mat(0x602b1b,.37,.32);
  const material=(color,intensity=1)=>mat(color,.25,.2,{emissive:color,emissiveIntensity:intensity});
  const glowing=[0x19c194,0xf87b07,0xe11700].map(c=>material(c,.71));
  const transparentPlane=new T.PlaneGeometry(1,1);
  function object(parent,geometry,material,x=0,y=0,z=0){
    const item=new T.Mesh(geometry,material);
    item.position.set(x,y,z);item.castShadow=!material.transparent;item.receiveShadow=true;
    parent.add(item);return item;
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const unit=new T.BoxGeometry();
  const shapes=new Map();
  function box(g,m,x,y,z,w,h,d,r=0){
    if(!r){
      const part=object(g,unit,m,x,y,z);part.scale.set(w,h,d);return part;
    }
    const id=[w,h,d,r].join('/');
    if(!shapes.has(id)) shapes.set(id,new T.RoundedBoxGeometry(w,h,d,r>.06?2:1,r));
    return object(g,shapes.get(id),m,x,y,z);
  }
  function cylinder(g,m,x,y,z,r,h,axis='y',n=24){
    if(!shapes.has(n)) shapes.set(n,new T.CylinderGeometry(1,1,1,n));
    const part=object(g,shapes.get(n),m,x,y,z);
    part.scale.set(r,h,r);
    if(axis==='x')part.rotation.z=pi/2;
    if(axis==='z')part.rotation.x=pi/2;
    return part;
  }
  function cable(g,m,r,path){
    const pts=path.map(t=>v(...t));
    return object(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),32,r,9,false),m);
  }
  function paint(w,h,draw){
    const img=document.createElement('canvas');
    img.width=w;img.height=h;draw(img.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(img);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    return tex;
  }
  function decal(g,x,y,z,w,h,text,color='#272727',font='bold 76px Arial',side='front'){
    const map=paint(Math.ceil(112*w/h),112,(ctx,W,H)=>{
      ctx.fillStyle=color;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,W/2,H*.545,W-2);
    });
    const sheet=object(g,transparentPlane,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}),x,y,z);
    sheet.scale.set(w,h,1);
    if(side==='top')sheet.rotation.x=-pi/2;
    if(side==='side')sheet.rotation.y=pi/2;
    return sheet;
  }
  const fade=paint(128,128,c=>{
    const a=c.createRadialGradient(64,64,2,64,64,64);
    a.addColorStop(0,'#fff');a.addColorStop(.56,'#ffffff96');a.addColorStop(1,'#ffffff00');c.fillStyle=a;c.fillRect(0,0,128,128);
  });
  const bufferSize=new T.Vector2();
  function anchoring(g,x,y,z,w,d,opacity){
    const p=object(g,transparentPlane,new T.MeshBasicMaterial({map:fade,color:0x221a11,transparent:true,opacity,depthWrite:false}),x,y,z);
    p.rotation.x=-pi/2;p.scale.set(w,d,1);
    p.material.onBeforeCompile = shader=>{
      shader.uniforms.bufferSize={value:bufferSize};
      shader.fragmentShader='uniform vec2 bufferSize;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 coord=gl_FragCoord.xy/bufferSize;
        vec2 edge=min(coord,1.-coord);
        diffuseColor.a *= smoothstep(0.,.105,min(edge.x,edge.y));
        #include <opaque_fragment>
      `);
    };
    return p;
  }
  const ground=object(scene,new T.PlaneGeometry(42,42),new T.ShadowMaterial({opacity:0,depthWrite:false}),0,-.006,0);
  ground.rotation.x=-pi/2;
  anchoring(scene,0,.001,0,12.85,6.3,.45);
  anchoring(scene,.6,.002,-.26,13.35,7.13,.19);
  function bolt(g,x,y,z,axis='z'){
    cylinder(g,inside,x,y,z,.067,.023,axis,12);
    if(axis==='z'){
      cylinder(g,steel,x,y,z+.014,.052,.022,axis,12);
      box(g,black,x,y,z+.026,.076,.015,.004).rotation.z=.52;
    }
  }
  function vents(g,x,y,z,n,step,w,h,axis='z'){
    for(let i=0;i<n;i++){
      if(axis==='z') box(g,shadow,x+(i-(n-1)/2)*step,y,z,w,h,.018);
      if(axis==='x') box(g,shadow,x,y,z+(i-(n-1)/2)*step,.018,h,w);
      if(axis==='y') box(g,shadow,x+(i-(n-1)/2)*step,y,z,w,.015,h);
    }
  }
  const frame=group(scene),base=group(frame),spine=group(frame),upper=group(frame),rack=group(frame);
  const stations=[],channels=[],records=[],hubs=[],lamps=[],leads=[],cards=[],rails=[],carries=[],flags=[];
  const positions=[-2.94,-.98,.98,2.94];
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
  const software=info&&/swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  // The audit bed and the fixed guide rails.
  for (const sign of [-1,1]) for(const end of [-1,1]){
    const x=sign*3.98,z=end*1.51;
    cylinder(base,rubber,x,.15,z,.36,.30);
    cylinder(base,chrome,x,.285,z,.336,.07);
    anchoring(base,x,.01,z,1.48,1.15,.68);
    rails.push(cylinder(spine,chrome,x,2.32,z,.136,2.66));
    for(const y of [1.39,3.09]){
      cylinder(y>2?upper:base,black,x,y,z,.224,.23);
      cylinder(y>2?upper:base,steel,x,y+.012,z,.238,.111);
    }
  }
  box(base,black,0,.346,0,8.9,.18,4.08,.073);
  box(base,ivory,0,.842,0,9.02,.92,4.16,.122);
  box(base,steel,0,1.31,0,8.91,.082,4.02,.035);
  box(base,black,0,1.374,0,8.4,.067,3.39,.023);
  box(base,inside,0,.853,2.075,8.07,.604,.053,.025);
  for(const x of [-4.245,4.245])for(const y of [.596,1.076])bolt(base,x,y,2.081);
  vents(base,4.508,.85,.62,12,.174,.077,.53,'x');
  // Main control plane, carried on the steel columns.
  box(upper,shadow,0,3.192,0,8.92,.194,4.062,.048);
  box(upper,ivory,0,3.667,0,9.02,.843,4.19,.126);
  box(upper,putty,0,4.074,-.032,8.66,.038,3.75,.016);
  box(upper,red,-1.907,3.678,2.098,4.67,.725,.164,.072);
  decal(upper,-2.51,3.679,2.186,2.974,.66,'Platform','#fff7ed','bold 93px Arial');
  for(let k=0;k<4;k++)box(upper,white,-.337+k*.173,3.68,2.19,.09,.442,.041,.016).rotation.z=-.351;
  decal(upper,1.645,3.687,2.103,1.88,.306,'M O U L I N E','#3e3c34','bold 72px monospace');
  vents(upper,3.405,3.68,2.095,11,.117,.048,.424);
  vents(upper,4.505,3.67,.22,15,.157,.067,.431,'x');
  for(const x of [-4.16,4.16])for(const z of [-1.527,1.527])bolt(upper,x,4.102,z,'y');
  // Hinged service space at the back, and two flexible bus cables.
  box(rack,inside,0,2.23,-1.67,7.66,1.64,.22,.065);
  for (const sign of [-1,1]){
    const x=sign*4.5;
    for(const [j,m] of [red,black].entries()){
      const z=-.68-j*.65;
      for(const y of [.825,3.65]){
        cylinder(y>2?upper:base,inside,x,y,z,.253,.15,'x',8);
        cylinder(y>2?upper:base,chrome,x+sign*.14,y,z,.202,.154,'x');
        cylinder(y>2?upper:base,black,x+sign*.303,y,z,.139,.246,'x');
        for(let k=0;k<4;k++)cylinder(y>2?upper:base,rubber,x+sign*(.24+k*.056),y,z,.167-k*.012,.032,'x');
      }
      leads.push(cable(group(frame),m,.098,[[x+sign*.34,.825,z],[x+sign*.82,.98,z],[x+sign*(.95+j*.14),2.24,z],[x+sign*.82,3.5,z],[x+sign*.34,3.65,z]]));
    }
  }
  function reel(g,x,y,z,i){
    const spindle=group(g,x,y,z);hubs.push(spindle);
    cylinder(spindle,tape,0,0,0,.298,.079,'z',32);
    cylinder(spindle,steel,0,0,.052,.32,.032,'z',32);
    cylinder(spindle,chrome,0,0,.077,.131,.05,'z');
    cylinder(spindle,inside,0,0,.11,.078,.036,'z',8);
    for(let k=0;k<6;k++){
      const a=k*pi/3+i;
      cylinder(spindle,shadow,Math.cos(a)*.223,Math.sin(a)*.223,.071,.061,.009,'z',10);
    }
  }
  for(let i=0;i<4;i++){
    const x=positions[i],g=group(upper,x,4.103,-.025);
    stations.push(g);
    // Four independent agent bays with reel drives and terminal screens.
    anchoring(upper,x,4.099,0,3.28,4.12,.71);
    box(g,shadow,0,.106,-.05,1.697,.223,2.704,.048);
    box(g,i===0?white:ivory,0,1.05,-.305,1.818,1.961,2.433,.084);
    box(g,inside,0,1.174,.918,1.59,1.337,.036,.016);
    box(g,black,0,1.183,.939,1.495,1.203,.014);
    if(i===0){
      reel(g,-.353,1.382,1.006,i);reel(g,.353,1.382,1.006,i+1);
      for(const p of [-.243,.243])cylinder(g,chrome,p,.768,.994,.074,.107,'z',16);
      cable(g,tape,.018,[[-.64,1.35,1.05],[-.313,.744,1.05],[0,.695,1.05],[.311,.744,1.05],[.64,1.35,1.05]]);
    }else{
      box(g,mat(0x102a25,.18,.18),0,1.189,.958,1.34,.987,.047,.022);
      const programs=[[],['> gh pr create','  --draft','','  billing / fix','  + 12   - 04','','  DRAFT PR'],['  TESTS   864','  + + + + + +','  + + + + + +','  + + + + + +','  18 PASSED'],['  REQUEST 04','','  MONTHLY CAP','  100% USED','  ==========','','  STOPPED']];
      for(let k=0;k<7;k++){
        const text=programs[i][k];
        if(text)decal(g,0,1.545-k*.119,.987,1.174,.126,text,k===6?'#ffb76e':'#91d3af','bold 96px monospace');
      }
    }
    box(g,ivory,0,.326,1.051,1.813,.536,.752,.066);
    box(g,shadow,0,.595,1.16,1.507,.054,.376,.024);
    for(let k=0;k<8;k++)box(g,k===6&&i===0?heat:k===7?steel:putty,-.578+k*.164,.66,1.187,.13,.085,.203,.021);
    decal(g,0,.323,1.433,1.545,.365,['Nova','Claude Code','Codex','Your agent'][i],'#282725','bold 76px Arial');
    vents(g,0,2.032,-.482,10,.141,.066,1.32,'y');
    vents(g,.91,1.565,-.4,13,.126,.041,.365,'x');
    vents(g,.91,.513,-.4,13,.126,.041,.365,'x');
    for (const z of [-1.33,.59]) for(const y of [.282,1.824])bolt(g,.91,y,z,'x');
    if(i===3)decal(g,.917,1.049,-.336,1.122,.154,'SYS  /  04','#4f4b3f','bold 76px monospace','side');
    if(!i)box(g,heat,0,.059,1.315,1.48,.073,.043);

    for(const o of [-.54,.54]){
      cylinder(g,steel,o,.756,-1.56,.143,.163,'z');
      cable(g,o<0?rubber:inside,.056,[[o,.756,-1.582],[o,.51,-1.856],[o*.64,.16,-1.835],[o*.61,0,-1.68]]);
    }
    // Sliding policy carriers with a mechanical stop and a private token contact.
    const h=group(frame,x,1.422,-.238);channels.push(h);
    box(h,steel,0,.071,0,1.743,.13,3.126,.041);
    box(h,pcb,0,.165,0,1.625,.08,2.899,.014);
    for(const p of [-.66,.66]){
      box(h,steel,p,.629,-.197,.152,.899,2.311,.028);
      box(h,black,p,.956,-.165,.165,.129,2.17,.026);
      for(let k=0;k<8;k++)box(h,chrome,p,.923,-1.029+k*.239,.202,.65,.054);
    }
    box(h,inside,0,.56,-.32,.92,.7,1.649,.044);
    for(let j=0;j<6;j++)box(h,brass,-.354+j*.142,.987,-.322,.062,.153,1.46,.019);
    box(h,black,0,.625,1.099,1.665,.952,.621,.063);
    box(h,inside,0,.639,1.416,1.61,.839,.066,.032);
    box(h,black,-.248,.655,1.459,.848,.591,.048,.021);
    for(let k=0;k<5;k++)box(h,brass,-.552+k*.152,.648,1.496,.051,.36,.069);
    const latch=box(group(h),i===0?red:steel,-.24,.747,1.585,.893,.341,.166,.045);
    const chip=group(h,0,.992,-.396);
    cards.push(chip);
    for (const dir of [-1,1]){
      for(const dz of [-.212,.212]){
        cylinder(chip,steel,dir*.32,-.335,dz,.062,.708);
        cylinder(h,inside,dir*.32,1.005,dz-.396,.082,.108);
      }
      box(h,steel,dir*.862,.183,0,.069,.164,3.09,.024);
      box(h,black,dir*.862,.19,0,.072,.045,3.08);
      box(base,inside,x+dir*.88,1.469,-.04,.05,.159,3.631,.02);
    }
    box(chip,black,0,.035,0,.918,.076,.826,.028);
    box(chip,brass,0,.08,0,.726,.046,.664,.023);
    const indicator = box(group(chip),inside,0,.111,0,.604,.033,.515,.014);
    flags.push(indicator);
    decal(chip,0,.131,0,.521,.174,'1 CALL','#fff9ef','bold 92px monospace','top');
    for(let j=0;j<5;j++)for(const dir of [-1,1])box(chip,chrome,dir*.491,.036,-.31+j*.155,.099,.034,.069);
    for(const dir of [-1,1])bolt(h,dir*.715,.683,1.455);
    const plate=group(h,0,.352,1.555);
    decal(plate,-.24,0,0,.82,.15,['01 / FIN','02 / ENG','03 / QA','04 / CX'][i],'#efebdb','bold 84px monospace');
    const links=group(frame,x,2.09,-.61);
    carries.push(links);
    for(const dx of [-.5,.5]){
      cylinder(links,chrome,dx,.485,0,.078,1.246);
      cylinder(links,brass,dx,.534,0,.131,.422);
    }
    for(let k=0;k<6;k++){
      box(h,brass,0,.757,-.924+k*.198,1.026,.052,.044);
    }
    if(i===0){
      for(const sign of [-1,1]) {
        box(base,steel,x+sign*.868,1.42,1.088,.046,.119,1.823);
        box(base,inside,x+sign*.862,1.431,1.93,.075,.115,.097);
      }
    }
    const strip=box(group(h),glowing[0],0,.152,1.57,1.37,.042,.022);
    box(h,black,.488,.653,1.464,.279,.476,.09,.036);
    const light=object(group(h),unit,glowing[[1,1,0,2][i]],.488,.652,1.528);
    light.scale.set(.161,.313,.062);
    strip.material=light.material;
    lamps.push({latch,light,strip});
    // Append-only record slots.
    const record=group(base,x,.839,2.112);records.push(record);
    box(record,ivory,0,0,0,1.868,.485,.085,.026);
    box(record,shadow,0,.094,.055,1.582,.088,.031,.014);
    decal(record,0,-.104,.046,1.59,.274,['JIRA','GITHUB','GITLAB','ANTHROPIC'][i],'#403932','bold 86px monospace');
  }
  // Feed a continuous paper record over the lip of the rotating drum.
  const receiptMap=paint(384,650,()=>{});
  const page=new T.PlaneGeometry(1.379,1,1,44);
  const slip=object(frame,page,mat(0xfff8e0,.79,0,{map:receiptMap,side:T.DoubleSide}),positions[0],.931,2.171);
  slip.frustumCulled=false;
  function stamp(result){
    const c=receiptMap.image.getContext('2d');
    c.fillStyle='#fffef6';c.fillRect(0,0,384,650);
    c.fillStyle='#151412';c.font='bold 41px monospace';
    c.fillText('AUDIT  #9811',32,65);
    c.font='bold 31px monospace';
    ['NOVA  /  JIRA','FIN-412','MAYA CHEN','TICKET.CLOSE'].forEach((label,i)=>c.fillText(label,32,142+i*62));
    c.strokeStyle='#443e34';c.setLineDash([7,5]);
    for(const y of [82,362,490])c.strokeRect(30,y,312,1);
    c.fillStyle=result==='APPROVED'||result==='ALLOWED'?'#136349':'#ae2911';c.font='bold 52px monospace';
    c.fillText(result,32,447);
    c.fillStyle='#2c2319';
    for(let i=0;i<62;i++)c.fillRect(33+i*5,532,1+(i*7%4),67);
    receiptMap.needsUpdate=true;
  }
  const curlShadow=anchoring(frame,positions[0],.022,3.56,2.16,1.84,.33);
  function feed(length){
    curlShadow.material.opacity=T.MathUtils.clamp((length-1.25)*.34,0,.41);
    curlShadow.position.z=1.95+length*.789;
    const attr=page.attributes.position;
    for(let j=0;j<=44;j++){
      const f=j/44;
      const d=f*length;
      const y=-.826/(1+Math.exp(-(d-1.016)*5.09))+.006;
      const z=d-.396/(1+Math.exp(-(d-1.016)*5.09));
      for(let k=0;k<2;k++){
        attr.setXYZ(2*j+k,(k-.5)*1.356,y,z);
        page.attributes.uv.setXY(2*j+k,k,length/2.6*(1-f));
      }
    }
    page.attributes.uv.needsUpdate=true;attr.needsUpdate=true;
    page.computeVertexNormals();
  }
  stamp('REVIEW');
  feed(2.038);
  // Screen-space contact shading. Estimate occlusion with opposing depth samples
  // on a spiral, rejecting distant surfaces across silhouettes.
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1),samples:software?0:4
  });
  const composite=new T.Scene(), flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const filters={rgb:{value:target.texture},zBuf:{value:target.depthTexture},px:{value:new T.Vector2()},radius:{value:0}};
  const effect=new T.ShaderMaterial({
    uniforms:filters,
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D rgb,zBuf;
      uniform vec2 px;
      uniform float radius;
      varying vec2 st;
      float depth(vec2 p){ return 32.5 / (130.0-texture2D(zBuf,p).x*129.75); }
      float occult(vec2 uv,float base,float offset){
        float d=base-depth(uv);
        return clamp(d/offset,-1.,1.)*(1.-smoothstep(.04,.68,abs(d)));
      }
      void main(){
        vec4 diffuse=texture2D(rgb,st);
        if(diffuse.a<.002){gl_FragColor=vec4(0.);return;}
        float base=depth(st);
        float shade=0.;
        if(base<125.){
          float r=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          vec2 dir=vec2(cos(r*3.14),sin(r*3.14));
          for(int i=0;i<16;i++){
            float d=.015+.42*pow((float(i)+r)/16.,1.62);
            vec2 stepUV=px*dir*max(1.35,d*radius);
            float oc=occult(st+stepUV,base,d)+occult(st-stepUV,base,d);
            shade+=max(0.,oc-.10);
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
        }
        gl_FragColor=vec4(diffuse.rgb/max(.001,diffuse.a)*exp(-.092*shade),diffuse.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=gl_FragColor.a;
      }`
  });
  object(composite,new T.PlaneGeometry(2,2),effect);
  function render(size){
    if(!renderer.extensions.has('EXT_color_buffer_float')){
      renderer.render(scene,camera);return;
    }
    target.setSize(canvas.width,canvas.height);
    filters.px.value.set(1/canvas.width,1/canvas.height);
    filters.radius.value=canvas.width/size;
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(composite,flat);
  }
  // Batch the stationary details of each independently moving part by material.
  function batch(parent){
    const buckets=new Map();
    for(const child of [...parent.children]){
      if(!child.isMesh||child.material.transparent)continue;
      const m=child.material;
      if(!buckets.has(m))buckets.set(m,[]);
      buckets.get(m).push(child);
    }
    for(const [m,list] of buckets){
      if(list.length<2)continue;
      const parts=list.map(el=>{
        el.updateMatrix();
        const geo=el.geometry.index?el.geometry.toNonIndexed():el.geometry.clone();
        geo.applyMatrix4(el.matrix);parent.remove(el);return geo;
      });
      object(parent,T.mergeGeometries(parts),m);
      parts.forEach(p=>p.dispose());
    }
  }
  [base,upper,rack,...stations,...channels,...records,...hubs].forEach(batch);
  function draw(yaw=.5,tilt=.403,cy=2.8,size=12.51,ox=.22,oz=0){
    const aspect=canvas.clientWidth/canvas.clientHeight;
    camera.aspect=aspect;
    const distance=size/(2*Math.tan(camera.fov*pi/360)*aspect);
    V.set(ox,cy,oz);
    camera.position.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(distance).add(V);
    camera.lookAt(V);camera.updateProjectionMatrix();
    render(size);
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  // yaw, elevation, focus height, viewing width, focus X/Z, lift, carrier travel, paper feed
  const poses=[
    [.50,.395,2.83,12.55,.21,0,0,0,2.18],
    [-.145,.215,3.39,12.18,0,.22,1.16,.09,1.47],
    [-.683,.63,2.14,5.91,-2.52,1.56,2.13,2.24,.26],
    [.206,.632,1.004,5.49,-2.35,2.809,.27,0,2.60]
  ];
  let step=0, status=[1,1,0,2], pose=poses[0].slice(), from=pose, to=pose;
  let busy=0,raf=0,drag=null,stampText='',moved=false;
  const clamp=T.MathUtils.clamp;
  const eased=t=>t*t*(3-2*t);
  let settled=true;
  function resize(active){
    const maxWidth=active ? (software?410:1152) : (software?1260:1850);
    const scale = software && !active ? 1.6 : devicePixelRatio || 1;
    const density=Math.min(scale,maxWidth/canvas.clientWidth);
    if(canvas.width!==Math.floor(canvas.clientWidth*density)||canvas.height!==Math.floor(canvas.clientHeight*density)){
      renderer.setPixelRatio(density);
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    }
  }
  function apply(active){
    resize(active);
    bufferSize.set(canvas.width,canvas.height);
    const [yaw,tilt,cy,size,ox,oz,lift,travel,length,token]=pose;
    upper.position.y=lift;
    for(const rail of rails){rail.scale.y=2.66+lift;rail.position.y=2.32+lift/2;}
    for(const lead of leads){
      lead.scale.y=1+lift/2.825;
      lead.position.y=-.825*lift/2.825;
    }
    for(let i=0;i<4;i++){
      const state=status[i];
      const {light,strip,latch}=lamps[i];
      strip.material=light.material=glowing[state];
      latch.position.y=.82-(pose[10+i]??state)*.132;
      carries[i].scale.y=1+lift/1.06;
      channels[i].position.z=-.238+(i===0?travel:0);
      cards[i].position.y=.992+(i===0?token:0);
    }
    for(const hub of hubs)hub.rotation.z=(lift+travel)*1.78+length;
    feed(length);
    flags[0].material=token>.05?red:inside;
    renderer.shadowMap.needsUpdate=!active || !software;

    draw(yaw,tilt,cy,size,ox,oz);
  }
  function tick(now){
    const t=clamp((now-busy)/duration,0,1);
    pose=from.map((value,i)=>T.MathUtils.lerp(value,to[i],eased(t)));
    settled=t===1;
    apply(!settled);
    if(!settled)raf=requestAnimationFrame(tick);
  }
  let duration;
  function go(index,states,word,instant=false){
    const changed=step!==index;
    step=index;status=states;
    if(stampText!==word){stamp(word);stampText=word;}
    cancelAnimationFrame(raf);
    from=pose.slice();
    to=[...poses[index],index===2&&status[0]===0 ? .392 : 0,...states];
    if(index===2 && states[0]!==0)to[7]=1.91;
    if(from.length<to.length)from=to.slice();
    from[0]=to[0]+Math.atan2(Math.sin(from[0]-to[0]),Math.cos(from[0]-to[0]));
    busy=performance.now();duration=changed?1130:555;
    if(instant||reduce.matches){pose=to.slice();settled=true;apply(false);}
    else raf=requestAnimationFrame(tick);
  }
  const reset=()=>{
    from=pose.slice();to=[...poses[step],to[9],...status];
    if(step===2 && status[0]!==0)to[7]=1.91;
    from[0]=to[0]+Math.atan2(Math.sin(from[0]-to[0]),Math.cos(from[0]-to[0]));
    busy=performance.now();duration=440;cancelAnimationFrame(raf);
    if(reduce.matches){pose=to.slice();apply(false);}
    else raf=requestAnimationFrame(tick);
  };
  // Re-seat the contact as the credential expires.
  function revoke(){
    from=pose.slice();to=pose.slice();
    to[9]=0;
    cancelAnimationFrame(raf);
    busy=performance.now();duration=500;
    if(reduce.matches){pose=to.slice();apply(false);}
    else raf=requestAnimationFrame(tick);
  }
  function nudge(yaw,tilt,scale,origin=pose){
    cancelAnimationFrame(raf);
    if(!settled){pose=to.slice();settled=true;}
    pose[0]=origin[0]+yaw;
    pose[1]=clamp(origin[1]+tilt,.025,1.385);
    pose[3]=clamp(origin[3]*scale,3,18);
    raf=requestAnimationFrame(()=>apply(!!drag));
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    moved=false;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,pose:pose.slice()};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)<4&&!moved)return;
    moved=true;
    const speed=5/canvas.clientWidth;
    nudge(-dx*speed,dy*speed*.66,1,drag.pose);
  });
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    drag=null;
    if(moved)apply(false);
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
  canvas.addEventListener('keydown',e=>{
    const keys={ArrowLeft:[-.22,0,1],ArrowRight:[.22,0,1],ArrowUp:[0,.16,1],ArrowDown:[0,-.16,1],'+':[0,0,.84],'-':[0,0,1.18]};
    if(e.key==='Home')reset();
    else if(keys[e.key])nudge(...keys[e.key]);
    else return;
    e.preventDefault();
  });
  go(0,status,'REVIEW',true);
  new ResizeObserver(()=>{if(canvas.clientWidth&&settled)apply(false)}).observe(canvas);
  return {go,revoke};
}
