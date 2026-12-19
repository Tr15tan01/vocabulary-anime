// Post-processing: DOF (+tilt-shift) -> camera motion blur + bloom + ACES + grade + vignette
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

export class Post {
  constructor(renderer, W, H) {
    this.r = renderer; this.W = W; this.H = H;
    const hf = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace };
    this.rtScene = new THREE.WebGLRenderTarget(W, H, { ...hf, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) });
    this.rtA = new THREE.WebGLRenderTarget(W, H, hf);
    const q = 4;
    this.rtB1 = new THREE.WebGLRenderTarget(W / q, H / q, hf); this.rtB2 = new THREE.WebGLRenderTarget(W / q, H / q, hf);
    this.rtC1 = new THREE.WebGLRenderTarget(W / 16, H / 16, hf); this.rtC2 = new THREE.WebGLRenderTarget(W / 16, H / 16, hf);
    this.prevVP = new THREE.Matrix4(); this.hasPrev = false;
    this.params = { focus: 10, aperture: 0, tilt: 0, tiltCenter: 0.5, mblur: 1, bloom: 0.55, exposure: 1.0, sat: 1.08, warm: 0.04, vignette: 0.28, fade: 0, flash: 0, mono: 0, contrast: 1.06, lift: 0.0 };

    this.dof = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tColor: { value: null }, tDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uFocus: { value: 10 }, uAperture: { value: 0 }, uTilt: { value: 0 }, uTiltC: { value: 0.5 }, uRes: { value: new THREE.Vector2(W, H) } },
      vertexShader: VS,
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform float uNear,uFar,uFocus,uAperture,uTilt,uTiltC; uniform vec2 uRes;
      float lin(float d){ float z=d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
      float coc(vec2 uv){ float z=lin(texture2D(tDepth,uv).x); float c=uAperture*abs(z-uFocus)/max(z,0.01)/max(uFocus,0.01)*uFocus*0.5; c=min(c,1.0); float t=uTilt*pow(abs(uv.y-uTiltC)*2.0,1.6); return max(c,t); }
      void main(){
        vec3 base=texture2D(tColor,vUv).rgb; float c0=coc(vUv);
        if(c0<0.02){ gl_FragColor=vec4(base,1.); return; }
        float rad=c0*uRes.y*0.012; vec3 acc=base; float wsum=1.;
        const int N=24; float ga=2.39996;
        for(int i=1;i<N;i++){ float fi=float(i); float r=sqrt(fi/float(N))*rad; float a=fi*ga; vec2 o=vec2(cos(a),sin(a))*r/uRes;
          vec2 uv=vUv+o; float cs=coc(uv); float w=smoothstep(0.,1.,cs*uRes.y*0.012-r+1.0); w=max(w, step(c0,cs)*0.0)+0.02;
          acc+=texture2D(tColor,uv).rgb*w; wsum+=w; }
        gl_FragColor=vec4(acc/wsum,1.); }`,
    }));
    this.bright = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tColor: { value: null }, uThr: { value: 1.0 } }, vertexShader: VS,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tColor; uniform float uThr; void main(){ vec3 c=texture2D(tColor,vUv).rgb; float l=max(max(c.r,c.g),c.b); gl_FragColor=vec4(c*smoothstep(uThr,uThr+1.5,l),1.); }`,
    }));
    this.blur = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tColor: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: VS,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uDir; void main(){ vec3 s=texture2D(tColor,vUv).rgb*0.227;
        s+=(texture2D(tColor,vUv+uDir*1.38).rgb+texture2D(tColor,vUv-uDir*1.38).rgb)*0.316; s+=(texture2D(tColor,vUv+uDir*3.23).rgb+texture2D(tColor,vUv-uDir*3.23).rgb)*0.07; gl_FragColor=vec4(s,1.); }`,
    }));
    this.final = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, tB1: { value: null }, tB2: { value: null },
        uInvVP: { value: new THREE.Matrix4() }, uPrevVP: { value: new THREE.Matrix4() }, uMB: { value: 1 }, uBloom: { value: 0.5 },
        uExp: { value: 1 }, uSat: { value: 1 }, uWarm: { value: 0 }, uVig: { value: 0.3 }, uFade: { value: 0 }, uFlash: { value: 0 }, uMono: { value: 0 }, uCon: { value: 1 }, uLift: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) }, uTime: { value: 0 },
      }, vertexShader: VS,
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tColor,tDepth,tB1,tB2; uniform mat4 uInvVP,uPrevVP; uniform float uMB,uBloom,uExp,uSat,uWarm,uVig,uFade,uFlash,uMono,uCon,uLift,uTime; uniform vec2 uRes;
      vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-0.055, step(0.0031308,c)); }
      void main(){
        float d=texture2D(tDepth,vUv).x;
        vec4 ndc=vec4(vUv*2.-1., d*2.-1., 1.); vec4 wp=uInvVP*ndc; wp/=wp.w;
        vec4 pp=uPrevVP*wp; vec2 puv=(pp.xy/pp.w)*0.5+0.5; vec2 vel=(vUv-puv)*uMB;
        float vl=length(vel*uRes); if(vl>uRes.y*0.08) vel*=uRes.y*0.08/vl;
        vec3 col=vec3(0.); const int S=12;
        for(int i=0;i<S;i++){ float k=float(i)/float(S-1)-0.5; col+=texture2D(tColor,vUv+vel*k).rgb; }
        col/=float(S);
        col+=(texture2D(tB1,vUv).rgb*0.6+texture2D(tB2,vUv).rgb*0.9)*uBloom;
        col*=uExp;
        // warm grade: highlights warm, shadows slightly cool
        float l=dot(col,vec3(0.2126,0.7152,0.0722));
        col*=mix(vec3(0.97,1.0,1.04), vec3(1.0+uWarm,1.0+uWarm*0.35,1.0-uWarm*0.6), smoothstep(0.05,0.8,l));
        col=aces(col);
        col=toSRGB(col);
        col=(col-0.5)*uCon+0.5+uLift;
        float g=dot(col,vec3(0.299,0.587,0.114)); col=mix(vec3(g),col,uSat*(1.-uMono));
        if(uMono>0.){ col=mix(col, vec3(g)*vec3(1.05,0.98,0.86), uMono*0.6); }
        vec2 vc=vUv-0.5; vc.x*=uRes.x/uRes.y; col*=1.-uVig*smoothstep(0.25,0.85,length(vc)*1.25);
        col=mix(col,vec3(1.),uFlash); col*=1.-uFade;
        // tiny dither
        float n=fract(sin(dot(vUv*uRes+uTime,vec2(12.9898,78.233)))*43758.5453)/255.; col+=n;
        gl_FragColor=vec4(clamp(col,0.,1.),1.); }`,
    }));
  }

  render(scene, camera, { reset = false, time = 0 } = {}) {
    const r = this.r, P = this.params;
    camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (reset || !this.hasPrev) this.prevVP.copy(vp);
    r.setRenderTarget(this.rtScene); r.render(scene, camera);
    let src = this.rtScene.texture;
    const D = this.dbg || '';
    if ((P.aperture > 0.001 || P.tilt > 0.001) && !D.includes('d')) {
      const u = this.dof.material.uniforms;
      u.tColor.value = src; u.tDepth.value = this.rtScene.depthTexture; u.uNear.value = camera.near; u.uFar.value = camera.far;
      u.uFocus.value = P.focus; u.uAperture.value = P.aperture; u.uTilt.value = P.tilt; u.uTiltC.value = P.tiltCenter;
      r.setRenderTarget(this.rtA); this.dof.render(r); src = this.rtA.texture;
    }
    // bloom
    this.bright.material.uniforms.tColor.value = src; r.setRenderTarget(this.rtB1); this.bright.render(r);
    const bl = (a, b, dx, dy) => { this.blur.material.uniforms.tColor.value = a.texture; this.blur.material.uniforms.uDir.value.set(dx / a.width, dy / a.height); r.setRenderTarget(b); this.blur.render(r); };
    bl(this.rtB1, this.rtB2, 1, 0); bl(this.rtB2, this.rtB1, 0, 1);
    this.blur.material.uniforms.tColor.value = this.rtB1.texture; this.blur.material.uniforms.uDir.value.set(0, 0); r.setRenderTarget(this.rtC1); this.blur.render(r);
    bl(this.rtC1, this.rtC2, 1, 0); bl(this.rtC2, this.rtC1, 0, 1);
    const f = this.final.material.uniforms;
    f.tColor.value = src; f.tDepth.value = this.rtScene.depthTexture; f.tB1.value = this.rtB1.texture; f.tB2.value = this.rtC1.texture;
    f.uInvVP.value.copy(vp).invert(); f.uPrevVP.value.copy(this.prevVP); f.uMB.value = D.includes('m') ? 0 : P.mblur;
    f.uBloom.value = D.includes('b') ? 0 : P.bloom; f.uExp.value = P.exposure; f.uSat.value = P.sat; f.uWarm.value = P.warm; f.uVig.value = P.vignette; f.uFade.value = P.fade; f.uFlash.value = P.flash; f.uMono.value = P.mono; f.uCon.value = P.contrast; f.uLift.value = P.lift; f.uTime.value = time;
    r.setRenderTarget(null); this.final.render(r);
    this.prevVP.copy(vp); this.hasPrev = true;
  }
}
