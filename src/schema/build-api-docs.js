// 테이블 제목과 표의 이름이 Markdown 문법이나 HTML로 해석되지 않게 한다.
function escapeMarkdownText(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[\\`*_\[\]{}|#]/g, "\\$&");
}

function getExampleValue(column) {
  if (column.type === "auto" || column.type === "int") {
    return 1;
  }

  // varchar(0)은 파서와 MySQL에서 허용하므로 예시도 빈 문자열이어야 한다.
  if (column.type.startsWith("varchar(") && Number(column.type.slice(8, -1)) === 0) {
    return "";
  }

  if (column.type === "text" || column.type.startsWith("varchar(")) {
    return "예";
  }
}

function buildExampleObject(columns) {
  const entries = columns.map((column) => {
    return [column.name, getExampleValue(column)];
  });

  return Object.fromEntries(entries);
}

export function buildTableApiMarkdown(table) {
  const tableNameText = escapeMarkdownText(table.tableName);
  const tablePath = encodeURIComponent(table.tableName);
  const inputColumns = table.columns.filter((column) => {
    return column.type !== "auto";
  });

  const createExample = buildExampleObject(inputColumns);
  const createExampleText = JSON.stringify(createExample, null, 2);

  const rowExample = buildExampleObject(table.columns);
  const listExampleText = JSON.stringify([rowExample], null, 2);

  const updateExample = buildExampleObject(inputColumns.slice(0, 1));
  const updateExampleText = JSON.stringify(updateExample, null, 2);

  const inputRowsText = inputColumns
    .map((inputColumn) => {
      const requiredText = inputColumn.notNull ? "필수" : "선택";

      return `| ${escapeMarkdownText(inputColumn.name)} | ${inputColumn.type} | ${requiredText} |`;
    })
    .join("\n");

  const updateRowsText = inputColumns
    .map((inputColumn) => {
      return `| ${escapeMarkdownText(inputColumn.name)} | ${inputColumn.type} | 선택 |`;
    })
    .join("\n");

  const hasPrimaryKey = table.columns.some((column) => {
    return column.type === "auto";
  });

  const idResponseExampleText = JSON.stringify({ id: 1 }, null, 2);
  const createResponseExampleText = JSON.stringify(
    { id: hasPrimaryKey ? 1 : 0 },
    null,
    2,
  );

  let updateText = "";
  let deleteText = "";

  if (hasPrimaryKey) {
    updateText = `### PATCH /${tablePath}/:id

기존 데이터를 수정합니다.

- Content-Type: application/json
- 요청 본문: 수정할 컬럼과 값을 담은 JSON 객체. 최소 한 개의 컬럼이 필요합니다.
- 경로 매개변수 id: 대상 행의 auto 컬럼 값. 1~2147483647 범위의 정수
- 성공 상태: 200 OK
- 응답: 수정한 행의 id를 담은 JSON 객체

#### 요청 본문

| 컬럼명 | 스키마 타입 | 필수 여부 |
| --- | --- | --- |
${updateRowsText}`;

    if (inputColumns.length > 0) {
      updateText += `

#### 요청 예시

~~~json
${updateExampleText}
~~~

#### 응답 예시

~~~json
${idResponseExampleText}
~~~`;
    } else {
      // auto는 직접 수정할 수 없으므로 성공할 수 없는 요청 예시를 만들지 않는다.
      updateText = `### PATCH /${tablePath}/:id

수정 가능한 컬럼이 없습니다. auto 컬럼만 있는 테이블의 수정 요청은 400으로 거부됩니다.`;
    }

    deleteText = `### DELETE /${tablePath}/:id

데이터 한 건을 삭제합니다.

- 요청 본문: 없음
- 경로 매개변수 id: 대상 행의 auto 컬럼 값. 1~2147483647 범위의 정수
- 성공 상태: 200 OK
- 응답: 삭제한 행의 id를 담은 JSON 객체

#### 응답 예시

~~~json
${idResponseExampleText}
~~~`;
  }

  return `## ${tableNameText}

### GET /${tablePath}

테이블의 데이터 목록을 조회합니다.

- 요청 본문: 없음
- 성공 상태: 200 OK
- 응답: 데이터 객체 배열. 데이터가 없으면 빈 배열([])을 반환합니다.

#### 응답 예시

~~~json
${listExampleText}
~~~

### POST /${tablePath}

새 데이터를 저장합니다.

- Content-Type: application/json
- 요청 본문: 컬럼명과 값을 담은 JSON 객체
- 성공 상태: 201 Created
- 응답: id 필드를 가진 JSON 객체
- id 의미: ${hasPrimaryKey ? "DB가 자동 생성한 ID입니다. 예시의 1은 실제 생성 결과에 따라 달라집니다." : "auto 컬럼이 없어 현재 서버는 0을 반환합니다. 이 값으로 수정·삭제할 수 없습니다."}

#### 요청 본문

| 컬럼명 | 스키마 타입 | 필수 여부 |
| --- | --- | --- |
${inputRowsText}

#### 요청 예시

~~~json
${createExampleText}
~~~

#### 응답 예시

~~~json
${createResponseExampleText}
~~~

${updateText}

${deleteText}`;
}

export function buildApiDocs(tables) {
  const tablesText = tables
    .map((table) => {
      return buildTableApiMarkdown(table);
    })
    .join("\n\n");

  return `# API 명세서

이 문서는 schema.nanuk 기준입니다. 실제 DB 구조나 데이터를 조회하지 않습니다.

## 사용 안내

- 기본 주소는 http://127.0.0.1:3000입니다. API_PORT를 바꿨다면 dev가 출력하는 주소를 사용하세요.
- 요청 예시의 숫자 1과 문자열은 설명용 값입니다. 외래키에는 먼저 생성한 부모 행의 실제 ID를 넣어야 합니다.
- POST의 필수 컬럼은 NOT NULL 컬럼입니다. 선택 컬럼은 생략하거나 null을 보낼 수 있습니다.
- PATCH의 선택은 생략 가능하다는 뜻입니다. NOT NULL 컬럼에 null을 보내면 400이고, 빈 객체도 400입니다.
- auto 컬럼은 생성·수정 본문에 넣지 않습니다. auto가 없는 테이블의 PATCH·DELETE 요청은 400입니다.
- int는 -2147483648~2147483647의 정수, varchar(n)은 최대 n자, text는 UTF-8 기준 최대 65535바이트입니다.
- GET은 모든 행을 배열로 반환합니다. 빈 결과는 []이며 페이지네이션·필터·정렬·단건 조회는 지원하지 않습니다.
- 경로의 특수문자는 URL 인코딩되어 있습니다. :id를 실제 ID로 바꿔 요청하세요.
- 로그인·인증·사용자별 권한 검사는 제공하지 않는 로컬 개발용 API입니다.

${tablesText}

## 주요 오류

| 상태 코드 | 의미 |
| --- | --- |
| 400 | 요청 데이터·id 오류, auto 컬럼 없이 수정·삭제, 존재하지 않는 외래키 부모 |
| 404 | 스키마에 등록되지 않은 테이블 또는 수정·삭제할 행이 없음 |
| 409 | 다른 데이터가 참조하고 있어 삭제할 수 없음 |
| 500 | 서버 또는 DB 처리 중 오류 발생 |`;
}
