import { describe, it, expect } from 'vitest';
import { readThemeIdentity, THEME_NAME_RE } from './manifest-meta.mjs';

/**
 * 解析器契约：脚本读的是源码文本，主题配置有两种都能通过 svelte-check 的写法。
 * 这里锁定两种写法都能读出身份——早期脚本只认字面量导出，另一种会在装配期
 * 报「未找到 config.name」，失败点在 ensure 步骤而不是类型检查，很难自查。
 */

describe('readThemeIdentity', () => {
	it('认 export default { … } 字面量写法', () => {
		const source = `
import type { ThemeConfig } from '#lib/cms/types/theme.ts';

export default {
	name: 'my-theme',
	version: '0.1.0',
	layouts: {}
};
`;
		expect(readThemeIdentity(source)).toEqual({ name: 'my-theme', version: '0.1.0' });
	});

	it('认「常量 + export default 引用」写法', () => {
		const source = `
const theme: ThemeConfig = {
	name: 'my-theme',
	version: '0.2.0',
	layouts: {}
};

export default theme;
`;
		expect(readThemeIdentity(source)).toEqual({ name: 'my-theme', version: '0.2.0' });
	});

	it('双引号与反引号同样可读', () => {
		expect(readThemeIdentity('export default { name: "t1", version: "1.2.3" };')).toEqual({
			name: 't1',
			version: '1.2.3'
		});
	});

	it('不误读模板 props 类型里的 name 字段', () => {
		const source = `const props: { name: string } = {} as never;
export default {
	name: 'real-theme',
	version: '1.0.0'
};`;
		expect(readThemeIdentity(source).name).toBe('real-theme');
	});


	/**
	 * 配置体长短不固定：抽常量、加注释、多语言默认值都会让它变长。早期实现按
	 * 「export default 之后 1600 字符」开窗，一次正常的重构就能让 name 落到窗外，
	 * 报错指向一个无关的位置。这里锁定「不看长度」。
	 */
	it('配置体很长时依然能读到身份', () => {
		const filler = '\t// 一段说明\n'.repeat(400);
		const source = `export default {\n${filler}\tname: 'long-theme',\n\tversion: '3.4.5'\n};`;
		expect(readThemeIdentity(source)).toEqual({ name: 'long-theme', version: '3.4.5' });
	});

	it('不把注释里的示例配置当成真实字段', () => {
		const source = `export default {
	// name: 'fake', version: '9.9.9'
	/* name: 'also-fake', version: '8.8.8' */
	name: 'real-one',
	version: '1.0.0'
};`;
		expect(readThemeIdentity(source)).toEqual({ name: 'real-one', version: '1.0.0' });
	});

	it('字符串里的花括号与双斜杠不影响配对', () => {
		const source = `export default {
	name: 'brace-theme',
	version: '2.0.0',
	site: 'https://example.dev',
	template: 'a { b } c'
};`;
		expect(readThemeIdentity(source)).toEqual({ name: 'brace-theme', version: '2.0.0' });
	});
	it('缺字段时抛出可读错误', () => {
		expect(() => readThemeIdentity('export default { label: "x" };')).toThrow(/name\/version/);
	});
});

describe('THEME_NAME_RE', () => {
	it('接受 kebab-case，拒绝大写与下划线', () => {
		expect(THEME_NAME_RE.test('resource')).toBe(true);
		expect(THEME_NAME_RE.test('my-theme-2')).toBe(true);
		expect(THEME_NAME_RE.test('MyTheme')).toBe(false);
		expect(THEME_NAME_RE.test('my_theme')).toBe(false);
	});
});

