// The eye ink and the curved, closed lids share the same portrait chart.
// Warp the ink in eye-spacing units, then finish each blink on the painted lid.
export function makeEyeMotion({THREE, open, closed}, face) {
  const material = open.clone();
  // Match the central portrait UV interval, including the atlas gutter.
  const scale = 759 * .85 / (.59 * 1024);
  const top = (4.5 + 759 * .05) / 1024;
  const chart = new THREE.Vector4(top + scale * (face.eye + .003 - .32),
    scale * face.gap, (face.eye + .003 - face.brow) / face.gap,
    face.eyeScale ?? (face.beard ? .31875 : .4));
  const motion = new THREE.Vector4(0, 0, 0, 0);
  const smileAmount = {value:0},surpriseAmount={value:0};
  material.customProgramCacheKey = () => 'campus-eye-motion-2';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      eyeChart: {value:chart}, eyeMotion:{value:motion}, stockNoseY:{value:face.stockNoseY ?? -1024},
      eyeSmile: smileAmount, eyeSurprise:surpriseAmount, eyeLids:{value:closed.map}
    });
    shader.fragmentShader = `
      uniform vec4 eyeChart, eyeMotion;
      uniform float eyeSmile,eyeSurprise,stockNoseY;
      uniform sampler2D eyeLids;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 portraitUV = vMapUv;
      float lidMix = 0.;
      float ax = abs(vMapUv.x - .5) / eyeChart.w;
      float yEye = (vMapUv.y - eyeChart.x) / eyeChart.y;
      float yBrow = yEye + eyeChart.z;
      // Keep the eye warp clear of the nose, ears and palette rows.
      float gate = smoothstep(.08,.25,ax) * (1. - smoothstep(.81,.99,ax));
      float browGate = gate * smoothstep(-.25,-.12,yBrow)
                     * (1. - smoothstep(.065,.155,yBrow));
      portraitUV.y += eyeChart.y * browGate * (.062*eyeMotion.w*(1.17-.31*smoothstep(.37,.73,ax)) + .009*eyeSmile);
      float eyeGate = gate * smoothstep(.10,.17,yBrow)
                    * (1. - smoothstep(.16,.26,yEye));
      float blink = eyeMotion.x;
      float aperture = (1. - .945*blink) * (1. - .112*eyeSmile + .205*eyeSurprise);
      // The upper lid travels farther than the lower lid. Bias the closing
      // point towards the lower half, near the centre of the curved lash.
      float drift = .021*eyeMotion.z*(1.-blink) + .008*eyeSmile;
      float corner = clamp((ax-.545)/.23, -1., 1.);
      float closure = .061 - .090 * corner*corner * smoothstep(.26,.85,blink);
      float fromY = (yEye - closure + drift) / aperture + closure;
      // Beyond the compressed aperture, restore clean skin from the lid map
      // instead of stretching the brow and cheek down into the eye.
      float edge = smoothstep(.15,.21,abs(fromY)) * smoothstep(0.,.28,blink);
      lidMix = eyeGate * max(edge, smoothstep(.66,.825,blink));
      portraitUV.y += eyeChart.y * eyeGate *
        clamp(fromY-yEye,min(0.,.105-yBrow),max(0.,.215-yEye));
      portraitUV.x -= eyeGate * eyeChart.w * .026*eyeMotion.y*(1.-blink);
      vec4 portraitInk = texture2D(map,portraitUV);
      if (blink > 0.) portraitInk = mix(portraitInk,texture2D(eyeLids,vMapUv),lidMix);
      // Feather out the stock ink using the two sides of this same nose.
      // Keep both the tone and the shading in linear light through blinks.
      vec2 nose = vMapUv * 1024. - vec2(512.,stockNoseY);
      if (abs(nose.x) < 60. && nose.y > -110. && nose.y < 43.) {
        float feather = (1. - smoothstep(38.,60.,abs(nose.x)))
                      * smoothstep(-110.,-83.,nose.y) * (1. - smoothstep(22.,43.,nose.y));
        vec3 tone = mix(texture2D(map,vec2(452./1024.,vMapUv.y)).rgb,
                        texture2D(map,vec2(572./1024.,vMapUv.y)).rgb, .5+nose.x/120.);
        vec2 ridge = vec2((nose.x+18.+.12*nose.y)/13.,(nose.y+27.)/33.);
        vec2 lightTip = (nose+vec2(5.,15.))/vec2(15.,10.);
        vec2 underTip = (nose-vec2(0.,3.))/vec2(34.,16.);
        vec2 arc = vec2((nose.x+4.)/18.,(nose.y-4.+.015*nose.x*nose.x)/4.2);
        tone *= 1. - vec3(.06,.13,.15)*exp(-dot(ridge,ridge))
                   - vec3(.055,.125,.16)*exp(-dot(underTip,underTip))
                   - vec3(.19,.28,.30)*exp(-dot(arc,arc));
        tone = mix(tone,vec3(1.,.93,.85),.20*exp(-dot(lightTip,lightTip)));
        portraitInk.rgb = mix(portraitInk.rgb,tone,feather);
      }
      diffuseColor *= portraitInk;
    `).replace('#include <emissivemap_fragment>', `
      #ifdef USE_EMISSIVEMAP
        totalEmissiveRadiance *= portraitInk.rgb;
      #endif
    `);
  };
  function update({blink=0,lookX=0,lookY=0,brow=0,smile=0,surprise=0}) {
    motion.set(blink,lookX,lookY,brow);
    smileAmount.value = smile;surpriseAmount.value=surprise;
  }
  return {material, update, dispose:() => material.dispose()};
}

function ease(start, end, t) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

// Quieter than speech, with a quicker closing stroke and an occasional
// double blink. All directions are relative to the registered pupil spacing.
export function restingExpression(seconds) {
  const t = seconds % 11.73;
  let blink = 0;
  for (const c of [1.84, 5.66, 8.43, 8.81]) {
    blink = Math.max(blink, ease(c - .091, c - .006, t) * (1 - ease(c + .018, c + .151, t)));
  }
  return {
    blink,
    smile: .27,
    brow: .13 * Math.sin(seconds * 1.37),
    lookX: .21 * (ease(2.38, 2.51, t) - ease(3.47, 3.66, t))
         - .19 * (ease(8.31, 8.45, t) - ease(9.4, 9.56, t)),
    lookY: .093 * Math.sin(.72 * seconds)
  };
}
