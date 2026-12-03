/**
 * theme.config.ts 身份读取：`theme/theme.config.ts` 是唯一真源，但它是 TypeScript
 * 源码，脚本不能直接 import（要经 esbuild，且宿主视角下它尚未装配）。
 *
 * 这里用「只读源码文本」的方式解析。主题配置有两种都能通过 svelte-check 的写法：
 *
 *   export default { name: 'x', version: '1.0.0', … }
 *   const theme = { name: 'x', … }; export default theme;
 *
 * 两种都认。
 *
 * 对象范围按花括号配对确定，不按字符数截断：配置体长短由作者决定（抽常量、
 * 加注释、多语言默认值都会让它变长），固定窗口会在某次正常改动后突然读不到
 * name，报错却指向一个无关的位置。
 *
 * 引号同样放宽到单引号、双引号、反引号：格式化器可以随时改掉它们，而打包/装配
 * 脚本不该跟着变脆。
 */

/**
 * 从 `start`（指向 `{`）开始找配对的 `}`，跳过字符串与注释。
 *
 * 手写扫描而不是数括号差：字符串里出现 `}`、注释里有 `{` 都会让计数偏掉，
 * 而配置体里恰好常有这类字符（文案、正则）。
 */
function objectRangeAt(source, start) {
	let depth = 0;
	let quote = null;
	let inLineComment = false;
	let inBlockComment = false;

	for (let i = start; i < source.length; i += 1) {
		const char = source[i];
		const next = source[i + 1];

		if (inLineComment) {
			if (char === '\n') inLineComment = false;
			continue;
		}
		if (inBlockComment) {
			if (char === '*' && next === '/') {
				inBlockComment = false;
				i += 1;
			}
			continue;
		}
		if (quote) {
			if (char === '\\') {
				i += 1;
				continue;
			}
			if (char === quote) quote = null;
			continue;
		}

		if (char === '/' && next === '/') {
			inLineComment = true;
			i += 1;
			continue;
		}
		if (char === '/' && next === '*') {
			inBlockComment = true;
			i += 1;
			continue;
		}
		if (char === "'" || char === '"' || char === '`') {
			quote = char;
			continue;
		}
		if (char === '{') depth += 1;
		else if (char === '}') {
			depth -= 1;
			if (depth === 0) return source.slice(start, i + 1);
		}
	}
	return null;
}

/**
 * 把注释抹成空格，保留长度与换行（后续按下标定位仍成立）。
 *
 * 注释里常有示例配置（`// name: 'x', version: '1.0.0'`），直接在原文上正则
 * 会匹配到注释里的假值。字符串内的 `//` 与 `/*` 不算注释，因此要跟踪引号。
 */
function stripComments(source) {
	let out = '';
	let quote = null;
	let inLineComment = false;
	let inBlockComment = false;

	for (let i = 0; i < source.length; i += 1) {
		const char = source[i];
		const next = source[i + 1];

		if (inLineComment) {
			if (char === '\n') {
				inLineComment = false;
				out += char;
			} else {
				out += ' ';
			}
			continue;
		}
		if (inBlockComment) {
			if (char === '*' && next === '/') {
				inBlockComment = false;
				out += '  ';
				i += 1;
			} else {
				out += char === '\n' ? '\n' : ' ';
			}
			continue;
		}
		if (quote) {
			out += char;
			if (char === '\\' && i + 1 < source.length) {
				out += source[i + 1];
				i += 1;
			} else if (char === quote) {
				quote = null;
			}
			continue;
		}
		if (char === '/' && next === '/') {
			inLineComment = true;
			out += '  ';
			i += 1;
			continue;
		}
		if (char === '/' && next === '*') {
			inBlockComment = true;
			out += '  ';
			i += 1;
			continue;
		}
		if (char === "'" || char === '"' || char === '`') quote = char;
		out += char;
	}
	return out;
}

/**
 * 读取主题身份（name + version 必填，缺失即抛错）。
 * @param {string} source theme.config.ts 源码
 * @returns {{ name: string, version: string }}
 */
export function readThemeIdentity(rawSource) {
	// 注释先行清除：注释里的示例配置会抢在真实字段之前被匹配到
	const source = stripComments(rawSource);

	// 形态一：`export default { … }`——按花括号取整段配置体
	const candidates = [];
	const inline = /export\s+default\s*\{/.exec(source);
	if (inline) {
		const body = objectRangeAt(source, inline.index + inline[0].length - 1);
		if (body) candidates.push(body);
	}

	// 形态二：`const x = { … }; export default x;`——全文兜底
	candidates.push(source);

	for (const scope of candidates) {
		const name = /\bname\s*:\s*(['"`])([^'"`]+)\1/.exec(scope)?.[2]?.trim();
		const version = /\bversion\s*:\s*(['"`])([^'"`]+)\1/.exec(scope)?.[2]?.trim();
		// name/version 可能被注释里的示例抢先匹配，因此要求两者都拿到才算成功
		if (name && version) return { name, version };
	}

	throw new Error('theme.config.ts 未找到 name/version 字段');
}

/** 主题名约束：kebab-case，与宿主 zip 安装的字符集校验同口径 */
export const THEME_NAME_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
