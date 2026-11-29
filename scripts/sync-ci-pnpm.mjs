/**
 * 把 CI 里的 pnpm 版本对齐到 package.json 的 packageManager。
 *
 * 单独写成脚本而不是手改：两个仓库的多份 workflow 都各自写了一次版本号，
 * 与 packageManager 双写必然漂移（实际就漂过：模板声明 12.21.0，CI 还钉 11.24.0）。
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const match = /^pnpm@(.+)$/.exec(pkg.packageManager ?? '');
if (!match) {
	console.error('[ci-pnpm] package.json 缺少 packageManager: pnpm@x.y.z');
	process.exit(1);
}
const version = match[1];
const dir = path.join(ROOT, '.github/workflows');

let changed = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))) {
	const abs = path.join(dir, file);
	const before = readFileSync(abs, 'utf8');
	// 只替换 pnpm/action-setup 步骤块内的 version: 行。
	// 块内可能夹 `if:` 等其他键，故按「从 uses 行起算的若干行」定位，不假设 with: 紧随其后。
	const after = before.replace(
		/(- uses: pnpm\/action-setup@v4[^\n]*\n(?:[ \t]+[^\n]*\n){0,4}?[ \t]+version:[ \t]*)(\S+)/g,
		`$1${version}`
	);
	if (after !== before) {
		writeFileSync(abs, after);
		changed++;
		console.log(`[ci-pnpm] ${file} → ${version}`);
	}
}
console.log(`[ci-pnpm] ${changed} 个文件已对齐到 pnpm@${version}`);
