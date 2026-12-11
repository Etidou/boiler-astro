uniform float uTime;

varying vec2 vUv;

void main() {
	gl_FragColor = vec4(vUv.x * sin(uTime * .5), vUv.y * cos(uTime * 2.),0.0,1.0);
}
