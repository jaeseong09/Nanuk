// 명시적으로 실행하는 실제 MySQL 검사: node --test test/api-docs-mysql.mjs
// 저장소 .env의 로컬 접속 정보만 읽고, 고유한 임시 DB를 생성·삭제한다.
import "reflect-metadata";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { parseSchema } from "../src/schema/parse-schema.js";
import { buildCreateTableSql } from "../src/schema/build-create-table-sql.js";

const projectDir = fileURLToPath(new URL("../", import.meta.url));
const schemaText = `table users {
 id auto
 name varchar(20) NOT NULL
}
table posts {
 id auto
 user_id int NOT NULL ref users.id
 title varchar(20) NOT NULL
 content text
}
table labels {
 label varchar(20) NOT NULL
}
table counters {
 id auto
}
table 기록#?% {
 entry_id auto
 a|b varchar(20) NOT NULL
 <tag> text
}
table empty_text {
 id auto
 blank varchar(0) NOT NULL
}
table unavailable {
 id auto
}
`;

function readRoutes(markdown) {
  return [...markdown.matchAll(/^### (GET|POST|PATCH|DELETE) (\S+)\n([\s\S]*?)(?=^### |^## |$(?![\s\S]))/gm)].map((match) => ({
    method: match[1], path: match[2],
    status: Number(match[3].match(/성공 상태: (\d+)/)?.[1]),
    examples: [...match[3].matchAll(/~~~json\n([\s\S]*?)\n~~~/g)].map((block) => JSON.parse(block[1])),
  }));
}

