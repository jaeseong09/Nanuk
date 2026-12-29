import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, cp, copyFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const projectDir = fileURLToPath(new URL('../', import.meta.url));

async function fixture(t) {
  const temporary = await mkdtemp(join(tmpdir(), 'nanuk-dev-command-'));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  // 공백·한글 경로에서도 실행 폴더와 Nanuk 패키지 폴더를 구분한다.
  const packageDir = join(temporary, '패키지 폴더');
  const cwd = join(temporary, '작업 폴더');
  await mkdir(packageDir, { recursive: true });
  await mkdir(join(cwd, 'dist/server'), { recursive: true });
  await writeFile(join(packageDir, 'package.json'), '{"type":"module"}');
  await copyFile(join(projectDir, 'cli.js'), join(packageDir, 'cli.js'));
  await cp(join(projectDir, 'src'), join(packageDir, 'src'), { recursive: true });
  await symlink(join(projectDir, 'node_modules'), join(packageDir, 'node_modules'));
  await writeFile(join(cwd, 'dist/server/main.js'), 'throw new Error("작업 폴더의 dist를 실행하면 안 됩니다");\n');
  return { packageDir, cwd };
}

function runCLI({ packageDir, cwd }, command) {
  const result = spawnSync(process.execPath, [join(packageDir, 'cli.js'), command], {
    cwd, encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

test('dev: 패키지의 빌드 파일이 없으면 안내 후 1로 종료한다', async (t) => {
  const files = await fixture(t);
  const result = runCLI(files, 'dev');
  assert.equal(result.status, 1);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /서버 빌드 파일이 없습니다/);
  assert.match(result.stdout, /Nanuk 소스 폴더.*npx tsc/);
  assert.doesNotMatch(result.stdout, /ERR_MODULE_NOT_FOUND|작업 폴더의 dist를 실행하면 안 됩니다/);
});

test('dev: 실행 폴더와 무관하게 패키지의 default 시작 함수를 호출한다', async (t) => {
  const files = await fixture(t);
  await mkdir(join(files.packageDir, 'dist/server'), { recursive: true });
  // 실제 서버·DB를 시작하지 않고, CLI가 올바른 함수를 호출했는지 확인한다.
  await writeFile(join(files.packageDir, 'dist/server/main.js'),
    'export default async function bootstrap() { console.log("테스트 서버 함수 호출됨"); }\n');
  const result = runCLI(files, 'dev');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  // log.info가 장식 문자를 덧붙이므로 바이트 단위 일치 대신 내용·순서만 확인한다.
  assert.match(result.stdout, /개발 서버를 시작합니다/);
  assert.match(result.stdout, /테스트 서버 함수 호출됨/);
  assert.ok(
    result.stdout.indexOf('개발 서버를 시작합니다') <
      result.stdout.indexOf('테스트 서버 함수 호출됨'),
  );
});

test('빌드가 없어도 도움말·잘못된 명령 처리는 서버를 불러오지 않는다', async (t) => {
  const files = await fixture(t);
  const help = runCLI(files, '--help');
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /nanuk dev/);
  assert.doesNotMatch(help.stdout, /개발 서버를 시작합니다/);
  assert.equal(help.stderr, '');
  const unknown = runCLI(files, 'hello');
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /지원하지 않는 명령어입니다/);
  assert.doesNotMatch(unknown.stderr, /서버 빌드 파일이 없습니다|ERR_MODULE_NOT_FOUND/);
  assert.equal(unknown.stdout, '');
});
