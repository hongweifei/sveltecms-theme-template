/**
 * theme.config.ts 身份读取：`theme/theme.config.ts` 是唯一真源，但它是 TypeScript
 * 源码，脚本不能直接 import（要经 esbuild，且宿主视角下它尚未装配）。
 *
 * 这里用「只读源码文本」的方式解析。主题配置有两种都能通过 svelte-check 的写法：
 *
 *   export default { name: 'x', version: '1.0.0', … }
 *   const theme = { name: 'x', … }; export default theme;
 *
 * 早期脚本只认第一种，第二种会在装配期报「未找到 config.name」——失败发生在
 * pnpm dev / CI 的 ensure 步骤，不在类型检查里，因此很难在写的时候就发现。
 * 这里两种都认。
 *
 * 引号同样放宽到单引号、双引号、反引号：格式化器可以随时改掉它们，而打包/装配
 * 脚本不该跟着变脆。
 */

/**
 * 读取主题身份（name + version 必填，缺失即抛错）。
 * @param {string} source theme.config.ts 源码
 * @returns {{ name: string, version: string }}
 */
export function readThemeIdentity(source) {
	// 优先在 export default { 之后找（最常见形态）；找不到再全文找（常量 + 导出形态）。
	const anchor = /export\s+default\s*\{/.exec(source);
	const scopes = anchor ? [source.slice(anchor.index), source] : [source];

	for (const scope of scopes) {
		const window = scope.slice(0, 1600);
		const name = /\bname\s*:\s*(['"`])([^'"`]+)\1/.exec(window)?.[2]?.trim();
		const version = /\bversion\s*:\s*(['"`])([^'"`]+)\1/.exec(window)?.[2]?.trim();
		if (name && version) return { name, version };
	}

	throw new Error('theme.config.ts 未找到 name/version 字段');
}

/** 主题名约束：kebab-case，与宿主 zip 安装的字符集校验同口径 */
export const THEME_NAME_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
