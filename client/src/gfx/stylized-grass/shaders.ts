/** GLSL sources for Three.js r160 stylized grass + wildflowers with wind, player push, fog & shadow receiving. */
export const grassWindVertexUniforms = /* glsl */ `
  uniform float uTime;
  uniform float uWindStrength;
  uniform float uWindSpeed;
  uniform float uWindFrequency;
  uniform float uWindTurbulence;
  uniform float uWindLean;
  uniform vec2 uWindDirection;
  uniform vec3 uPlayerPos;
`;

export const grassWindVertexTransform = /* glsl */ `
  mat3 inverseTransposeMat3(mat3 matrix) {
    vec3 row0 = cross(matrix[1], matrix[2]);
    vec3 row1 = cross(matrix[2], matrix[0]);
    vec3 row2 = cross(matrix[0], matrix[1]);
    float determinant = dot(matrix[0], row0);
    return mat3(row0, row1, row2) / determinant;
  }

  vec3 deformGrassBlade(vec3 transformed) {
    mat4 instanceWorldMatrix = modelMatrix * instanceMatrix;
    vec3 baseWorldPosition = (instanceWorldMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float bladeHeight = uv.y;
    float primaryWave = sin(dot(baseWorldPosition.xz, uWindDirection) * uWindFrequency + uTime * uWindSpeed);
    vec2 perpendicular = vec2(-uWindDirection.y, uWindDirection.x);
    float secondaryWave = sin(dot(baseWorldPosition.xz, perpendicular) * uWindFrequency * 1.7 + uTime * uWindSpeed * 0.73) * uWindTurbulence;
    float tipMask = bladeHeight * bladeHeight;
    vec3 worldDisplacement = vec3(uWindDirection.x, 0.0, uWindDirection.y)
      * ((primaryWave + secondaryWave) * uWindStrength + uWindLean);

    // Subtle player-footstep parting bend in world XZ
    vec2 away = baseWorldPosition.xz - uPlayerPos.xz;
    float playerDist = length(away);
    if (playerDist < 1.55 && abs(baseWorldPosition.y - uPlayerPos.y) < 1.8) {
      float push = (1.0 - playerDist / 1.55) * 0.58;
      vec2 pushDir = away / max(playerDist, 0.0001);
      worldDisplacement.x += pushDir.x * push;
      worldDisplacement.z += pushDir.y * push;
      worldDisplacement.y -= push * 0.22;
    }

    vec3 axisX = vec3(instanceWorldMatrix[0]);
    vec3 axisY = vec3(instanceWorldMatrix[1]);
    vec3 axisZ = vec3(instanceWorldMatrix[2]);
    vec3 localDisplacement = vec3(
      dot(worldDisplacement, axisX) / max(dot(axisX, axisX), 0.00001),
      dot(worldDisplacement, axisY) / max(dot(axisY, axisY), 0.00001),
      dot(worldDisplacement, axisZ) / max(dot(axisZ, axisZ), 0.00001)
    );
    return transformed + localDisplacement * tipMask;
  }
`;

export const grassVertexShader = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  #include <shadowmap_pars_vertex>
  #include <fog_pars_vertex>
  ${grassWindVertexUniforms}
  uniform float uMaxDistance;

  varying float vBladeHeight;
  varying vec3 vBladeNormal;
  varying vec3 vWorldPosition;
  varying float vCamDist;

  ${grassWindVertexTransform}

  void main() {
    vBladeHeight = uv.y;
    vec3 transformed = deformGrassBlade(position);
    mat4 instanceWorldMatrix = modelMatrix * instanceMatrix;
    vec3 rootWorldPos = (instanceWorldMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float camDist = length((viewMatrix * vec4(rootWorldPos, 1.0)).xyz);
    vCamDist = camDist;

    if (camDist > uMaxDistance) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vWorldPosition = rootWorldPos;
      vBladeNormal = vec3(0.0, 1.0, 0.0);
      return;
    }

    // Hạ dần chiều cao ngọn cỏ ở rìa tầm nhìn để ẩn mượt mà không cần alpha blending
    float distScale = 1.0 - smoothstep(uMaxDistance * 0.78, uMaxDistance, camDist);
    transformed.y *= distScale;

    vBladeNormal = normalize(inverseTransposeMat3(mat3(instanceWorldMatrix)) * normal);
    vec4 worldPosition = instanceWorldMatrix * vec4(transformed, 1.0);
    vWorldPosition = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;

    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
        vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * worldPosition;
      }
      #pragma unroll_loop_end
    #endif

    gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
    #include <fog_vertex>
  }
`;

export const grassFragmentShader = /* glsl */ `
  #include <common>
  #include <packing>
  #include <logdepthbuf_pars_fragment>
  #include <shadowmap_pars_fragment>
  #include <fog_pars_fragment>

  uniform vec3 uGrassBottom;
  uniform vec3 uGrassTop;
  uniform vec3 uLightDirection;
  uniform vec3 uLightColor;
  uniform float uLightIntensity;
  uniform vec3 uBacklightColor;
  uniform float uBacklightStrength;
  uniform float uBacklightPower;
  uniform float uBacklightTip;
  uniform float uBrightness;
  uniform float uMaxDistance;

  varying float vBladeHeight;
  varying vec3 vBladeNormal;
  varying vec3 vWorldPosition;
  varying float vCamDist;

  void main() {
    if (vCamDist > uMaxDistance) discard;

    float gradient = smoothstep(0.06, 1.0, vBladeHeight);
    vec3 grassColor = mix(uGrassBottom, uGrassTop, gradient);

    // Flattening diffuse lighting to the up vector avoids random per-ribbon shimmer.
    vec3 lightDirection = normalize(uLightDirection);
    float diffuse = 0.35 + 0.65 * max(dot(vec3(0.0, 1.0, 0.0), lightDirection), 0.0);

    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    float viewToSun = pow(max(dot(viewDirection, -lightDirection), 0.0), uBacklightPower);
    float edgeOn = 1.0 - abs(dot(normalize(vBladeNormal), lightDirection));
    float thinTip = mix(1.0, vBladeHeight, uBacklightTip);
    float transmission = viewToSun * edgeOn * thinTip * uBacklightStrength;

    float shadow = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow directionalShadow = directionalLightShadows[0];
      shadow = getShadow(
        directionalShadowMap[0],
        directionalShadow.shadowMapSize,
        directionalShadow.shadowBias,
        directionalShadow.shadowRadius,
        vDirectionalShadowCoord[0]
      );
    #endif

    float shadowLighting = mix(0.58, 1.0, shadow);
    vec3 lit = grassColor * (diffuse * uLightColor * uLightIntensity) * shadowLighting;
    lit += uBacklightColor * uLightColor * uLightIntensity * transmission * shadow;

    vec3 finalColor = lit * uBrightness;
    gl_FragColor = vec4(finalColor, 1.0);

    #include <logdepthbuf_fragment>
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;
