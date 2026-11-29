import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/**
 * 测试配置：宿主框架在仓内 .sveltecms/（ensure-host 自动装配），#lib 解析到
 * .sveltecms/src/lib，mock 别名复用宿主 __mocks__。pnpm test 已前置 ensure。
 *
 * 别名必须与宿主实际拥有的 __mocks__ 文件一一对应（SvelteKit 3 迁移时
 * env.ts / app-environment.ts 已分别改名 env-private.ts / app-env.ts）。
 * 指向不存在的文件不会在加载期报错，而是等到某个测试恰好 import 了
 * `$app/env` 或 `$env/dynamic/private` 时才抛 Cannot find module——
 * 表现为「昨天还好好的测试今天全挂」，且报错点在框架代码里。故这里一次列全：
 *   $app/env              → app-env.ts（browser/dev/building/version）
 *   $app/env/private      → env-private.ts
 *   $app/state            → app-state.ts
 *   $env/dynamic/private  → env-private.ts（动态环境变量同源）
 *
 * 主题的模板与组件会 import 框架工具（csrf/toast 等），它们都读 `$app/env`，
 * 因此主题侧对这些别名的依赖比插件更重。
 */
const HOST = path.resolve(import.meta.dirname, '.sveltecms');
const mock = (file: string) => path.join(HOST, 'src/__mocks__', file);

export default defineConfig({
	resolve: {
		alias: {
			'#lib': path.join(HOST, 'src/lib'),
			$lib: path.join(HOST, 'src/lib'),
			'$app/env': mock('app-env.ts'),
			'$app/environment': mock('app-env.ts'),
			'$app/env/private': mock('env-private.ts'),
			'$app/state': mock('app-state.ts'),
			'$env/dynamic/private': mock('env-private.ts')
		}
	},
	// 组件渲染测试（svelte/server render）需要 Svelte 编译器；纯逻辑测试不受影响
	plugins: [
		svelte({
			compilerOptions: { runes: true },
			preprocess: [vitePreprocess()]
		})
	],
	test: {
		// theme/ 是主题测试；scripts/lib 是装配脚本的纯函数（config 身份解析等）
		include: ['theme/**/*.test.ts', 'scripts/lib/**/*.test.mjs'],
		environment: 'node',
		globals: false,
		testTimeout: 30000,
		hookTimeout: 30000
	}
});
