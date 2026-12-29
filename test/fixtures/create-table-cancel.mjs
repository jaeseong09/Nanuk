// 취소 시점을 일정하게 재현하기 위한 DB 대역. 실제 DB에는 접속하지 않는다.
// confirm() 질문은 실제 clack 프롬프트이므로 stdin으로 진짜 응답을 보낸다(run() 참고).
// SIGINT는 process.emit('SIGINT')로 실제 시그널 없이 등록된 핸들러를 직접 호출한다.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const mysql = require('mysql2/promise');
const mode = process.argv[2];
const calls = { connect: 0, query: 0, end: 0, sqls: [] };
mysql.createConnection = async () => {
  calls.connect++;
  if (mode === 'connect') process.emit('SIGINT');
  return {
    query: async (sql) => {
      calls.query++;
      calls.sqls.push(sql);
      if (mode.startsWith('query-')) process.emit('SIGINT');
      // 두 번째 SQL 실패로 첫 번째 성공과 세 번째 실행 여부를 검사한다.
      if (mode === 'second-error' && calls.query === 2) {
        throw Object.assign(new Error('table exists'), { code: 'ER_TABLE_EXISTS_ERROR' });
      }
      if (mode === 'second-query-error' && calls.query === 2) {
        process.emit('SIGINT');
        throw Object.assign(new Error('connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' });
      }
      if (mode === 'query-error' || mode === 'error') {
        throw Object.assign(new Error('connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' });
      }
    },
    end: async () => { calls.end++; },
  };
};
const { default: main } = await import('../../src/commands/create-table.js');
await main();
console.log('TEST_CALLS:' + JSON.stringify(calls));
