import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

// DB 조회와 쿼리는 대역을 사용한다. 파서·Service·Controller·HTTP와 생성·수정·삭제 SQL 및 응답 변환은 실제 코드로 검사한다.
const projectDir = fileURLToPath(new URL('../', import.meta.url));

test('스키마 기반 CRUD 입력 검사와 HTTP 응답', async (t) => {
  const temporary = await mkdtemp(join(tmpdir(), 'nanuk-server-api-'));
  const previousCwd = process.cwd();
  let app;
  t.after(async () => {
    try { if (app) await app.close(); }
    finally {
      process.chdir(previousCwd);
      await rm(temporary, { recursive: true, force: true });
    }
  });

  // 매 실행마다 현재 소스를 빌드하여 오래된 dist를 테스트하지 않는다.
  await writeFile(join(temporary, 'package.json'), '{"type":"module"}');
  await symlink(join(projectDir, 'node_modules'), join(temporary, 'node_modules'));
  const built = spawnSync(join(projectDir, 'node_modules/.bin/tsc'), [
    '--project', join(projectDir, 'tsconfig.json'), '--outDir', join(temporary, 'dist'),
  ], { cwd: projectDir, encoding: 'utf8', timeout: 30000 });
  assert.ifError(built.error);
  assert.equal(built.status, 0, built.stdout + built.stderr);
  const load = (name) => import(pathToFileURL(join(temporary, 'dist/server', name)).href);
  const { AppController } = await load('app.controller.js');
  const { AppService } = await load('app.service.js');
  const { DatabaseService } = await load('database.service.js');
  const { SchemaService } = await load('schema.service.js');

  await writeFile(join(temporary, 'schema.nanuk'), `table users {
  id auto
  name varchar(3) NOT NULL
  age int
  bio text
}
table posts {
  id auto
  user_id int NOT NULL ref users.id
  title varchar(5) NOT NULL
  content text
}
table records {
  record_id auto
  label varchar(5) NOT NULL
}
table labels {
  label varchar(5) NOT NULL
}
table order.log {
  entry_id auto
  odd\`name varchar(10) NOT NULL
}
`);
  process.chdir(temporary);
  const schema = new SchemaService();
  // 실제 DatabaseService의 반환값까지 HTTP로 확인한다. 풀 생성·접속은 생략한다.
  const writeService = Object.create(DatabaseService.prototype);
  const queries = [];
  let updateResult = { affectedRows: 1, changedRows: 1 };
  let updateError;
  let deleteResult = { affectedRows: 1 };
  let deleteError;
  writeService.pool = {
    query: async (sql, values) => {
      queries.push({ sql, values });
      if (sql.startsWith('UPDATE ')) {
        if (updateError) throw updateError;
        return [updateResult, []];
      }
      if (sql.startsWith('DELETE ')) {
        if (deleteError) throw deleteError;
        return [deleteResult, []];
      }
      return [{ insertId: 42, affectedRows: 1, warningStatus: 0 }, []];
    },
  };
  const calls = [];
  const database = {
    getRows: async (tableName) => { calls.push({ operation: 'read', tableName }); return [{ source: tableName }]; },
    createRow: async (tableName, data) => {
      calls.push({ operation: 'write', tableName, data });
      return writeService.createRow(tableName, data);
    },
    updateRow: async (tableName, primaryKeyName, rowId, data) => {
      calls.push({ operation: 'update', tableName, primaryKeyName, rowId, data });
      return writeService.updateRow(tableName, primaryKeyName, rowId, data);
    },
    deleteRow: async (tableName, primaryKeyName, rowId) => {
      calls.push({ operation: 'delete', tableName, primaryKeyName, rowId });
      return writeService.deleteRow(tableName, primaryKeyName, rowId);
    },
  };
  class TestModule {}
  Module({ controllers: [AppController], providers: [AppService,
    { provide: SchemaService, useValue: schema },
    { provide: DatabaseService, useValue: database },
  ] })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false, abortOnError: false });
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  async function request(path, body, raw = false, method = 'POST') {
    const response = await fetch(base + path, body === undefined ? {} : {
      method, headers: { 'Content-Type': 'application/json' },
      body: raw ? body : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }

  for (const tableName of ['users', 'posts']) {
    await t.test(`GET /${tableName}: 스키마의 테이블을 조회한다`, async () => {
      const response = await request('/' + tableName);
      assert.equal(response.status, 200);
      assert.deepEqual(response.body, [{ source: tableName }]);
      assert.equal(calls.at(-1).tableName, tableName);
    });
  }
  await t.test('GET 미등록 테이블은 DB 조회 전에 404', async () => {
    const count = calls.length;
    const response = await request('/missing');
    assert.equal(response.status, 404);
    assert.match(response.body.message, /스키마에 등록되지 않은 테이블/);
    assert.equal(calls.length, count);
  });

  const invalid = [
    ['미등록 테이블', '/missing', { name: '재성' }, 404, '스키마에 등록되지 않은 테이블'],
    ['미등록 컬럼', '/users', { name: '재성', nickname: '곰' }, 400, '스키마에 등록되지 않은 컬럼'],
    ['auto 값 직접 입력', '/users', { id: 1, name: '재성' }, 400, '자동 생성 컬럼'],
    ['auto에 null 입력', '/users', { id: null, name: '재성' }, 400, '자동 생성 컬럼'],
    ['필수 값 누락', '/users', {}, 400, '필수 컬럼 값이 없습니다'],
    ['필수 값 null', '/users', { name: null }, 400, '필수 컬럼 값이 없습니다'],
    ['배열 본문', '/users', [], 400, 'JSON 객체'],
    ['정수 컬럼에 문자열', '/users', { name: '재성', age: '1' }, 400, '정수를 입력'],
    ['정수 컬럼에 소수', '/users', { name: '재성', age: 1.5 }, 400, '정수를 입력'],
    ['정수 컬럼에 boolean', '/users', { name: '재성', age: false }, 400, '정수를 입력'],
    ['INT 하한 초과', '/users', { name: '재성', age: -2147483649 }, 400, '-2147483648부터 2147483647'],
    ['INT 상한 초과', '/users', { name: '재성', age: 2147483648 }, 400, '-2147483648부터 2147483647'],
    ['TEXT ASCII 65536바이트', '/users', { name: '재성', bio: 'a'.repeat(65536) }, 400, '65535바이트'],
    ['TEXT 한글 65536바이트', '/users', { name: '재성', bio: '가'.repeat(21845) + 'a' }, 400, '65535바이트'],
    ['TEXT 이모지 65536바이트', '/users', { name: '재성', bio: '😀'.repeat(16384) }, 400, '65535바이트'],
    ['varchar에 숫자', '/users', { name: 123 }, 400, '문자열을 입력'],
    ['text에 객체', '/users', { name: '재성', bio: {} }, 400, '문자열을 입력'],
    ['text에 배열', '/users', { name: '재성', bio: [] }, 400, '문자열을 입력'],
    ['문자열 길이 초과', '/users', { name: 'abcd' }, 400, '최대 3자'],
    ['이모지 길이 초과', '/users', { name: '😀😀😀😀' }, 400, '최대 3자'],
    ['__proto__ 컬럼', '/users', JSON.parse('{"name":"재성","__proto__":{}}'), 400, '스키마에 등록되지 않은 컬럼'],
  ];
  for (const [name, path, body, status, message] of invalid) {
    await t.test(`POST ${name}: 저장 호출 없이 거부`, async () => {
      const count = calls.length;
      const response = await request(path, body);
      assert.equal(response.status, status);
      assert.ok(response.body.message.includes(message));
      assert.equal(calls.length, count, '거부된 요청이 DB에 전달되면 안 된다');
    });
  }
  for (const [name, body] of [['null', 'null'], ['문자열', '"hello"'], ['숫자', '1'], ['잘못된 JSON', '{']]) {
    await t.test(`POST ${name} 본문: 400, 저장 안 함`, async () => {
      const count = calls.length;
      const response = await request('/users', body, true);
      assert.equal(response.status, 400);
      assert.equal(calls.length, count);
    });
  }
  await t.test('POST 본문 없음: 400, 저장 안 함', async () => {
    const count = calls.length;
    const response = await fetch(base + '/users', { method: 'POST' });
    assert.equal(response.status, 400);
    assert.equal(calls.length, count);
  });
  const valid = [
    ['선택 컬럼 생략', '/users', { name: '재성' }],
    ['선택 컬럼 null', '/users', { name: '재성', age: null, bio: null }],
    ['숫자 0', '/users', { name: '재성', age: 0 }],
    ['정수 음수', '/users', { name: '재성', age: -1 }],
    ['INT 최솟값', '/users', { name: '재성', age: -2147483648 }],
    ['INT 최댓값', '/users', { name: '재성', age: 2147483647 }],
    ['TEXT ASCII 65535바이트', '/users', { name: '재성', bio: 'a'.repeat(65535) }],
    ['TEXT 한글 65535바이트', '/users', { name: '재성', bio: '가'.repeat(21845) }],
    ['TEXT 이모지 포함 65535바이트', '/users', { name: '재성', bio: '😀'.repeat(16383) + 'abc' }],
    ['TEXT 빈 문자열', '/users', { name: '재성', bio: '' }],
    ['문자열 길이 경계', '/users', { name: 'abc' }],
    ['이모지 길이 경계', '/users', { name: '😀😀😀' }],
    ['NOT NULL의 빈 문자열', '/users', { name: '' }],
    ['다른 테이블에 작성', '/posts', { user_id: 1, title: '첫 글', content: 'hello' }],
  ];
  for (const [name, path, data] of valid) {
    await t.test(`POST ${name}: 201, 검사 후 한 번만 저장`, async () => {
      const count = calls.length;
      const response = await request(path, data);
      assert.equal(response.status, 201);
      assert.deepEqual(response.body, { id: 42 }, '응답에는 생성된 id만 포함한다');
      assert.equal(calls.length, count + 1);
      assert.deepEqual(calls.at(-1), { operation: 'write', tableName: path.slice(1), data });
    });
  }

  // 실제 createRow의 오류 변환을 검사한다. 생성자 대신 쿼리 대역을 넣어 DB 접속은 하지 않는다.
  function databaseRejecting(error) {
    const service = Object.create(DatabaseService.prototype);
    service.pool = { query: async () => { throw error; } };
    return service;
  }
  await t.test('DB 외래키 대상 없음: 한국어 안내와 400으로 변환', async () => {
    const error = Object.assign(new Error('Foreign key constraint fails'), { code: 'ER_NO_REFERENCED_ROW_2' });
    await assert.rejects(
      () => databaseRejecting(error).createRow('posts', { user_id: 999, title: '오류' }),
      (err) => {
        assert.equal(err.getStatus(), 400);
        assert.equal(err.message, '참조할 데이터가 없습니다. 연결하려는 값이 실제로 존재하는지 확인해 주세요.');
        return true;
      },
    );
  });
  for (const [name, original] of [
    ['다른 DB 오류', Object.assign(new Error('Connection refused'), { code: 'ECONNREFUSED' })],
    ['code 없는 Error', new Error('Unexpected error')],
    ['Error 객체가 아닌 값', null],
  ]) {
    await t.test(`DB ${name}: 원래 오류를 그대로 전달`, async () => {
      await assert.rejects(
        () => databaseRejecting(original).createRow('posts', { user_id: 1, title: '오류' }),
        (err) => { assert.strictEqual(err, original); return true; },
      );
    });
  }

  const invalidUpdates = [
    ['미등록 테이블', '/missing/1', { name: '곰' }, 404, '스키마에 등록되지 않은 테이블'],
    ['auto 없는 테이블', '/labels/1', { label: '곰' }, 400, 'auto 컬럼이 필요'],
    ['숫자가 아닌 ID', '/posts/abc', { title: '수정' }, 400, 'id는 1부터'],
    ['0 ID', '/posts/0', { title: '수정' }, 400, 'id는 1부터'],
    ['음수 ID', '/posts/-1', { title: '수정' }, 400, 'id는 1부터'],
    ['소수 ID', '/posts/1.5', { title: '수정' }, 400, 'id는 1부터'],
    ['상한 초과 ID', '/posts/2147483648', { title: '수정' }, 400, 'id는 1부터'],
    ['빈 객체', '/posts/1', {}, 400, '수정할 컬럼을 하나 이상'],
    ['배열 본문', '/posts/1', [], 400, 'JSON 객체'],
    ['미등록 컬럼', '/posts/1', { unknown: '곰' }, 400, '스키마에 등록되지 않은 컬럼'],
    ['auto 컬럼 수정', '/posts/1', { id: 2 }, 400, '자동 생성 컬럼'],
    ['NOT NULL에 null', '/posts/1', { title: null }, 400, 'null로 수정할 수 없습니다'],
    ['int에 문자열', '/users/1', { age: '3' }, 400, '정수를 입력'],
    ['INT 하한 초과', '/users/1', { age: -2147483649 }, 400, '-2147483648부터'],
    ['INT 상한 초과', '/users/1', { age: 2147483648 }, 400, '-2147483648부터'],
    ['varchar에 숫자', '/posts/1', { title: 3 }, 400, '문자열을 입력'],
    ['varchar 길이 초과', '/posts/1', { title: '123456' }, 400, '최대 5자'],
    ['TEXT에 객체', '/posts/1', { content: {} }, 400, '문자열을 입력'],
    ['TEXT ASCII 용량 초과', '/posts/1', { content: 'a'.repeat(65536) }, 400, '65535바이트'],
    ['TEXT 이모지 용량 초과', '/posts/1', { content: '😀'.repeat(16384) }, 400, '65535바이트'],
  ];
  for (const [name, path, data, status, message] of invalidUpdates) {
    await t.test(`PATCH ${name}: DB 호출 전에 거부`, async () => {
      const before = calls.length;
      const beforeQueries = queries.length;
      const response = await request(path, data, false, 'PATCH');
      assert.equal(response.status, status);
      assert.ok(response.body.message.includes(message));
      assert.equal(calls.length, before);
      assert.equal(queries.length, beforeQueries);
    });
  }
  for (const [name, body] of [['null', 'null'], ['문자열', '"수정"'], ['잘못된 JSON', '{']]) {
    await t.test(`PATCH ${name} 본문: 400, DB 호출 없음`, async () => {
      const before = calls.length;
      const response = await request('/posts/1', body, true, 'PATCH');
      assert.equal(response.status, 400);
      assert.equal(calls.length, before);
    });
  }
  await t.test('PATCH 본문 없음: 400, DB 호출 없음', async () => {
    const before = calls.length;
    const response = await fetch(base + '/posts/1', { method: 'PATCH' });
    assert.equal(response.status, 400);
    assert.equal(calls.length, before);
  });
  const validUpdates = [
    ['필수 컬럼 일부 생략', '/posts/1', { title: '수정' }, 'id', 1],
    ['nullable 컬럼을 null로 수정', '/posts/1', { content: null }, 'id', 1],
    ['빈 문자열로 수정', '/posts/1', { content: '' }, 'id', 1],
    ['외래키 값 변경', '/posts/1', { user_id: 2 }, 'id', 1],
    ['INT 최솟값', '/users/1', { age: -2147483648 }, 'id', 1],
    ['INT 최댓값', '/users/1', { age: 2147483647 }, 'id', 1],
    ['varchar 길이 경계', '/posts/1', { title: '😀😀😀😀😀' }, 'id', 1],
    ['한글 TEXT 65535바이트', '/posts/1', { content: '가'.repeat(21845) }, 'id', 1],
    ['이모지 TEXT 65535바이트', '/posts/1', { content: '😀'.repeat(16383) + 'abc' }, 'id', 1],
    ['ID 최댓값', '/posts/2147483647', { title: '수정' }, 'id', 2147483647],
    ['다른 이름의 auto 컬럼', '/records/7', { label: '수정' }, 'record_id', 7],
  ];
  for (const [name, path, data, primaryKeyName, rowId] of validUpdates) {
    await t.test(`PATCH ${name}: 200과 id, 수정 호출 한 번`, async () => {
      const before = calls.length;
      const beforeQueries = queries.length;
      const response = await request(path, data, false, 'PATCH');
      assert.equal(response.status, 200);
      assert.deepEqual(response.body, { id: rowId });
      assert.equal(calls.length, before + 1);
      assert.equal(queries.length, beforeQueries + 1);
      assert.deepEqual(calls.at(-1), { operation: 'update', tableName: path.split('/')[1], primaryKeyName, rowId, data });
    });
  }
  await t.test('PATCH 여러 컬럼과 WHERE의 값 순서, SQL처럼 보이는 값 보존', async () => {
    const content = "'); DROP TABLE users; --";
    const response = await request('/posts/3', { content, title: '수정' }, false, 'PATCH');
    assert.equal(response.status, 200);
    assert.deepEqual(queries.at(-1), {
      sql: 'UPDATE `posts` SET `content`= ?,`title`= ? WHERE `id` = ?',
      values: [content, '수정', 3],
    });
  });
  await t.test('PATCH 점·백틱 포함 식별자와 다른 auto 이름 보존', async () => {
    const response = await request('/order.log/7', { 'odd`name': '수정' }, false, 'PATCH');
    assert.equal(response.status, 200);
    assert.deepEqual(queries.at(-1), {
      sql: 'UPDATE `order.log` SET `odd``name`= ? WHERE `entry_id` = ?',
      values: ['수정', 7],
    });
  });
  await t.test('PATCH 없는 행: 404', async () => {
    updateResult = { affectedRows: 0, changedRows: 0 };
    try {
      const response = await request('/posts/999', { title: '수정' }, false, 'PATCH');
      assert.equal(response.status, 404);
      assert.equal(response.body.message, '수정할 데이터를 찾을 수 없습니다.');
    } finally { updateResult = { affectedRows: 1, changedRows: 1 }; }
  });
  await t.test('PATCH 같은 값: 일치하는 행이 있으면 200', async () => {
    updateResult = { affectedRows: 1, changedRows: 0 };
    try {
      const response = await request('/posts/1', { title: '같은 값' }, false, 'PATCH');
      assert.equal(response.status, 200);
      assert.deepEqual(response.body, { id: 1 });
    } finally { updateResult = { affectedRows: 1, changedRows: 1 }; }
  });
  await t.test('PATCH 없는 외래키 부모: 400과 한국어 안내', async () => {
    updateError = Object.assign(new Error('Foreign key constraint fails'), { code: 'ER_NO_REFERENCED_ROW_2' });
    try {
      const response = await request('/posts/1', { user_id: 999 }, false, 'PATCH');
      assert.equal(response.status, 400);
      assert.match(response.body.message, /참조할 데이터가 없습니다/);
    } finally { updateError = undefined; }
  });
  await t.test('PATCH 다른 DB 오류: 500, 내부 오류 내용 미노출', async () => {
    updateError = Object.assign(new Error('private database detail'), { code: 'ECONNREFUSED' });
    try {
      const response = await request('/posts/1', { title: '수정' }, false, 'PATCH');
      assert.equal(response.status, 500);
      assert.equal(response.body.message, 'Internal server error');
    } finally { updateError = undefined; }
  });

  async function deleteRequest(path) {
    const response = await fetch(base + path, { method: 'DELETE' });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  }
  for (const [name, path, status, message] of [
    ['미등록 테이블', '/missing/1', 404, '스키마에 등록되지 않은 테이블'],
    ['auto 없는 테이블', '/labels/1', 400, 'auto 컬럼이 필요'],
    ['문자 ID', '/posts/abc', 400, 'id는 1부터'],
    ['0 ID', '/posts/0', 400, 'id는 1부터'],
    ['음수 ID', '/posts/-1', 400, 'id는 1부터'],
    ['소수 ID', '/posts/1.5', 400, 'id는 1부터'],
    ['무한대 ID', '/posts/Infinity', 400, 'id는 1부터'],
    ['상한 초과 ID', '/posts/2147483648', 400, 'id는 1부터'],
    ['SQL처럼 보이는 ID', '/posts/1%20OR%201=1', 400, 'id는 1부터'],
    ['SQL처럼 보이는 테이블명', '/posts%3BDROP%20TABLE%20users/1', 404, '스키마에 등록되지 않은 테이블'],
  ]) {
    await t.test(`DELETE ${name}: DB 호출 전에 거부`, async () => {
      const before = calls.length;
      const beforeQueries = queries.length;
      const response = await deleteRequest(path);
      assert.equal(response.status, status);
      assert.ok(response.body.message.includes(message));
      assert.equal(calls.length, before);
      assert.equal(queries.length, beforeQueries);
    });
  }
  for (const [path, tableName, primaryKeyName, rowId, sql] of [
    ['/posts/3', 'posts', 'id', 3, 'DELETE FROM `posts` WHERE `id` = ?'],
    ['/records/7', 'records', 'record_id', 7, 'DELETE FROM `records` WHERE `record_id` = ?'],
    ['/posts/2147483647', 'posts', 'id', 2147483647, 'DELETE FROM `posts` WHERE `id` = ?'],
    ['/order.log/8', 'order.log', 'entry_id', 8, 'DELETE FROM `order.log` WHERE `entry_id` = ?'],
  ]) {
    await t.test(`DELETE ${path}: 대상 조건·값 분리와 200 응답`, async () => {
      const before = calls.length;
      const beforeQueries = queries.length;
      const response = await deleteRequest(path);
      assert.equal(response.status, 200);
      assert.deepEqual(response.body, { id: rowId });
      assert.equal(calls.length, before + 1);
      assert.equal(queries.length, beforeQueries + 1);
      assert.deepEqual(calls.at(-1), { operation: 'delete', tableName, primaryKeyName, rowId });
      assert.deepEqual(queries.at(-1), { sql, values: [rowId] });
    });
  }
  await t.test('DELETE 없는 행: 404', async () => {
    deleteResult = { affectedRows: 0 };
    try {
      const response = await deleteRequest('/posts/999');
      assert.equal(response.status, 404);
      assert.equal(response.body.message, '삭제할 데이터를 찾을 수 없습니다.');
    } finally { deleteResult = { affectedRows: 1 }; }
  });
  await t.test('DELETE 참조 중인 부모: 409와 한국어 안내', async () => {
    deleteError = Object.assign(new Error('Row is referenced'), { code: 'ER_ROW_IS_REFERENCED_2' });
    try {
      const response = await deleteRequest('/users/1');
      assert.equal(response.status, 409);
      assert.equal(response.body.message, '다른 데이터에서 참조하고 있어 삭제할 수 없습니다.');
    } finally { deleteError = undefined; }
  });
  await t.test('DELETE 미분류 DB 오류: 500, 내부 오류 미노출', async () => {
    deleteError = Object.assign(new Error('private database detail'), { code: 'ECONNREFUSED' });
    try {
      const response = await deleteRequest('/posts/1');
      assert.equal(response.status, 500);
      assert.equal(response.body.message, 'Internal server error');
    } finally { deleteError = undefined; }
  });
});
