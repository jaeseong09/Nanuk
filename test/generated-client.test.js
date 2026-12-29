import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const projectDir = fileURLToPath(new URL("../", import.meta.url));

function runNode(args, cwd, input) {
  const result = spawnSync(process.execPath, args, {
    cwd,
    input,
    encoding: "utf8",
    timeout: 15000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

test("생성된 SDK의 CRUD 요청 주소와 deleteRow", async (t) => {
  const temporary = await mkdtemp(join(tmpdir(), "nanuk-delete-sdk-"));
  t.after(() => rm(temporary, { recursive: true, force: true }));

  // 실제 generate 명령으로 만든 파일을 컴파일해 검사한다.
  await writeFile(join(temporary, "package.json"), '{"type":"module"}');
  await writeFile(
    join(temporary, "schema.nanuk"),
    [
      "table posts {",
      "  id auto",
      "  title varchar(100) NOT NULL",
      "}",
      "",
      "table 게시글 {",
      "  id auto",
      "}",
    ].join("\n"),
  );
  // 출력 폴더 질문에 엔터로 답해 현재 임시 폴더를 사용한다.
  // clack은 \r(return)만 Enter로 인식하고 \n(enter)은 제출하지 않는다.
  runNode([join(projectDir, "cli.js"), "generate"], temporary, "\r");

  await writeFile(
    join(temporary, "check.ts"),
    [
      'import { createClient } from "./nanuk.generated.js";',
      'const client = createClient("http://127.0.0.1:3000");',
      "async function checkTypes() {",
      '  const result = await client.deleteRow("posts", 3);',
      "  const id: number = result.id;",
      "  // @ts-expect-error 스키마에 없는 테이블",
      '  await client.deleteRow("missing_table", 3);',
      "  // @ts-expect-error 행 ID는 숫자",
      '  await client.deleteRow("posts", "3");',
      "  // @ts-expect-error 삭제에는 데이터 본문을 받지 않는다",
      '  await client.deleteRow("posts", 3, { title: "글" });',
      "  // @ts-expect-error 반환 ID가 any나 문자열이면 안 된다",
      "  result.id.trim();",
      "  // @ts-expect-error 삭제 응답에 행 전체가 들어 있지 않다",
      "  result.title;",
      "}",
    ].join("\n"),
  );
  await writeFile(
    join(temporary, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        types: [],
        skipLibCheck: true,
        target: "ES2022",
        module: "NodeNext",
        lib: ["ES2022", "DOM"],
        outDir: "./dist",
        noEmitOnError: true,
      },
      files: ["check.ts"],
    }),
  );
  runNode(
    [
      join(projectDir, "node_modules/typescript/bin/tsc"),
      "--project",
      join(temporary, "tsconfig.json"),
    ],
    temporary,
  );
  const { createClient } = await import(
    pathToFileURL(join(temporary, "dist/nanuk.generated.js")).href
  );
  const client = createClient("http://127.0.0.1:3000");

  // 주소 끝의 슬래시 수와 관계없이 네 CRUD 요청 경로가 같아야 한다.
  for (const { baseUrl, collectionUrl, rowUrl } of [
    {
      baseUrl: "http://127.0.0.1:3000",
      collectionUrl: "http://127.0.0.1:3000/posts",
      rowUrl: "http://127.0.0.1:3000/posts/3",
    },
    {
      baseUrl: "http://127.0.0.1:3000/",
      collectionUrl: "http://127.0.0.1:3000/posts",
      rowUrl: "http://127.0.0.1:3000/posts/3",
    },
    {
      baseUrl: "http://127.0.0.1:3000///",
      collectionUrl: "http://127.0.0.1:3000/posts",
      rowUrl: "http://127.0.0.1:3000/posts/3",
    },
    {
      baseUrl: "https://example.test/api/v1/",
      collectionUrl: "https://example.test/api/v1/posts",
      rowUrl: "https://example.test/api/v1/posts/3",
    },
  ]) {
    await t.test("CRUD 요청 주소를 올바르게 만든다: " + baseUrl, async (t) => {
      const requests = [];
      t.mock.method(globalThis, "fetch", async (url, options) => {
        const method = options?.method ?? "GET";
        requests.push({ url, method });
        return new Response(method === "GET" ? "[]" : '{"id":3}', {
          status: method === "POST" ? 201 : 200,
        });
      });
      const api = createClient(baseUrl);

      await api.getRows("posts");
      await api.createRow("posts", { title: "작성" });
      await api.updateRow("posts", 3, { title: "수정" });
      await api.deleteRow("posts", 3);

      assert.deepEqual(requests, [
        { url: collectionUrl, method: "GET" },
        { url: collectionUrl, method: "POST" },
        { url: rowUrl, method: "PATCH" },
        { url: rowUrl, method: "DELETE" },
      ]);
    });
  }

  // 외부 통신만 대체하고, 생성된 SDK와 Response.json()은 그대로 실행한다.
  await t.test("행 ID가 포함된 DELETE 요청을 보내고 결과를 반환한다", async (t) => {
    let request;
    t.mock.method(globalThis, "fetch", async (url, options) => {
      request = { url, options };
      return new Response('{"id":3}', { status: 200 });
    });

    const result = await client.deleteRow("posts", 3);
    assert.equal(request.url, "http://127.0.0.1:3000/posts/3");
    assert.equal(request.options.method, "DELETE");
    assert.equal(request.options.body, undefined);
    assert.deepEqual(result, { id: 3 });
  });

  await t.test("테이블 이름을 URL 인코딩하고 전달된 행 ID를 사용한다", async (t) => {
    let requestUrl;
    t.mock.method(globalThis, "fetch", async (url) => {
      requestUrl = url;
      return new Response('{"id":17}', { status: 200 });
    });

    assert.deepEqual(await client.deleteRow("게시글", 17), { id: 17 });
    assert.equal(
      requestUrl,
      "http://127.0.0.1:3000/%EA%B2%8C%EC%8B%9C%EA%B8%80/17",
    );
  });

  for (const status of [400, 404, 409, 500]) {
    await t.test("HTTP " + status + " 응답을 삭제 실패로 전달한다", async (t) => {
      t.mock.method(globalThis, "fetch", async () =>
        new Response(JSON.stringify({ message: "요청 처리 실패" }), { status }),
      );

      await assert.rejects(
        () => client.deleteRow("posts", 3),
        (err) =>
          err instanceof Error &&
          err.message.includes("삭제") &&
          err.message.includes(String(status)),
      );
    });
  }

  await t.test("네트워크 오류를 호출한 쪽으로 전달한다", async (t) => {
    const networkError = new TypeError("Failed to fetch");
    t.mock.method(globalThis, "fetch", async () => {
      throw networkError;
    });

    await assert.rejects(
      () => client.deleteRow("posts", 3),
      (err) => err === networkError,
    );
  });
});
