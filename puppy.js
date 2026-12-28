// Orthographic 3D model. Each solid has a center, three radii and a local tilt.
// Intersect the viewing rays with ellipsoids, keeping only the nearest surface.
(() => {
  const cream = 0xffdfaa, vanilla = 0xffefcc, brown = 0xb76534, cocoa = 0x41271f;
  const parts = [];
  function add(color,x,y,z,rx,ry,rz,tilt=0) {
    parts.push({color,x,y,z,rx,ry,rz,tilt});
  }
  // Seated puppy, with a curled tail and a forest-green kerchief.
  add(brown,.46,-.58,-.48,.31,.14,.13,.54);
  add(cream,.69,-.40,-.48,.135,.23,.13,-.23);
  add(cream,0,-.46,0,.51,.52,.43);
  add(vanilla,0,-.51,.26,.36,.4,.22);
  for(const side of [-1,1]){
    add(cream,side*.4,-.71,-.09,.23,.26,.31);
    add(vanilla,side*.43,-.84,.15,.19,.14,.23);
    add(cream,side*.22,-.62,.32,.145,.31,.16,-side*.12);
    add(vanilla,side*.25,-.86,.43,.18,.14,.21);
  }
  add(0x14765a,0,-.245,.035,.52,.17,.5);
  add(0x178362,0,-.34,.355,.32,.155,.19);
  add(0x0c624f,.425,-.33,-.22,.13,.31,.1,.72);
  add(0xefa234,0,-.435,.529,.128,.132,.044);
  add(0xffda62,0,-.432,.55,.104,.107,.036);
  add(0xb96326,0,-.46,.58,.042,.032,.012);
  for (let i=-1;i<=1;i++) add(0xb96326,i*.047,-.393-i*i*.018,.578,.016,.02,.01);
  // Face, ears, cheek patches and reflected lights in the eyes.
  add(cream,0,.305,.04,.735,.62,.635);
  for (const side of [-1,1]){
    add(brown,side*.696,.285,.015,.235,.458,.276,side*.36);
    add(0xd78646,side*.595,.582,-.04,.18,.218,.21,side*.45);
    add(0xffac8e,side*.398,.142,.545,.10,.053,.032);
    add(cocoa,side*.267,.362,.633,.079,.099,.054);
    add(0xfffdf3,side*.267-.021,.399,.682,.021,.022,.013);
    add(0x9a6035,side*.291,.533,.577,.057,.022,.018,-side*.18);
  }
  add(cocoa,0,.064,.659,.118,.102,.073);
  add(0xf77f87,0,.01,.701,.077,.071,.044);
  for(const side of [-1,1]) add(vanilla,side*.108,.162,.634,.176,.127,.131);
  add(0x492d24,0,.234,.764,.096,.064,.057);
  add(0x9b7160,-.024,.258,.813,.024,.009,.006);
  // A two-leaf sprout.
  add(0x23734b,0,.943,-.012,.027,.125,.027);
  add(0x45ac5a,-.115,1.022,-.012,.174,.074,.081,-.51);
  add(0x9dd63f,.126,1.046,-.014,.193,.086,.094,.62);

  function draw(canvas, degrees, size) {
    const ctx = canvas.getContext('2d');
    if(!ctx) return false;
    if(canvas.width!==size) canvas.width=canvas.height=size;
    const image=ctx.createImageData(size,size), pixels=image.data;
    const depth=new Float32Array(size*size).fill(-10);
    const scale=size/2.48, angle=degrees*Math.PI/180;
    const ca=Math.cos(angle), sa=Math.sin(angle), cp=Math.cos(.12), sp=Math.sin(.12);
    // Rotate model-space vectors into camera coordinates.
    function rotate(x,y,z){
      const front=z*ca-x*sa;
      return [x*ca+z*sa, y*cp-front*sp, y*sp+front*cp];
    }
    for (const {color,x,y,z,rx,ry,rz,tilt} of parts){
      const [X,Y,Z]=rotate(x,y,z);
      const ct=Math.cos(tilt),st=Math.sin(tilt);
      const axes=[rotate(ct/rx,st/rx,0),rotate(-st/ry,ct/ry,0),rotate(0,0,1/rz)];
      const dot=(i,j)=>axes.reduce((v,a)=>v+a[i]*a[j],0);
      const xx=dot(0,0), yy=dot(1,1), zz=dot(2,2), xy=dot(0,1), xz=dot(0,2), yz=dot(1,2);
      const cx=size/2+X*scale, cy=size/2-(Y-.063)*scale, r=Math.max(rx,ry,rz)*scale;
      const x0=Math.max(0,Math.floor(cx-r)), x1=Math.min(size,Math.ceil(cx+r));
      const y0=Math.max(0,Math.floor(cy-r)), y1=Math.min(size,Math.ceil(cy+r));
      for(let j=y0;j<y1;j++) {
        const v=(cy-j-.5)/scale;
        for(let i=x0;i<x1;i++){
          const u=(i+.5-cx)/scale, b=u*xz+v*yz;
          const disc=b*b-zz*(xx*u*u+2*xy*u*v+yy*v*v-1);
          if(disc<0)continue;
          const nz=Math.sqrt(disc), w=(nz-b)/zz, idx=j*size+i;
          if(Z+w<=depth[idx])continue;
          depth[idx]=Z+w;
          const nx=xx*u+xy*v+xz*w, ny=xy*u+yy*v+yz*w;
          const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
          const light=(-.46*nx+.69*ny+.56*nz)*inv;
          const diffuse=.78+.25*light+.065*nz*inv;
          const rim=1-nz*inv;
          const sheen=17*rim*rim+12*Math.pow(Math.max(0,(-.28*nx+.39*ny+.876*nz)*inv),24);
          const p=idx*4;
          pixels[p]=(color>>16)*diffuse+sheen;
          pixels[p+1]=((color>>8)&255)*diffuse+sheen;
          pixels[p+2]=(color&255)*diffuse+sheen;
          pixels[p+3]=255;
        }
      }
    }
    // Contact shading at the joins, using nearby samples of the depth buffer.
    const step=Math.max(1,Math.round(.034*scale));
    const samples=[1,-1,size,-size,size+1,size-1,1-size,-1-size].map(n=>n*step);
    for (let i=0;i<depth.length;i++){
      if(depth[i]===-10)continue;
      let shadow=0;
      for(const n of samples){
        const d=depth[i+n]-depth[i];
        if(d>.045 && d<.42)shadow+=Math.min(.05,(d-.045)*.65);
      }
      for(let k=i*4;k<i*4+3;k++)pixels[k]*=1-shadow;
    }
    ctx.putImageData(image,0,0);
    return true;
  }

  const opener=document.getElementById('puppyOpen');
  const dialog=document.getElementById('puppyDialog');
  const small=opener.querySelector('canvas'), large=dialog.querySelector('canvas');
  const slider=dialog.querySelector('input');
  if(!draw(small,-16,300))return;
  opener.hidden=false;
  let yaw=-16;
  function pose(){
    const progress=document.documentElement.classList.contains('motion-off')?0:Math.min(1,Math.max(0,window.scrollY)/opener.offsetHeight);
    const next=-16+4*Math.round(16*progress);
    if(next!==yaw){yaw=next;draw(small,yaw,256)}
  }
  const observer=new MutationObserver(pose);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  window.addEventListener('scroll',pose,{passive:true});
  pose();
  let angle=-16, frame=0, drag=null;
  function turn(deg){
    angle=deg===180?180:Math.round(((deg+180)%360+360)%360-180);
    slider.value=angle;
    dialog.querySelector('output').textContent=angle+'°';
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      if(dialog.open)draw(large,angle,drag?300:620);
    });
  }
  opener.onclick=()=>{dialog.showModal();turn(-16)};
  slider.oninput=()=>turn(Number(slider.value));
  for(const button of dialog.querySelectorAll('[data-turn]')){
    button.onclick=()=>turn(button.dataset.turn==='front'?0:angle+Number(button.dataset.turn));
  }
  large.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    large.setPointerCapture(e.pointerId);
    drag={x:e.clientX,start:angle};
  };
  large.onpointermove=e=>{
    if(drag && large.hasPointerCapture(e.pointerId)) turn(drag.start+360*(e.clientX-drag.x)/large.clientWidth);
  };
  large.onlostpointercapture=()=>{drag=null;turn(angle)};
  dialog.onclose=()=>{drag=null;opener.focus({preventScroll:true})};
})();
