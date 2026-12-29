import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildTableApiMarkdown, buildApiDocs } from "../src/schema/build-api-docs.js";

const auto = { name: "id", type: "auto", notNull: false };
const title = { name: "title", type: "varchar(20)", notNull: true };
const content = { name: "content", type: "text", notNull: false };
const table = { tableName: "posts", columns: [auto, title, content] };
const cli = fileURLToPath(new URL("../cli.js", import.meta.url));

// 생성된 Markdown에서 HTTP 메서드·경로·예시를 읽어 사용자가 보는 결과를 검사한다.
function readExamples(markdown) {
  return [...markdown.matchAll(/^### (GET|POST|PATCH|DELETE) (\S+)\n([\s\S]*?)(?=^### |^## |$(?![\s\S]))/gm)].map((match) => ({
    method: match[1], path: match[2], text: match[3],
    status: Number(match[3].match(/성공 상태: (\d+)/)?.[1]),
    json: [...match[3].matchAll(/~~~json\n([\s\S]*?)\n~~~/g)].map((block) => JSON.parse(block[1])),
  }));
}

test("CRUD 문서의 요청·응답 JSON은 실제 계약 형태를 따른다", () => {
  const routes = readExamples(buildTableApiMarkdown(table));
  assert.deepEqual(routes.map(({method,status}) => [method,status]), [["GET",200],["POST",201],["PATCH",200],["DELETE",200]]);
  assert.deepEqual(routes[0].json, [[{id:1,title:"예",content:"예"}]]);
  assert.deepEqual(routes[1].json, [{title:"예",content:"예"},{id:1}]);
  assert.deepEqual(routes[2].json, [{title:"예"},{id:1}]);
  assert.deepEqual(routes[3].json, [{id:1}]);
  assert.match(routes[2].text, /\| 선택 \|\n[ \t]*\n#### 요청 예시/);
});

test("auto가 없으면 POST 응답은 id 0이고 수정·삭제는 안내하지 않는다", () => {
  const routes = readExamples(buildTableApiMarkdown({tableName:"labels",columns:[title]}));
  assert.deepEqual(routes.map(({method}) => method), ["GET","POST"]);
  assert.deepEqual(routes[1].json[1], {id:0});
});

test("auto만 있는 테이블은 빈 POST를 허용하고 수정 불가 이유를 안내한다", () => {
  const routes = readExamples(buildTableApiMarkdown({tableName:"counters",columns:[auto]}));
  assert.deepEqual(routes[1].json[0], {});
  assert.deepEqual(routes[2].json, []);
  assert.match(routes[2].text, /수정 가능한 컬럼이 없/);
  assert.deepEqual(routes[3].json, [{id:1}]);
});

test("varchar(0)의 요청·조회 예시는 길이 제한을 지킨다", () => {
  const routes = readExamples(buildTableApiMarkdown({tableName:"empty",columns:[auto,{name:"blank",type:"varchar(0)",notNull:true}]}));
  assert.equal(routes[0].json[0][0].blank, "");
  assert.equal(routes[1].json[0].blank, "");
  assert.equal(routes[2].json[0].blank, "");
});

test("특수 테이블 이름은 URL로 인코딩하고 컬럼 이름은 Markdown 표를 보존한다", () => {
  const name = "기록#?%";
  const markdown = buildTableApiMarkdown({tableName:name,columns:[auto,{name:"a|b",type:"text",notNull:false},{name:"<tag>",type:"text",notNull:false}]});
  const routes = readExamples(markdown);
  assert.equal(routes[0].path, "/" + encodeURIComponent(name));
  assert.ok(markdown.includes("| a\\|b | text | 선택 |"));
  assert.ok(markdown.includes("| &lt;tag&gt; | text | 선택 |"));
  assert.equal(routes[1].json[0]["a|b"], "예");
  assert.equal(routes[1].json[0]["<tag>"], "예");
});

test("__proto__도 JSON 예시에서 실제 컬럼 키로 유지한다", () => {
  const routes = readExamples(buildTableApiMarkdown({tableName:"special",columns:[{name:"__proto__",type:"text",notNull:false}]}));
  assert.ok(Object.hasOwn(routes[1].json[0], "__proto__"));
  assert.equal(routes[1].json[0].__proto__, "예");
});

test("여러 테이블 문서에는 오류 표와 사용 조건을 한 번 안내한다", () => {
  const text = buildApiDocs([table,{tableName:"users",columns:[auto,title]}]);
  assert.equal((text.match(/^## 주요 오류$/gm) ?? []).length, 1);
  for (const status of [400,404,409,500]) assert.ok(text.includes(`| ${status} |`));
  assert.match(text, /NOT NULL/);
  assert.match(text, /부모 행/);
  assert.match(text, /API_PORT/);
});

test("docs CLI는 통합 문서와 기존 파일 보존을 처리한다", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "nanuk-docs-cli-"));
  t.after(() => rm(cwd,{recursive:true,force:true}));
  const run = (input = "") => {
    const result = spawnSync(process.execPath,[cli,"docs"],{cwd,input,encoding:"utf8",timeout:5000});
    assert.ifError(result.error);
    return result;
  };
  const output = join(cwd,"nanuk.database.md");
  const schema = join(cwd,"schema.nanuk");
  await t.test("스키마 누락 시 종료 코드 1, 출력 파일 없음", async () => {
    assert.equal(run().status,1);
    await assert.rejects(readFile(output),{code:"ENOENT"});
  });
  await writeFile(schema,"table posts {\n id auto\n title varchar(20) NOT NULL\n}\n");
  await t.test("DB 설정 없이 DB 표·ERD·API를 생성", async () => {
    assert.equal(run().status,0);
    const text = await readFile(output,"utf8");
    assert.ok(text.indexOf("# DB 명세서") < text.indexOf("## ERD"));
    assert.ok(text.indexOf("## ERD") < text.indexOf("# API 명세서"));
    assert.match(text,/```mermaid\nerDiagram/);
    assert.equal(readExamples(text).length,4);
  });
  // clack은 Enter를 \r(return)로만 인식한다. \n(enter)만 보내면 제출되지 않는다.
  for (const input of ["n\n","\r"]) await t.test(`일반 취소 ${JSON.stringify(input)}는 기존 파일 보존`, async () => {
    await writeFile(output,"keep my notes");
    assert.equal(run(input).status,0);
    assert.equal(await readFile(output,"utf8"),"keep my notes");
  });
  await t.test("Y와 앞뒤 공백을 허용해 재생성", async () => {
    assert.equal(run(" Y \n").status,0);
    assert.match(await readFile(output,"utf8"),/# API 명세서/);
  });
  await t.test("잘못된 스키마에서는 기존 문서 보존", async () => {
    await writeFile(output,"keep my notes");
    await writeFile(schema,"table broken {\n id unsupported\n}\n");
    assert.equal(run("y\n").status,1);
    assert.equal(await readFile(output,"utf8"),"keep my notes");
  });
});
