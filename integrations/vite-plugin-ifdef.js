// C-style conditional compilation for `/// #if / #else / #endif` and `/// #code` directives.
// See CLAUDE.md "Conditional compilation" for the syntax spec.

import { getEnvironmentDefines } from './environment.js';

const RE_IF = /^[ \t]*\/\/\/[ \t]*#if[ \t]+(.+?)[ \t]*$/;
const RE_ELSE = /^[ \t]*\/\/\/[ \t]*#else[ \t]*$/;
const RE_ENDIF = /^[ \t]*\/\/\/[ \t]*#endif[ \t]*$/;
const RE_CODE = /^([ \t]*)\/\/\/[ \t]*#code[ \t]?(.*)$/;

function evalConditionFactory(defines) {
	const keys = Object.keys(defines);
	const values = Object.values(defines);
	const cache = new Map();

	return function evalCondition(expr) {
		if (cache.has(expr)) return cache.get(expr);
		let result;
		try {
			result = !!new Function(...keys, `return (${expr});`)(...values);
		} catch {
			result = false;
		}
		cache.set(expr, result);
		return result;
	};
}

function stripIfdef(source, defines) {
	const evalCondition = evalConditionFactory(defines);
	const lines = source.split('\n');
	const out = [];
	const stack = [];

	const isActive = () => stack.every(frame => frame.active);

	for (const line of lines) {
		const ifMatch = line.match(RE_IF);
		if (ifMatch) {
			const parentActive = isActive();
			const branchVal = parentActive ? evalCondition(ifMatch[1]) : false;
			stack.push({ parentActive, active: parentActive && branchVal, branchVal });
			continue;
		}

		if (RE_ELSE.test(line)) {
			const frame = stack[stack.length - 1];
			if (frame) frame.active = frame.parentActive && !frame.branchVal;
			continue;
		}

		if (RE_ENDIF.test(line)) {
			stack.pop();
			continue;
		}

		if (!isActive()) continue;

		const codeMatch = line.match(RE_CODE);
		out.push(codeMatch ? codeMatch[1] + codeMatch[2] : line);
	}

	return out.join('\n');
}

export default function vitePluginIfdef() {
	let defines = {};

	return {
		name: 'vite-plugin-ifdef',
		enforce: 'pre',
		configResolved(config) {
			defines = getEnvironmentDefines(config.mode);
		},
		transform(code, id) {
			const file = id.split('?')[0];
			if (!file.endsWith('.js') || file.includes('/node_modules/')) return;
			if (!code.includes('#if') && !code.includes('#code')) return;

			const result = stripIfdef(code, defines);
			if (result === code) return;

			return { code: result, map: null };
		}
	};
}
