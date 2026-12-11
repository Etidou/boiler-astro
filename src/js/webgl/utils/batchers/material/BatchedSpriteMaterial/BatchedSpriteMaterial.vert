precision highp float;

attribute vec4 texCoords;
attribute vec4 meshCoords;
attribute vec3 instancePos;
attribute vec4 instanceQt;
attribute float instanceColor;
attribute float spriteAlphaFlashBillboard;

varying vec2 vUv;
varying vec4 vColor;
varying float vFlash;

#ifdef USE_FX
attribute float spriteFx;
varying vec2 vFxUv;
	#if defined(USE_FLOAT_FX)
	varying float vFx;
	#elif defined(USE_VEC3_FX)
	varying vec3 vFx;
	#endif
#endif


#if defined(USE_VARYING_POSITION)
varying vec2 vPosition;
#endif

const vec4 identityVec4 = vec4(0., 0., 0., 1.);

#include <conditionals>
#include <fog_pars_vertex>
#include <get_instance_matrix>
#include <float_packing>

void main() {
	vec3 afb = unpackFloatToVec3(spriteAlphaFlashBillboard);
	vColor.rgb = unpackFloatToVec3(instanceColor);
	vColor.a = clampUnpackedFloat(afb.x);
	vFlash = clampUnpackedFloat(afb.y);
	float billboard = when_gt(afb.z, 0.25);

	// Handle FX
	#if defined(USE_FX)
		vFxUv = vec2(uv.x - 0.5, (uv.y - 0.5) * texCoords.w / texCoords.z);
		#if defined(USE_VEC3_FX)
		vFx = unpackFloatToVec3(spriteFx);
		vFx.rgb = vec3(
			clampUnpackedFloat(vFx.r),
			clampUnpackedFloat(vFx.g),
			clampUnpackedFloat(vFx.b)
		);
		#else
		vFx = spriteFx;
		#endif
	#endif


	// Transfer the position to the fragment shader, if needed
	#if defined(USE_VARYING_POSITION)
	vPosition = position.xy;
	#endif

	// Handle negative scales directly onto the UVs
	vec2 signs = sign(meshCoords.zw);
	vUv = ((uv.xy - 0.5) * signs.xy + 0.5) * texCoords.zw + texCoords.xy;

	// Apply scales and atlas offsets to the mesh vertices
	vec3 transformed = position;
	transformed.xy = transformed.xy * meshCoords.zw + meshCoords.xy;

	// Apply the instance matrix
	mat4 instanceMatrix = getInstanceMatrix(instancePos, instanceQt, vec3(1.) );
	vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(transformed, 1.);

	#include <fog_vertex>

	// For billboarding — skip matrix multiply + trig for non-billboard sprites
	if (billboard > 0.0) {
		vec4 bmvPosition = modelViewMatrix * instanceMatrix * identityVec4;
		float cosQt = cos(instanceQt.x);
		float sinQt = sin(instanceQt.x);
		bmvPosition.x += cosQt * transformed.x - sinQt * transformed.y;
		bmvPosition.y += sinQt * transformed.x + cosQt * transformed.y;
		mvPosition = bmvPosition;
	}

	gl_Position = projectionMatrix * mvPosition;
}