test("생성 명세서의 JSON·상태 코드를 실제 Nest API와 MySQL에서 대조", { timeout: 60000 }, async (t) => {
  const temporary = await mkdtemp(join(tmpdir(), "nanuk-docs-mysql-"));
  const previousCwd = process.cwd();
  const savedEnv = Object.fromEntries(["DB_HOST","DB_PORT","DB_USER","DB_PASSWORD","DB_NAME"].map((key) => [key,process.env[key]]));
  const dbName = "nanuk_docs_check_" + randomUUID().replaceAll("-", "");
  let admin, app, databaseCreated = false;
  t.after(async () => {
    try {
      if (app) await app.close();
    } finally {
      try {
        if (admin) {
          try {
            if (databaseCreated) {
              await admin.query("DROP DATABASE " + mysql.escapeId(dbName, true));
              const [remaining] = await admin.query("SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?", [dbName]);
              assert.equal(remaining.length, 0);
              t.diagnostic("임시 DB 삭제 확인 완료");
            }
          } finally { await admin.end(); }
        }
      } finally {
        process.chdir(previousCwd);
        for (const [key,value] of Object.entries(savedEnv)) {
          if (value === undefined) delete process.env[key]; else process.env[key] = value;
        }
        await rm(temporary, {recursive:true,force:true});
      }
    }
  });

  const config = dotenv.parse(await readFile(join(projectDir,".env")));
  assert.ok(["localhost","127.0.0.1","::1"].includes(config.DB_HOST), "로컬 MySQL에서만 실행합니다.");
  admin = await mysql.createConnection({host:config.DB_HOST,port:Number(config.DB_PORT),user:config.DB_USER,password:config.DB_PASSWORD,connectTimeout:3000});
  const [[version]] = await admin.query("SELECT VERSION() AS version");
  t.diagnostic("MySQL " + version.version);
  await admin.query("CREATE DATABASE " + mysql.escapeId(dbName,true) + " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  databaseCreated = true;
  await admin.query("USE " + mysql.escapeId(dbName,true));
  const tables = parseSchema(schemaText);
  assert.ok(tables);
  for (const table of tables) await admin.query(buildCreateTableSql(table.tableName, table.columns));

  await writeFile(join(temporary,"package.json"), '{"type":"module"}');
  await writeFile(join(temporary,"schema.nanuk"),schemaText);
  await symlink(join(projectDir,"node_modules"),join(temporary,"node_modules"));
  const built = spawnSync(join(projectDir,"node_modules/.bin/tsc"),["--project",join(projectDir,"tsconfig.json"),"--outDir",join(temporary,"dist")],{cwd:projectDir,encoding:"utf8",timeout:30000});
  assert.ifError(built.error);
  assert.equal(built.status,0,built.stdout+built.stderr);
  const generated = spawnSync(process.execPath,[join(projectDir,"cli.js"),"docs"],{cwd:temporary,encoding:"utf8",timeout:5000});
  assert.ifError(generated.error);
  assert.equal(generated.status,0,generated.stdout+generated.stderr);
  const markdown = await readFile(join(temporary,"nanuk.database.md"),"utf8");
  const routes = readRoutes(markdown);
  const load = (name) => import(pathToFileURL(join(temporary,"dist/server",name)).href);
  const { AppController } = await load("app.controller.js");
  const { AppService } = await load("app.service.js");
  const { DatabaseService } = await load("database.service.js");
  const { SchemaService } = await load("schema.service.js");
  for (const key of Object.keys(savedEnv)) process.env[key] = config[key] ?? "";
  process.env.DB_NAME = dbName;
  process.chdir(temporary);
  class TestModule {}
  Module({controllers:[AppController],providers:[AppService,DatabaseService,SchemaService]})(TestModule);
  app = await NestFactory.create(TestModule,{logger:false,abortOnError:false});
  await app.listen(0,"127.0.0.1");
  const base = await app.getUrl();
  async function request(method,path,body) {
    const response = await fetch(base+path,{
      method, signal:AbortSignal.timeout(5000),
      ...(body === undefined ? {} : {headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),
    });
    return {status:response.status,body:await response.json()};
  }
  function routeFor(method,name) {
    const path = "/"+encodeURIComponent(name)+(method === "PATCH" || method === "DELETE" ? "/:id" : "");
    const route = routes.find((route) => route.method === method && route.path === path);
    assert.ok(route, method+" "+path+" 문서 경로가 필요합니다.");
    return route;
  }

  const names = ["users","posts","labels","counters","기록#?%","empty_text"];
  for (const name of names) {
    await t.test(`GET ${name}: 빈 배열 응답`,async () => {
      const route = routeFor("GET",name);
      assert.deepEqual(await request(route.method,route.path),{status:route.status,body:[]});
    });
    await t.test(`POST ${name}: 문서 요청 예시를 보내 상태와 응답을 대조`,async () => {
      const route = routeFor("POST",name);
      assert.deepEqual(await request(route.method,route.path,route.examples[0]),{status:route.status,body:route.examples[1]});
    });
    await t.test(`GET ${name}: 문서 응답 예시와 저장된 행이 일치`,async () => {
      const route = routeFor("GET",name);
      assert.deepEqual(await request(route.method,route.path),{status:route.status,body:route.examples[0]});
    });
    const patch = routes.find((route) => route.method === "PATCH" && route.path === "/"+encodeURIComponent(name)+"/:id");
    if (patch?.examples.length) await t.test(`PATCH ${name}: 문서의 부분 수정 예시와 응답 일치`,async () => {
      assert.deepEqual(await request("PATCH",patch.path.replace(":id","1"),patch.examples[0]),{status:patch.status,body:patch.examples[1]});
    });
  }

  const errors = [
    ["미등록 테이블","GET","/missing",undefined,404],
    ["필수 컬럼 누락","POST","/users",{},400],
    ["auto 입력","POST","/users",{id:2,name:"예"},400],
    ["미등록 컬럼","POST","/users",{name:"예",unknown:1},400],
    ["문자열 타입 오류","POST","/users",{name:1},400],
    ["정수 타입 오류","POST","/posts",{user_id:"1",title:"예"},400],
    ["정수 범위 오류","POST","/posts",{user_id:2147483648,title:"예"},400],
    ["varchar 길이 초과","POST","/users",{name:"a".repeat(21)},400],
    ["text 바이트 초과","POST","/posts",{user_id:1,title:"예",content:"a".repeat(65536)},400],
    ["없는 외래키 부모 작성","POST","/posts",{user_id:999,title:"예"},400],
    ["없는 외래키 부모 수정","PATCH","/posts/1",{user_id:999},400],
    ["빈 PATCH","PATCH","/posts/1",{},400],
    ["NOT NULL에 null","PATCH","/posts/1",{title:null},400],
    ["잘못된 id","PATCH","/posts/0",{title:"예"},400],
    ["없는 행 수정","PATCH","/posts/999",{title:"예"},404],
    ["없는 행 삭제","DELETE","/posts/999",undefined,404],
    ["auto 없이 수정","PATCH","/labels/1",{label:"예"},400],
    ["auto 없이 삭제","DELETE","/labels/1",undefined,400],
    ["auto만 있는 테이블 수정","PATCH","/counters/1",{},400],
    ["참조 중인 부모 삭제","DELETE","/users/1",undefined,409],
  ];
  for (const [label,method,path,body,status] of errors) await t.test(`${label}: ${status}`,async () => {
    const response = await request(method,path,body);
    assert.equal(response.status,status);
    assert.equal(response.body.statusCode,status);
    assert.equal(typeof response.body.message,"string");
    assert.ok(markdown.includes(`| ${status} |`));
  });
  await t.test("실제 부분 수정과 null 허용 컬럼 저장, 나머지 값 유지",async () => {
    assert.equal((await request("PATCH","/posts/1",{title:"수정",content:null})).status,200);
    assert.deepEqual((await request("GET","/posts")).body,[{id:1,user_id:1,title:"수정",content:null}]);
  });
  await t.test("DB 처리 오류는 문서의 500에 해당",async () => {
    await admin.query("DROP TABLE unavailable");
    const response = await request("GET","/unavailable");
    assert.deepEqual(response,{status:500,body:{statusCode:500,message:"Internal server error"}});
    assert.ok(markdown.includes("| 500 |"));
  });
  for (const name of ["posts","users","counters","기록#?%","empty_text"]) await t.test(`DELETE ${name}: 문서 응답과 실제 삭제 결과 일치`,async () => {
    const route = routeFor("DELETE",name);
    assert.deepEqual(await request("DELETE",route.path.replace(":id","1")),{status:route.status,body:route.examples[0]});
    assert.deepEqual((await request("GET","/"+encodeURIComponent(name))).body,[]);
  });
});
