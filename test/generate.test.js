import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const cli = fileURLToPath(new URL("../cli.js", import.meta.url));
const folderQuestion = "타입과 SDK를 어느 폴더에 생성할까요?";
const overwriteQuestion = "현재 스키마로 다시 생성할까요?";
const schema = "table posts {\n id auto\n title varchar(30) NOT NULL\n}\n";

// clack은 긴 줄을 터미널 박스 너비에 맞춰 줄바꿈하면서 "\n│  " 같은 테두리를 끼워 넣는다.
// 그 흔적을 지우면 원래 한 줄이었던 텍스트(예: 긴 경로)를 다시 이어붙여 비교할 수 있다.
function unwrap(text) {
  return text
    .replace(/\x1b\[[0-9;]*[A-Za-z]/g, "")
    .replace(/\n[│◆◇●■└┌]\s*/g, "");
}

async function createProject(t) {
  const cwd = await mkdtemp(join(tmpdir(), "nanuk-generate-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await writeFile(join(cwd, "schema.nanuk"), schema);
  return cwd;
}

// 질문이 출력된 뒤 답한다. 여러 질문의 답을 미리 보내 readline이 잃어버리지 않게 한다.
function runGenerate(cwd, answers = []) {
  return new Promise((resolveResult, reject) => {
    const child = spawn(process.execPath, [cli, "generate"], { cwd });
    let stdout = "";
    let stderr = "";
    let nextAnswer = 0;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, 8000);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (text) => {
      stdout += text;
      const answer = answers[nextAnswer];
      if (answer && stdout.includes(answer.question)) {
        nextAnswer += 1;
        // clack은 \r(return)만 Enter로 인식하고 \n(enter)은 제출하지 않는다.
        child.stdin.write(answer.text + "\r");
        // stdin을 열어두면 clack이 더 입력을 기다리며 프로세스가 종료되지 않는다.
        if (nextAnswer === answers.length) child.stdin.end();
      }
    });
    child.stderr.on("data", (text) => { stderr += text; });
    child.stdin.on("error", (err) => {
      if (err.code !== "EPIPE") reject(err);
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      if (timedOut) {
        reject(new Error("generate 질문 또는 종료 대기 시간 초과\n" + stdout + stderr));
        return;
      }
      resolveResult({ code, signal, stdout, stderr, answered: nextAnswer });
    });
  });
}

async function assertGenerated(path) {
  const text = await readFile(path, "utf8");
  assert.match(text, /export type Tables/);
  assert.match(text, /"posts"/);
  assert.match(text, /export function createClient/);
}

test("generate는 저장된 경로를 질문 없이 재사용하고 설정을 보존한다", async (t) => {
  const cwd = await createProject(t);
  const configText = '{ "sdkOutputDir": "./frontend/src", "userNote": "keep" }\n';
  await writeFile(join(cwd, "nanuk.config.json"), configText);
  const result = await runGenerate(cwd);
  assert.equal(result.code, 0, result.stdout + result.stderr);
  assert.equal(result.stderr, "");
  assert.ok(!result.stdout.includes(folderQuestion));
  await assertGenerated(join(cwd, "frontend/src/nanuk.generated.ts"));
  assert.equal(existsSync(join(cwd, "nanuk.generated.ts")), false);
  assert.equal(await readFile(join(cwd, "nanuk.config.json"), "utf8"), configText);
});

for (const answer of ["", "  ./프론트 폴더/src  "]) {
  test(`generate 첫 실행은 ${JSON.stringify(answer)} 경로를 생성 후 저장한다`, async (t) => {
    const cwd = await createProject(t);
    const result = await runGenerate(cwd, [{ question: folderQuestion, text: answer }]);
    assert.equal(result.code, 0, result.stdout + result.stderr);
    assert.equal(result.answered, 1);
    const outputDir = answer === "" ? "." : "./프론트 폴더/src";
    await assertGenerated(resolve(cwd, outputDir, "nanuk.generated.ts"));
    assert.deepEqual(JSON.parse(await readFile(join(cwd, "nanuk.config.json"), "utf8")), {
      sdkOutputDir: outputDir,
    });
  });
}

test("설정 경로를 바꾸면 새 폴더를 사용하고 이전 SDK와 사용자 파일은 보존한다", async (t) => {
  const cwd = await createProject(t);
  const configPath = join(cwd, "nanuk.config.json");
  await writeFile(configPath, JSON.stringify({ sdkOutputDir: "old" }));
  assert.equal((await runGenerate(cwd)).code, 0);
  const oldSdkPath = join(cwd, "old/nanuk.generated.ts");
  const oldSdk = await readFile(oldSdkPath, "utf8");
  await writeFile(join(cwd, "my-app.ts"), "// user code");
  const absoluteDir = join(cwd, "new sdk");
  await writeFile(configPath, JSON.stringify({ sdkOutputDir: absoluteDir }));
  const result = await runGenerate(cwd);
  assert.equal(result.code, 0, result.stderr);
  assert.ok(!result.stdout.includes(folderQuestion));
  await assertGenerated(join(absoluteDir, "nanuk.generated.ts"));
  assert.equal(await readFile(oldSdkPath, "utf8"), oldSdk);
  assert.equal(await readFile(join(cwd, "my-app.ts"), "utf8"), "// user code");
});

test("잘못된 설정은 안내 후 종료 1이며 SDK와 설정을 변경하지 않는다", async (t) => {
  for (const config of [null, [], "sdk", 1, false, {},
    { sdkOutputDir: null }, { sdkOutputDir: 3000 }, { sdkOutputDir: false },
    { sdkOutputDir: [] }, { sdkOutputDir: {} }, { sdkOutputDir: "" },
    { sdkOutputDir: " \t " }]) {
    await t.test(JSON.stringify(config), async (t) => {
      const cwd = await createProject(t);
      const configText = JSON.stringify(config);
      await writeFile(join(cwd, "nanuk.config.json"), configText);
      await writeFile(join(cwd, "nanuk.generated.ts"), "// keep my SDK");
      const result = await runGenerate(cwd);
      assert.equal(result.code, 1, result.stdout + result.stderr);
      assert.match(result.stdout, /nanuk\.config\.json/);
      assert.ok(!result.stdout.includes(folderQuestion));
      assert.ok(!result.stdout.includes(overwriteQuestion));
      assert.equal(await readFile(join(cwd, "nanuk.generated.ts"), "utf8"), "// keep my SDK");
      assert.equal(await readFile(join(cwd, "nanuk.config.json"), "utf8"), configText);
    });
  }
});

test("깨진 JSON은 설정 파일의 JSON 오류로 안내한다", async (t) => {
  const cwd = await createProject(t);
  const configText = '{"sdkOutputDir":';
  await writeFile(join(cwd, "nanuk.config.json"), configText);
  const result = await runGenerate(cwd);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /nanuk\.config\.json.*JSON/);
  assert.equal(existsSync(join(cwd, "nanuk.generated.ts")), false);
  assert.equal(await readFile(join(cwd, "nanuk.config.json"), "utf8"), configText);
});

