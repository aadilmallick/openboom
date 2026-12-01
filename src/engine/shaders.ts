export const VERTEX_SHADER = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_frame;
uniform sampler2D u_mask;
uniform sampler2D u_bg;

uniform float u_hasMask;
uniform float u_hasBg;
uniform vec2 u_texel;
uniform float u_flip;
uniform float u_zoom;
uniform vec2 u_pan;
uniform float u_aspectFix;

uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_warmth;
uniform float u_smoothing;

uniform int u_bgMode;
uniform float u_blur;
uniform vec3 u_chroma;
uniform float u_similarity;
uniform float u_smoothness;
uniform float u_spill;
uniform float u_time;

vec3 sampleBlur(sampler2D tex, vec2 uv, float radius) {
  vec2 t = u_texel * radius;
  vec3 sum = texture(tex, uv).rgb * 0.2270270270;
  sum += texture(tex, uv + vec2(t.x, 0.0)).rgb * 0.0985;
  sum += texture(tex, uv + vec2(-t.x, 0.0)).rgb * 0.0985;
  sum += texture(tex, uv + vec2(0.0, t.y)).rgb * 0.0985;
  sum += texture(tex, uv + vec2(0.0, -t.y)).rgb * 0.0985;
  sum += texture(tex, uv + vec2(t.x, t.y) * 0.7071).rgb * 0.0592;
  sum += texture(tex, uv + vec2(-t.x, t.y) * 0.7071).rgb * 0.0592;
  sum += texture(tex, uv + vec2(t.x, -t.y) * 0.7071).rgb * 0.0592;
  sum += texture(tex, uv + vec2(-t.x, -t.y) * 0.7071).rgb * 0.0592;
  sum += texture(tex, uv + vec2(t.x * 2.2, 0.0)).rgb * 0.0333;
  sum += texture(tex, uv + vec2(-t.x * 2.2, 0.0)).rgb * 0.0333;
  sum += texture(tex, uv + vec2(0.0, t.y * 2.2)).rgb * 0.0333;
  sum += texture(tex, uv + vec2(0.0, -t.y * 2.2)).rgb * 0.0333;
  return sum;
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec2 uv = v_uv;

  // Digital framing: zoom + pan around the frame centre.
  uv = (uv - 0.5) / max(u_zoom, 0.0001) + 0.5 + u_pan * 0.35;

  // Cover-fit the source when the camera aspect differs from the canvas.
  if (u_aspectFix < 1.0) {
    uv.x = (uv.x - 0.5) * u_aspectFix + 0.5;
  } else {
    uv.y = (uv.y - 0.5) / u_aspectFix + 0.5;
  }

  vec2 sourceUv = clamp(uv, 0.0, 1.0);
  vec2 sampleUv = sourceUv;
  if (u_flip > 0.5) {
    sampleUv.x = 1.0 - sampleUv.x;
  }

  vec3 base = texture(u_frame, sampleUv).rgb;
  vec3 blurred = sampleBlur(u_frame, sampleUv, mix(1.5, 26.0, u_blur));

  // Confidence mask (or a soft ellipse when segmentation is unavailable).
  vec2 maskUv = vec2(sourceUv.x, 1.0 - sourceUv.y);
  float mask;
  if (u_hasMask > 0.5) {
    mask = smoothstep(0.34, 0.72, texture(u_mask, maskUv).r);
  } else {
    vec2 d = (vec2(sourceUv.x, 1.0 - sourceUv.y) - vec2(0.5, 0.44)) / vec2(0.34, 0.46);
    mask = smoothstep(1.05, 0.62, length(d));
  }

  vec3 bg = vec3(0.035, 0.04, 0.055);
  if (u_hasBg > 0.5) {
    vec2 bgUv = sourceUv;
    bg = texture(u_bg, bgUv).rgb;
  }
  bg = mix(bg, blurred, 0.18);

  vec3 color = base;
  float alpha = 1.0;

  if (u_bgMode == 1) {
    color = mix(blurred, base, mask);
  } else if (u_bgMode == 2) {
    color = mix(bg, base, mask);
  } else if (u_bgMode == 3) {
    vec3 key = u_chroma;
    float dist = distance(vec3(base.r, base.g, base.b), key);
    alpha = smoothstep(u_similarity, u_similarity + u_smoothness, dist * 1.35);
    float spill = u_spill * (1.0 - alpha) * step(base.g, base.r + base.b);
    color.g = mix(color.g, min(color.g, (color.r + color.b) * 0.55), spill);
    color = mix(bg, color, alpha);
    if (u_hasBg > 0.5) {
      alpha = 1.0;
    }
  }

  // Edge-preserving surface smoothing: only feather skin-toned pixels.
  float skin = smoothstep(0.055, 0.20, color.r - color.g)
             * smoothstep(0.015, 0.10, color.g - color.b)
             * smoothstep(0.18, 0.40, luma(color))
             * smoothstep(0.98, 0.72, luma(color));
  vec3 soft = sampleBlur(u_frame, sampleUv, 2.4);
  color = mix(color, soft, u_smoothing * skin * 0.85);

  // Colour grading.
  color *= u_brightness;
  color = (color - 0.5) * u_contrast + 0.5;
  float grey = luma(color);
  color = mix(vec3(grey), color, u_saturation);
  color.r *= 1.0 + u_warmth * 0.14;
  color.b *= 1.0 - u_warmth * 0.14;

  // Gentle vignette for camera-forward shots.
  float vig = smoothstep(1.15, 0.35, length(v_uv - 0.5) * 1.45);
  color *= mix(0.86, 1.0, vig);

  color = clamp(color, 0.0, 1.0);
  outColor = vec4(color * alpha, alpha);
}
`
