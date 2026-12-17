// Each instance supplies a centre, scale, three rotation angles and colour variation.
const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 centre;
layout(location=3) in vec4 angles;
uniform vec3 view;
uniform bool ground, depthPass;
out vec3 world, n, grain, shadow;
out float tint;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 turn(vec3 p){
 p.yz=rot(angles.z)*p.yz;
 p.xy=rot(angles.y)*p.xy;
 p.xz=rot(angles.x)*p.xz;
 return p;
}
void main(){
 if(ground){
   world=vec3((gl_VertexID==1?60.:-20.),0.,(gl_VertexID==2?60.:-20.));
 }else{
   world=centre.xyz+turn(point)*centre.w;
 }
 n=turn(normal);
 grain=point;
 tint=angles.w;
 vec3 light=vec3(-.48,.8,.36);
 vec3 right=vec3(.6,0.,.8);
 vec3 space=vec3(dot(world,right),dot(world,cross(light,right)),-dot(world,light))/20.;
 shadow=space*.5+.5;
 vec2 screen=vec2(world.x,dot(world,vec3(0.,.947,-.32)));
 gl_Position=depthPass?vec4(space,1.):vec4(screen*view.xy+vec2(0.,view.z),-dot(world,vec3(0.,.32,.947))/45.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 world,n,grain,shadow;
in float tint;
uniform bool ground, depthPass;
uniform sampler2DShadow shade;
uniform float radius;
out vec4 color;
void main(){
 if(depthPass){color=vec4(0.);return;}
 float dist=length(world.xz);
 float light=texture(shade,shadow-vec3(0.,0.,.0016));
 if(ground){
  float contact=1.-smoothstep(radius-2.,radius+2.,dist);
  float fade=1.-smoothstep(13.,17.,dist);
  color=vec4(.27,.19,.06,.29*contact+.18*(1.-light)*fade);
  return;
 }
 vec3 N=normalize(n);
 float diffuse=max(0.,dot(N,vec3(-.48,.8,.36)));
 float glint=pow(max(0.,dot(N,normalize(vec3(-.48,1.12,1.307)))),18.);
 float fibres=sin(grain.y*58.+grain.x*3.)*sin(grain.z*51.-grain.x*5.);
 float groove=smoothstep(.012,.085,abs(grain.y)+max(0.,.14-grain.z));
 float ao=clamp((world.y-(radius-dist)*.72+.9)*.75,.34,1.);
 vec3 husk=mix(vec3(.74,.509,.168),vec3(1.,.825,.462),tint);
 husk*=.97+.06*fibres;
 vec3 lit=husk*(vec3(.61,.54,.47)+light*(diffuse*.53+.09))+.115*glint*light;
 color=vec4(lit*(.52+.48*groove)*ao,1.);
}`;

// Taper both ends and indent the ventral face along the length of the kernel.
function mesh() {
  const vertices: number[] = [],
    indices: number[] = [];
  const rings = 9,
    sides = 16;
  function point(u: number, v: number) {
    const r = Math.cos(u) ** 0.82 * (1 + 0.14 * Math.sin(u));
    const crease = Math.exp(-36 * Math.sin(v / 2) ** 2);
    return [
      0.72 * Math.sin(u),
      0.305 * r * Math.sin(v),
      0.31 * r * (Math.cos(v) - 0.48 * crease),
    ];
  }
  for (let i = 0; i <= rings; i++) {
    const u = (i / rings - 0.5) * 3.13;
    for (let j = 0; j < sides; j++) {
      const v = (j / sides - 0.5) * 2 * Math.PI;
      const p = point(u, v);
      const du = point(u + 0.001, v).map((x, k) => x - p[k]);
      const dv = point(u, v + 0.001).map((x, k) => x - p[k]);
      const n = du.map(
        (_, k) =>
          du[(k + 1) % 3] * dv[(k + 2) % 3] - dv[(k + 1) % 3] * du[(k + 2) % 3],
      );
      const length = Math.hypot(...n);
      vertices.push(...p, ...n.map((x) => x / length));
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      if (i < rings) indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  };
}

export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    premultipliedAlpha: false,
  });
  if (!gl) return fallback(canvas);
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? "Shader compilation failed");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? "Shader link failed");
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const view = uniform("view"),
    floor = uniform("ground"),
    depth = uniform("depthPass"),
    size = uniform("radius");
  const { vertices, indices } = mesh();
  const elements = gl.createBuffer(),
    geometry = gl.createBuffer(),
    instances = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (let i = 0; i < 4; i++) {
    if (i === 2) gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    const dim = i < 2 ? 3 : 4;
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, dim, gl.FLOAT, false, dim * 8, (i % 2) * dim * 4);
    gl.vertexAttribDivisor(i, i < 2 ? 0 : 1);
  }
  // Orthographic light pass for shadows between grains and across the floor.
  const map = gl.createTexture(),
    target = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_COMPARE_MODE,
    gl.COMPARE_REF_TO_TEXTURE,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.TEXTURE_2D,
    map,
    0,
  );
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.enable(gl.DEPTH_TEST);
  return {
    draw(
      data: Float32Array,
      radius: number,
      width: number,
      height: number,
      scale: number,
      base: number,
    ) {
      fit(canvas, width, height);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.uniform3f(
        view,
        (2 * scale) / width,
        (2 * scale) / height,
        1 - (2 * base) / height,
      );
      gl.uniform1f(size, radius);
      const grains = () => {
        gl.enable(gl.CULL_FACE);
        gl.drawElementsInstanced(
          gl.TRIANGLES,
          indices.length,
          gl.UNSIGNED_SHORT,
          0,
          data.length / 8,
        );
        gl.disable(gl.CULL_FACE);
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.viewport(0, 0, 1024, 1024);
      gl.uniform1i(depth, 1);
      gl.uniform1i(floor, 0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      grains();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1i(depth, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(floor, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.uniform1i(floor, 0);
      grains();
    },
    dispose() {
      gl.deleteTexture(map);
      gl.deleteFramebuffer(target);
      for (const buffer of [elements, geometry, instances])
        gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function fit(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = Math.min(1.5, window.devicePixelRatio);
  if (
    canvas.width !== Math.round(width * ratio) ||
    canvas.height !== Math.round(height * ratio)
  ) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  return ratio;
}

function fallback(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const kernel = new Path2D();
  kernel.ellipse(0, 0, 0.7, 0.32, 0, 0, Math.PI * 2);
  return {
    draw(
      data: Float32Array,
      radius: number,
      width: number,
      height: number,
      scale: number,
      base: number,
    ) {
      const ratio = fit(canvas, width, height);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width / 2, base);
      ctx.scale(scale, scale);
      ctx.fillStyle = "#50370436";
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.1, radius * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      const sorted = Array.from(
        { length: data.length / 8 },
        (_, i) => i * 8,
      ).sort((a, b) => data[a + 2] - data[b + 2]);
      for (const i of sorted) {
        ctx.save();
        ctx.translate(data[i], data[i + 2] * 0.32 - data[i + 1] * 0.947);
        ctx.rotate(data[i + 5] + data[i + 4]);
        ctx.scale(data[i + 3], data[i + 3]);
        const light = ctx.createLinearGradient(0, -0.32, 0, 0.32);
        light.addColorStop(0, "#e6bd65");
        light.addColorStop(0.35, data[i + 7] > 0.5 ? "#ffe6aa" : "#e6bd65");
        light.addColorStop(1, "#946525");
        ctx.fillStyle = light;
        ctx.strokeStyle = "#895521";
        ctx.lineWidth = 0.035;
        ctx.fill(kernel);
        ctx.stroke(kernel);
        ctx.fillStyle = "#88531d";
        ctx.fillRect(-0.42, 0, 0.8, 0.04);
        ctx.restore();
      }
    },
    dispose() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