for (const answer of ["n", "", " Y "]) {
  test(`기존 SDK 재생성 ${JSON.stringify(answer)}는 선택한 동작만 수행한다`, async (t) => {
    const cwd = await createProject(t);
    const configPath = join(cwd, "nanuk.config.json");
    const configText = '{"sdkOutputDir":"sdk"}\n';
    await writeFile(configPath, configText);
    await mkdir(join(cwd, "sdk"));
    const output = join(cwd, "sdk/nanuk.generated.ts");
    await writeFile(output, "// keep my SDK");
    const result = await runGenerate(cwd, [{ question: overwriteQuestion, text: answer }]);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.answered, 1);
    assert.ok(unwrap(result.stdout).includes(output));
    assert.ok(!result.stdout.includes(folderQuestion));
    if (answer === " Y ") await assertGenerated(output);
    else assert.equal(await readFile(output, "utf8"), "// keep my SDK");
    assert.equal(await readFile(configPath, "utf8"), configText);
  });
}

test("설정 없는 첫 실행에서 재생성을 거절하면 설정도 만들지 않는다", async (t) => {
  const cwd = await createProject(t);
  await writeFile(join(cwd, "nanuk.generated.ts"), "// keep my SDK");
  const result = await runGenerate(cwd, [
    { question: folderQuestion, text: "" },
    { question: overwriteQuestion, text: "n" },
  ]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.answered, 2);
  assert.equal(existsSync(join(cwd, "nanuk.config.json")), false);
  assert.equal(await readFile(join(cwd, "nanuk.generated.ts"), "utf8"), "// keep my SDK");
});

test("SDK 저장 실패는 출력 경로 오류로 안내하고 설정을 만들지 않는다", async (t) => {
  const cwd = await createProject(t);
  await writeFile(join(cwd, "blocked"), "not a directory");
  const result = await runGenerate(cwd, [{ question: folderQuestion, text: "blocked/nested" }]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /SDK.*저장/);
  assert.ok(unwrap(result.stdout).includes(join(cwd, "blocked/nested/nanuk.generated.ts")));
  assert.equal(existsSync(join(cwd, "nanuk.config.json")), false);
  assert.equal(await readFile(join(cwd, "blocked"), "utf8"), "not a directory");
});

test("스키마가 없으면 질문이나 설정 저장 전에 중단한다", async (t) => {
  const cwd = await createProject(t);
  await rm(join(cwd, "schema.nanuk"));
  const result = await runGenerate(cwd);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /schema\.nanuk.*없/);
  assert.equal(result.stderr, "");
  assert.equal(existsSync(join(cwd, "nanuk.config.json")), false);
});
