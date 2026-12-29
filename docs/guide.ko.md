# Nanuk 상세 사용 안내

0.10.0 기준입니다. [English README](https://github.com/jaeseong09/Nanuk#readme) · [한국어 소개](https://github.com/jaeseong09/Nanuk/blob/main/README.ko.md)

## 빠른 시작

### 준비할 것

- **Node.js 22.x는 22.13.0 이상, 또는 Node.js 24 이상**과 npm
- 실행 중인 MySQL 서버와 접속 가능한 계정
- DB·테이블을 만들 때는 해당 대상의 `CREATE` 권한, API를 사용할 때는 `SELECT`·`INSERT`·`UPDATE`·`DELETE` 권한

MySQL 설치와 계정 생성은 직접 준비합니다. Docker의 MySQL도 호스트에 공개한 주소·포트로 연결할 수 있습니다. 아래 예시는 새 연습용 DB에 게시판 테이블 하나를 만드는 흐름입니다.

### 1. 설치하고 초기 설정하기

```bash
npm install -g nanuk-cli@0.10.0
mkdir nanuk-demo
cd nanuk-demo
nanuk init
```

**설치 이름은 `nanuk-cli`, 실행 명령은 `nanuk`입니다.**

전역 설치 없이 사용하려면 아래 명령의 `nanuk`을 `npx nanuk-cli@0.10.0`으로 바꾸세요. 프로젝트 안에 `npm install nanuk-cli@0.10.0`으로 설치했다면 그 폴더에서 `npx nanuk init`처럼 실행합니다.

처음 실행하면 예시 스키마를 만들지 묻습니다. 이 빠른 시작에서는 **`y`를 선택**하세요. 이어서 다음 질문에 답합니다.

| 질문 | 입력할 값 | 엔터만 누르면 |
| --- | --- | --- |
| MySQL 주소 | MySQL이 실행 중인 주소 | `127.0.0.1` |
| MySQL 포트 | MySQL 접속 포트 | `3306` |
| DB 사용자 | 접속할 MySQL 계정 | 필수 입력 |
| DB 이름 | 새로 만들 이름, 예: `nanuk_demo` | 필수 입력 |
| 프론트엔드 주소 | 브라우저에서 여는 화면 주소 | `http://localhost:5173` |
| Nanuk API 포트 | Nanuk 서버가 사용할 포트 | `3000` |
| DB 비밀번호 | 해당 계정의 비밀번호 | 빈 비밀번호로 저장 |

비밀번호 입력은 화면에 표시되지 않습니다. 프론트가 아직 없어도 기본값으로 시작할 수 있습니다. **DB 이름과 사용자 이름에는 기본값이 없습니다.**

완료하면 현재 폴더에 다음 파일이 준비됩니다.

```text
nanuk-demo/
  .env           # DB 접속 정보, FRONTEND_ORIGIN, API_PORT
  .gitignore     # .env 제외 규칙
  schema.nanuk   # y를 선택했을 때 생성하는 예시
```

기존 `.env`와 `schema.nanuk`은 보존합니다. 특히 **기존 `.env`에 새 설정을 자동으로 추가하지 않습니다.** 이전 버전에서 사용하던 폴더라면 [설정 상세](#설정-상세)를 보고 필요한 값만 직접 추가하세요.

### 2. 스키마와 SQL 확인하기

`init`이 만든 `schema.nanuk`에는 다음 게시판 예시가 들어 있습니다. 생성을 건너뛰었다면 같은 폴더에 파일을 직접 만들고 아래 내용을 저장하세요.

```text
table posts {
  id auto
  title varchar(100) NOT NULL
  content text
}
```

`id`는 자동 증가 기본키, `title`은 필수 제목, `content`는 선택 본문입니다. 한 줄에 컬럼 하나를 적고 쉼표·세미콜론은 붙이지 않습니다.

```bash
nanuk preview
```

`preview`는 스키마를 검사하고 외래키를 포함한 `CREATE TABLE` SQL만 보여줍니다. DB에 연결하거나 SQL을 실행하지 않습니다. CRUD 요청·`CREATE DATABASE`·마이그레이션 미리보기는 지원하지 않으며, 실제 DB 구조·권한을 확인하거나 실행 성공을 보장하지 않습니다.

`--dry-run` 옵션은 지원하지 않습니다. 현재 명령 뒤의 추가 인수는 무시되므로, 생성 명령에 이 옵션을 붙여도 실행 방지 기능이 되지 않습니다. 테이블 생성 SQL만 확인하려면 위의 `nanuk preview`를 사용하세요.

테이블 구조·ERD·API 사용법도 확인하려면 다음 명령으로 `nanuk.database.md`를 만드세요. DB를 생성하기 전에도 사용할 수 있습니다.

```bash
nanuk docs
```

### 3. DB·테이블 생성하고 연결 확인하기

```bash
# DB가 이미 있으면 create-db는 건너뛰세요.
nanuk create-db
nanuk create-table
nanuk doctor
```

각 생성 명령에서 대상 이름과 SQL을 확인하고 `y`를 입력하면 실제 DB·테이블을 만듭니다. 이미 같은 이름의 대상이 있으면 덮어쓰지 않고 오류를 안내합니다. `doctor`에서 `DB 연결 성공`이 나오면 서버를 실행하세요.

`init`은 접속 정보를 저장할 뿐 DB를 만들지는 않습니다. 마지막 메시지가 `doctor`를 안내하더라도 새 DB를 사용할 때는 위처럼 생성부터 진행해야 합니다.

### 4. API 서버 실행하기

```bash
nanuk dev
```

기본 설정과 예시 스키마로 실행하면 Nest 시작 로그 뒤에 다음 안내가 표시됩니다.

```text
Nanuk 서버 실행: http://127.0.0.1:3000
GET /posts
POST /posts
PATCH /posts/:id
DELETE /posts/:id
```

API 포트를 `4000`으로 입력했다면 실행 주소는 `http://127.0.0.1:4000`입니다. **터미널에 표시된 주소를 사용하세요.** 아래 예시는 기본 포트 `3000` 기준입니다.

서버 터미널을 켜 둔 채 다른 터미널에서 조회합니다.

```bash
curl http://127.0.0.1:3000/posts
```

새 테이블이라면 `[]`가 반환됩니다. [글 작성](#글-작성) 요청을 보낸 뒤 다시 조회하면 저장된 글이 보입니다.

API 목록은 스키마 기준입니다. 모든 테이블에 GET·POST를 안내하고, `auto` 컬럼이 있는 테이블에만 PATCH·DELETE를 안내합니다. `:id`는 요청할 때 실제 행 번호로 바꾸는 자리입니다.

npm 설치본에는 서버 빌드 파일이 포함되어 있어 TypeScript 설치나 별도 빌드 없이 실행합니다. **Ctrl+C로 서버와 DB 연결 풀을 종료**합니다.

`dev`는 실행한 폴더의 `.env`와 `schema.nanuk`을 사용합니다. 스키마와 일치하는 실제 테이블이 먼저 있어야 하며, 서버 시작 시 테이블을 자동 생성하거나 기존 구조를 변경하지 않습니다. API 목록 출력도 실제 DB 구조와 일치한다는 검사 결과는 아닙니다. 설정·스키마를 바꿨다면 서버를 다시 시작하세요.

## API 사용법

테이블 이름이 API 경로가 됩니다. 아래는 빠른 시작의 `posts` 스키마 기준이며, `tasks`를 정의했다면 `/tasks`로 요청합니다. 스키마에 등록되지 않은 테이블은 404입니다. 예시의 `3000`은 API 기본 포트이므로 `API_PORT`를 바꿨다면 요청 주소도 맞춰 주세요.

| 작업 | 요청 | 성공 응답 |
| --- | --- | --- |
| 목록 조회 | `GET /posts` | 200, 행 객체의 배열 |
| 생성 | `POST /posts` | 201, `{ "id": 1 }` |
| 부분 수정 | `PATCH /posts/1` | 200, `{ "id": 1 }` |
| 삭제 | `DELETE /posts/1` | 200, `{ "id": 1 }` |

응답의 `1`은 예시입니다. **생성 응답에서 받은 ID를 수정·삭제 주소에 사용하세요.** ID 응답 예시는 `auto` 컬럼이 있는 테이블 기준입니다. 수정·삭제에는 `auto` 컬럼이 필요하며, 이름이 `post_id`여도 스키마에서 찾아 사용합니다.

### 글 작성

```bash
curl -i -X POST http://127.0.0.1:3000/posts \
  -H 'Content-Type: application/json' \
  -d '{"title":"첫 글","content":"Nanuk으로 작성했어요."}'
```

`auto` 컬럼인 `id`는 보내지 않습니다. `NOT NULL` 컬럼은 생성할 때 반드시 값을 보내야 합니다.

### 목록 조회

```bash
curl http://127.0.0.1:3000/posts
```

현재 목록 API는 실제 테이블의 모든 행·컬럼을 반환합니다. 페이지네이션·필터·정렬 옵션·단건 조회는 제공하지 않으며 반환 순서는 보장하지 않습니다.

### 제목만 수정

아래 주소의 `1`을 작성 응답의 ID로 바꿔 실행하세요.

```bash
curl -i -X PATCH http://127.0.0.1:3000/posts/1 \
  -H 'Content-Type: application/json' \
  -d '{"title":"바꾼 제목"}'
```

보낸 컬럼만 수정하므로 `content`는 그대로 유지됩니다. 같은 값을 다시 보내도 대상 행이 있으면 성공합니다. NULL을 허용하는 컬럼은 `{ "content": null }`로 비울 수 있습니다.

### 글 삭제

```bash
curl -i -X DELETE http://127.0.0.1:3000/posts/1
```

본문 없이 요청합니다. 삭제한 글을 다시 수정·삭제하면 404입니다. 외래키로 참조 중인 부모 데이터는 삭제를 거부하고 409로 안내합니다.

### 입력 검사와 오류 응답

POST·PATCH의 본문은 JSON 객체로 보내세요. 미등록 컬럼과 `auto` 값 직접 입력은 거부합니다.

| 검사 | 규칙 |
| --- | --- |
| `NOT NULL` | 생성 시 생략·null 거부. 수정 시 생략은 유지, 명시적 null은 거부. 빈 문자열은 허용 |
| `int` | JSON 숫자 형태의 정수, -2147483648~2147483647 |
| `varchar(n)` | 문자열, 유니코드 코드 포인트 기준 최대 n자 |
| `text` | 문자열, UTF-8 기준 최대 65535바이트 |
| 수정 본문 | 수정할 컬럼을 하나 이상 포함 |
| 수정·삭제 ID | 숫자로 변환했을 때 1~2147483647 범위의 정수 |
| 외래키 값 | 참조할 부모 행이 실제 DB에 존재해야 함 |

| HTTP 상태 | 의미 |
| --- | --- |
| 400 | 본문·컬럼·값·ID 오류, 수정·삭제에 필요한 auto 컬럼 없음, 존재하지 않는 외래키 부모 |
| 404 | 스키마에 없는 테이블 또는 수정·삭제할 행 없음 |
| 409 | 다른 데이터에서 참조 중인 행의 삭제 거부 |
| 500 | 그 밖의 처리되지 않은 DB·서버 오류. 서버 터미널에서 원인 확인 |

입력 오류는 `message`에 한국어 안내를 담아 반환합니다. 예를 들어 제목에 `null`을 넣은 수정 요청은 다음처럼 응답합니다.

```json
{
  "message": "title 컬럼은 null로 수정할 수 없습니다.",
  "error": "Bad Request",
  "statusCode": 400
}
```

### SQL에 입력값을 전달하는 방식

서버는 요청한 테이블과 입력 컬럼을 읽어 둔 스키마에서 찾고, 위의 본문·자료형·길이·ID 규칙을 검사한 뒤 DB 계층을 호출합니다. 이 검사는 실제 DB와 스키마가 같은지 비교하는 기능은 아닙니다.

- POST·PATCH의 필드 값과 PATCH·DELETE의 행 ID는 `?` 자리 표시자와 별도 값 배열로 `mysql2`의 `query(sql, values)`에 전달합니다. 앱 코드가 입력값을 SQL 문자열에 직접 이어 붙이지 않습니다.
- 테이블·컬럼·기본키 이름은 값과 다르게 처리합니다. 스키마에서 확인한 이름을 `escapeId(name, true)`로 감싸며, `true`는 이름의 점을 DB명·테이블명 구분자로 나누지 않도록 합니다. `escapeId` 자체가 스키마 검사나 접근 권한 검사를 하는 것은 아닙니다.
- GET 목록 조회에는 입력값 자리 표시자가 없으며, 확인·이스케이프한 테이블 이름으로 조회합니다. 테이블 생성 SQL도 지원 문법을 검사한 정의와 별도로 이스케이프한 이름으로 만듭니다. 모든 SQL이 값 자리 표시자를 사용하는 것은 아닙니다.

예를 들어 제목 수정은 다음 SQL 틀과 값 배열을 별도로 전달하는 구조입니다. 아래는 내부 처리 방식의 설명이며, DB에서 직접 실행할 완성 SQL이 아닙니다.

```sql
UPDATE `posts` SET `title` = ? WHERE `id` = ?
```

```json
["새 제목", 1]
```

현재 `query`는 드라이버에서 값을 이스케이프하고 SQL 문자열을 조립합니다. 서버 측 prepared statement를 사용하는 `execute`와는 다릅니다. 현재 이스케이프 방식은 MySQL의 `NO_BACKSLASH_ESCAPES` SQL 모드가 꺼져 있어야 합니다. Nanuk은 이 모드를 검사하거나 변경하지 않으므로 사용자 DB의 설정을 확인해야 합니다. 자리 표시자와 prepared statement의 차이 및 SQL 모드 전제는 [드라이버 호환 API의 값 이스케이프 설명](https://github.com/mysqljs/mysql#escaping-query-values)에서도 확인할 수 있습니다.

이는 현재 입력값 전달 방식을 설명하는 것이며, 모든 SQL 인젝션 사례에 대한 검증을 완료했다는 뜻은 아닙니다. 로그인·행별 수정/삭제 권한 검사는 제공하지 않습니다.

## TypeScript 타입과 SDK

`nanuk generate`는 스키마에 맞는 TypeScript 타입과 CRUD API 호출 함수를 함께 만듭니다. 프론트에서는 생성된 파일을 import해 사용합니다.

### 스키마에서 파일 생성하기

`schema.nanuk`이 있는 프로젝트 폴더에서 실행합니다.

```bash
nanuk generate
```

전역 설치 없이 실행하려면 `npx nanuk-cli@0.10.0 generate`를 사용하세요. 프로젝트 안에 설치했다면 `npx nanuk generate`로 실행합니다. 소스를 직접 개발하는 방법은 [개발에 참여하기](#개발에-참여하기)를 참고하세요.

실행한 폴더의 `schema.nanuk`을 검사하고, 선택한 폴더에 `nanuk.generated.ts` 하나를 만듭니다. 생성에는 MySQL 연결이나 `.env`가 필요하지 않습니다.

**타입의 기준은 실제 DB가 아닌 `schema.nanuk`입니다.** MySQL에서 직접 `ALTER TABLE`을 실행해도 Nanuk은 스키마와 실제 테이블의 불일치를 감지하거나 경고하지 않습니다. 생성된 타입은 실제 데이터와 달라질 수 있으며, 스키마 파일이 그대로라면 SDK를 재생성해도 해결되지 않습니다. `doctor`의 연결 성공도 DB 구조와 스키마가 일치한다는 뜻은 아닙니다. SDK는 응답 구조를 런타임에 검증하지 않습니다.

첫 실행에서는 출력 폴더를 묻습니다. 엔터만 누르면 현재 폴더(`.`), 프론트가 옆 폴더에 있다면 `../my-frontend/src`처럼 입력할 수 있습니다. 상대 경로는 명령 실행 폴더 기준이며 절대 경로도 지원합니다. 필요한 하위 폴더는 생성합니다.

SDK 저장에 성공하면 **실행 폴더의 `nanuk.config.json`**에 다음과 같이 경로를 처음 한 번 저장합니다. 설정 파일은 SDK 출력 폴더가 아닌 `schema.nanuk` 옆에 생깁니다.

```json
{
  "sdkOutputDir": "../my-frontend/src"
}
```

다음 실행부터 설정의 경로를 재사용합니다. 위치를 바꾸려면 `sdkOutputDir`을 수정하고 다시 생성하세요. 이전 경로의 SDK는 이동·삭제하지 않습니다. 기존 설정의 추가 속성과 서식도 보존합니다. 깨진 JSON, 객체가 아닌 설정, 문자열이 아니거나 공백뿐인 경로는 오류로 안내하며 다른 경로로 넘어가지 않습니다.

출력 폴더 질문에서 Ctrl+C를 누르면 종료 코드 130으로 중단합니다. SDK 저장에 실패하거나 재생성을 취소하면 새 설정 파일을 만들지 않습니다. SDK 저장 후 설정 저장만 실패한 경우에는 SDK가 생성됐음을 구분해 안내하고 종료 코드 1로 끝납니다.

생성 파일에는 세 가지 타입과 `createClient` 함수가 함께 들어 있습니다.

| 내보내는 타입 | 용도 | 컬럼 규칙 |
| --- | --- | --- |
| `Tables["posts"]` | 목록에서 받는 게시글 한 행 | 모든 컬럼 포함. NULL 허용 컬럼은 `타입 \| null` |
| `CreateInputs["posts"]` | 글 작성에 보낼 데이터 | `auto` 제외. `NOT NULL`은 필수, 나머지는 생략·null 허용 |
| `UpdateInputs["posts"]` | 글 수정에 보낼 데이터 | `auto` 제외. 모두 생략 가능하며, 보낸 컬럼만 수정 |

`auto`·`int`는 `number`, `text`·`varchar(n)`은 `string`이 됩니다. `auto`는 null을 허용하지 않습니다. 수정 입력에서도 `NOT NULL` 컬럼에 null을 넣을 수는 없습니다. `ref` 컬럼은 숫자 ID로 표현되며 관련 행을 중첩 객체로 불러오지는 않습니다.

### 프론트에서 CRUD 호출하기

출력 폴더를 프론트 프로젝트의 `src`로 지정하면 그곳에 생성된 `nanuk.generated.ts`를 바로 import해 사용할 수 있습니다. Vite 프로젝트에서는 별도 SDK npm 패키지를 설치할 필요가 없습니다.

호출하려면 MySQL과 Nanuk API 서버가 실행 중이고, 스키마에 맞는 실제 테이블이 있어야 합니다. 접속 설정과 스키마가 있는 폴더에서 `nanuk dev`를 실행하세요. 아래 주소는 기본 포트 예시이며 **서버 로그에 표시된 주소**를 사용합니다.

다음은 빠른 시작의 `posts` 스키마(`id`, `title`, `content`) 기준입니다. `user_id`가 있는 외래키 예시를 쓴다면 작성 데이터에 실제로 존재하는 사용자 ID도 넣어야 합니다.

```ts
import { createClient } from "./nanuk.generated";
import type { Tables, CreateInputs, UpdateInputs } from "./nanuk.generated";

const api = createClient("http://127.0.0.1:3000");

async function trySdk() {
  const input: CreateInputs["posts"] = {
    title: "SDK로 작성한 글",
    content: "본문입니다.",
  };
  const created = await api.createRow("posts", input);

  const posts: Tables["posts"][] = await api.getRows("posts");
  console.log(posts);

  const patch: UpdateInputs["posts"] = { title: "수정한 제목" };
  await api.updateRow("posts", created.id, patch);
  await api.deleteRow("posts", created.id);
}
```

`trySdk()`를 호출하면 새 글 하나를 작성하고 목록을 조회한 뒤, **방금 받은 ID의 글만 수정·삭제**합니다. 예를 들어 버튼 이벤트에서 `trySdk().catch(console.error)`로 실행할 수 있습니다.

| 함수 | 반환하는 값 |
| --- | --- |
| `api.getRows("posts")` | 게시글 배열 |
| `api.createRow("posts", data)` | 생성된 행의 `{ id: number }` |
| `api.updateRow("posts", id, data)` | 수정한 행의 `{ id: number }` |
| `api.deleteRow("posts", id)` | 삭제한 행의 `{ id: number }` |

`getRows`는 테이블 이름에 맞는 행 타입을 반환합니다. 생성·수정·삭제 응답은 행 전체가 아닌 ID 객체입니다. ID 예시는 `auto`가 있는 테이블 기준이며, 수정·삭제에는 `auto` 컬럼이 필요합니다. SDK의 테이블 이름 타입은 이 조건까지 걸러내지 않으므로 서버에서 검사합니다.

SDK가 HTTP 상태 검사와 JSON 변환을 처리하므로 `res.ok`나 `res.json()`을 다시 호출하지 않습니다. 주소 끝의 `/`는 제거하므로 `http://127.0.0.1:3000/`도 같은 주소로 요청합니다.

실패한 HTTP 응답은 작업 이름과 상태 코드가 들어 있는 `Error`로 전달됩니다. 네트워크 오류도 호출한 쪽에서 처리합니다.

```ts
try {
  const posts = await api.getRows("posts");
  console.log(posts);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
}
```

현재 SDK는 서버 오류 본문의 `message`나 별도 `status` 속성을 제공하지 않습니다. 상세 원인을 확인하려면 브라우저 Network의 응답 본문과 서버 로그를 함께 확인하세요.

### React에서 목록 표시하기

생성 파일을 `src`에 둔 TypeScript React 프로젝트의 `App.tsx` 예시입니다.

```tsx
import { useEffect, useState } from "react";
import { createClient } from "./nanuk.generated";
import type { Tables } from "./nanuk.generated";

const api = createClient("http://127.0.0.1:3000");

export default function App() {
  const [posts, setPosts] = useState<Tables["posts"][]>([]);

  useEffect(() => {
    api.getRows("posts")
      .then(setPosts)
      .catch((err) => console.error("목록 요청 실패:", err));
  }, []);

  return <ul>{posts.map((post) => <li key={post.id}>{post.title}</li>)}</ul>;
}
```

JavaScript React(`App.jsx`)에서도 Vite가 생성 파일의 TypeScript를 변환하므로 호출할 수 있습니다. 위 예시의 `import type`을 제외하고 `useState([])`로 쓰면 됩니다. TypeScript의 타입 검사는 `.ts`·`.tsx` 코드와 프로젝트의 검사 설정에 적용됩니다.

글 작성·수정·삭제가 끝나도 React 상태는 자동으로 바뀌지 않습니다. `api.getRows("posts")`로 다시 읽어 상태를 갱신하거나 화면 상태를 직접 수정하세요. SDK 호출에도 [CORS 설정](#react와-cors)이 동일하게 적용됩니다.

### 스키마 변경 후 다시 생성하기

`schema.nanuk`을 수정한 뒤 `generate`를 다시 실행하면 저장한 출력 경로를 사용합니다. 해당 위치에 SDK가 있으면 전체 저장 경로를 보여 주고 교체할지 묻습니다. 아래 경로는 예시입니다.

```text
/your-project/my-frontend/src/nanuk.generated.ts가 이미 있습니다.
현재 스키마로 다시 생성할까요? 기존 파일의 수정 내용은 사라집니다.
```

화면에는 Yes/No 선택지가 함께 표시됩니다. 화살표 키로 고르거나 `y`/`n`을 바로 입력해 답할 수 있으며, 기본 선택은 No입니다.

| 상황 | 동작 | 종료 코드 |
| --- | --- | --- |
| 생성 파일 없음 | 새 파일 생성 | `0` |
| Yes 선택 | 새 타입·SDK로 파일 전체 교체 | `0` |
| No 선택 또는 그냥 엔터(기본값) | 재생성 취소, 기존 파일 보존 | `0` |
| 확인 질문 중 Ctrl+C | 재생성 취소, 기존 파일 보존 | `130` |
| 스키마 누락·검사 실패 | 저장 전에 종료, 기존 생성 파일 보존 | `1` |
| 파일 저장 실패 | 오류 안내 | `1` |

재생성하면 생성 파일에 직접 추가한 코드도 교체됩니다. 앱 전용 코드는 별도 파일에 두고 생성된 SDK를 import하는 방식으로 작성하세요. 출력 폴더를 프론트의 `src`로 지정했다면 재생성할 때 해당 파일이 직접 갱신됩니다. 이전에 따로 복사해 둔 다른 위치의 파일은 자동 갱신되지 않습니다.

`generate`는 지정한 폴더에 타입과 호출 코드를 만드는 기능입니다. DB 테이블 변경·API 서버 재시작은 자동으로 하지 않습니다. 기존 테이블의 컬럼 이름 등을 바꾸는 마이그레이션 기능은 없으며, `create-table`을 다시 실행하면 기존 테이블 오류를 안내합니다. 테이블을 자동으로 삭제·재생성하지도 않습니다. 구조를 바꿀 때는 직접 DB 변경을 적용하고 `schema.nanuk`과 일치시킨 뒤 SDK를 재생성하고 서버를 다시 시작하세요. 타입 자체는 정수 범위·문자열 길이·외래키 존재 여부를 검사하지 않으며 이 검사는 API 서버가 담당합니다. `UpdateInputs`에서는 모든 컬럼이 선택 사항이지만 빈 객체로 수정하면 서버가 400으로 거부합니다.

## 스키마 문서 생성

`schema.nanuk`이 있는 프로젝트 폴더에서 실행합니다.

```bash
nanuk docs
```

전역 설치 없이 실행하려면 `npx nanuk-cli@0.10.0 docs`를 사용하세요. 프로젝트 안에 설치했다면 `npx nanuk docs`로 실행합니다.

현재 폴더의 `schema.nanuk`을 검사해 **`nanuk.database.md`**를 만듭니다. `.env`나 실행 중인 MySQL 없이 생성할 수 있으며, DB에 접속하거나 데이터를 변경하지 않습니다.

| 문서 구성 | 포함하는 내용 |
| --- | --- |
| DB 명세서 | 테이블별 컬럼명·스키마 타입·NULL 허용·기본키·외래키 참조 대상 |
| ERD | 테이블과 컬럼, 기본키·외래키 및 테이블 관계를 Mermaid로 표시 |
| API 명세서 | 테이블별 GET·POST, auto 컬럼이 있으면 PATCH·DELETE, 입력 표·요청/응답 JSON 예시·상태 코드 |

예를 들어 `posts`를 정의하면 `GET /posts`의 배열 응답과 `POST /posts`의 요청 본문을 볼 수 있습니다. `id auto`가 있으면 `PATCH /posts/:id`와 `DELETE /posts/:id`도 안내합니다. 문서의 기본 주소는 `http://127.0.0.1:3000`이며 `API_PORT`를 바꿨다면 `dev`가 출력한 주소를 사용하세요.

Markdown 미리보기로 표와 JSON 예시를 읽을 수 있습니다. ERD는 **Mermaid 렌더링을 지원하는 미리보기**에서 그림으로 표시됩니다. 지원하지 않는 뷰어에서는 `erDiagram` 코드 블록으로 보입니다.

### 문서의 예시를 API에서 사용하기

- 문서와 예시는 **스키마 기준**입니다. 실제 DB 구조·저장된 데이터·현재 실행 서버를 조사한 결과가 아닙니다.
- 예시의 ID `1`은 설명용입니다. 생성 응답의 실제 ID로 수정·삭제하며, 외래키 값에는 먼저 만든 부모 행의 ID를 넣습니다.
- POST의 `NOT NULL` 컬럼은 필수입니다. PATCH의 ‘선택’은 값을 생략할 수 있다는 뜻이며, `NOT NULL` 컬럼을 `null`로 수정할 수는 없습니다.
- `auto`는 입력 본문에서 제외합니다. `auto`가 없으면 POST 응답의 `id`는 현재 서버에서 `0`이고, PATCH·DELETE는 지원하지 않습니다.
- `auto`만 있는 테이블은 빈 객체로 생성할 수 있지만 수정 가능한 컬럼이 없습니다. 문서는 잘못된 수정 예시 대신 이 제한을 안내합니다.
- 한글·`#`·`?` 같은 문자가 들어 있는 테이블 이름은 URL 인코딩된 경로로 안내합니다. JSON 본문의 컬럼 키는 원래 이름을 사용합니다.
- 명세서는 현재 CRUD 범위를 설명합니다. 인증·권한, 페이지네이션·필터·단건 조회나 Swagger/OpenAPI 파일은 생성하지 않습니다.

### 문서 재생성

스키마를 바꾼 뒤 같은 명령을 실행하세요. 기존 `nanuk.database.md`가 있으면 재생성 여부를 묻습니다. 화면에는 Yes/No 선택지가 함께 표시되며, 화살표 키로 고르거나 `y`/`n`을 바로 입력할 수 있고 기본 선택은 No입니다.

| 상황 | 결과 | 종료 코드 |
| --- | --- | --- |
| 문서가 없음 | DB 명세서·ERD·API 명세서를 새 파일로 저장 | `0` |
| Yes 선택 | 현재 스키마로 문서 전체 교체 | `0` |
| No 선택 또는 그냥 엔터(기본값) | 기존 문서 보존 | `0` |
| 확인 질문 중 Ctrl+C | 취소 안내 후 기존 문서 보존 | `130` |
| 스키마 누락·검사 실패 | 저장하지 않고 기존 문서 보존 | `1` |
| 파일 쓰기 실패 | 오류 안내 | `1` |

재생성하면 문서에 직접 추가한 설명도 교체됩니다. 유지할 메모는 별도 파일에 두세요. `docs`는 DB 구조를 변경하거나 API 서버를 다시 시작하지 않습니다.

## React와 CORS

Vite 화면을 `http://localhost:5173`에서 열면 기본 CORS 설정으로 Nanuk API를 호출할 수 있습니다. 목록을 읽는 코드는 다음과 같습니다.

```js
const response = await fetch("http://127.0.0.1:3000/posts");
if (!response.ok) {
  throw new Error(`목록 조회 실패: ${response.status}`);
}
const posts = await response.json();
```

`init`의 프론트엔드 주소 질문에는 **브라우저에서 여는 화면 주소**를 입력합니다. HTTP·HTTPS 주소인지 검사한 뒤 경로·쿼리·해시를 제거하고 Origin만 저장합니다. 예를 들어 `http://localhost:5174/posts?tab=all`은 `http://localhost:5174`로 저장합니다.

나중에 주소나 API 포트를 바꾸려면 **Nanuk을 실행하는 폴더의 `.env`**를 수정하고 `nanuk dev`를 재시작하세요.

```dotenv
FRONTEND_ORIGIN=http://localhost:5174
API_PORT=4000
```

위 설정에서 브라우저로 여는 화면 주소는 `http://localhost:5174`, `fetch`로 요청할 API 주소는 `http://127.0.0.1:4000/posts`입니다. **`FRONTEND_ORIGIN`을 바꿔도 프론트 서버의 포트나 React의 요청 주소가 자동으로 바뀌지는 않습니다.**

- Origin은 프로토콜·호스트·포트까지 일치해야 합니다. `localhost`와 `127.0.0.1`은 서로 다른 Origin입니다.
- `.env`를 직접 수정할 때는 프론트 주소 하나만, 경로나 마지막 `/` 없이 적으세요. `init`의 주소 검사·정리는 직접 편집한 값에 자동 적용되지 않습니다.
- `FRONTEND_ORIGIN`이 없거나 빈 문자열이면 `http://localhost:5173`을 사용합니다.
- CORS는 브라우저의 응답 접근을 제어합니다. 로그인·인증·권한 검사 기능은 아닙니다.

## 스키마 문법

### 지원하는 타입과 옵션

| 문법 | 생성되는 컬럼 |
| --- | --- |
| `id auto` | `INT AUTO_INCREMENT PRIMARY KEY`, 테이블당 최대 하나 |
| `age int` | 정수, NULL 허용 |
| `name varchar(20) NOT NULL` | 최대 20자 문자열, NULL 허용 안 함 |
| `content text` | 본문용 문자열, NULL 허용 |
| `user_id int NOT NULL ref users.id` | 필수 정수 컬럼과 `users.id`를 참조하는 외래키 |

파일 하나에 테이블을 여러 개 적을 수 있습니다. 빈 줄과 들여쓰기는 허용합니다. `table 이름 {`의 세 요소 사이에는 공백이 필요하며, 각 테이블의 `}`는 단독 줄에 작성합니다. 테이블마다 컬럼이 하나 이상 필요합니다.

- 타입은 소문자 `auto`, `int`, `text`, `varchar(n)`만 지원합니다. `varchar(100)`의 괄호 안에는 공백 없이 숫자를 적습니다.
- 옵션은 `NOT NULL`과 `ref 테이블.컬럼`이며 키워드의 대소문자는 구분하지 않습니다. `NOT NULL`은 NULL 값을 막으며 빈 문자열을 막지는 않습니다.
- 테이블·컬럼 이름은 1~64자이고 공백을 포함할 수 없습니다. NUL과 BMP 밖 문자(예: 많은 이모지)는 거부합니다. 이는 이름에 대한 제한이며, 저장할 문자열 값에는 한글·이모지를 사용할 수 있습니다.
- 테이블 이름 중복은 대소문자를 구분하고 컬럼 이름 중복은 구분하지 않습니다. MySQL의 테이블 이름 처리 방식은 서버 설정에 따라 달라질 수 있습니다.
- `varchar(n)`은 0~65535 범위를 검사하지만, 실제 가능한 크기는 문자셋·전체 행 크기에 따라 더 작을 수 있습니다.
- 테이블 생성 SQL은 별도 문자셋·정렬 규칙·스토리지 엔진을 지정하지 않아 DB·서버 기본값을 사용합니다. MySQL의 모든 이름·행 크기 제약을 미리 검사하지는 않습니다.

### 외래키로 테이블 연결하기

아래는 유저 한 명이 글 여러 개를 갖는 스키마입니다. **빠른 시작 스키마를 대체하는 별도 예시**이므로 새 DB에서 사용하거나 실제 DB 구조를 먼저 맞춰 주세요. 이미 만든 `posts`에 `user_id`를 자동 추가하지 않습니다.

```text
table users {
  id auto
  name varchar(20) NOT NULL
}

table posts {
  id auto
  user_id int NOT NULL ref users.id
  title varchar(100) NOT NULL
  content text
}
```

부모 `users`를 먼저 적고, 자식 컬럼의 마지막에 `ref users.id`를 붙입니다. `NOT NULL`을 생략하면 NULL을 허용하는 외래키가 됩니다.

```bash
nanuk preview
nanuk create-table
```

`preview`는 다음 SQL을 출력합니다. `create-table`은 동일한 SQL을 보여준 뒤 확인받아 실행합니다.

```sql
CREATE TABLE `users` (
`id` INT AUTO_INCREMENT PRIMARY KEY,
`name` varchar(20) NOT NULL
);
CREATE TABLE `posts` (
`id` INT AUTO_INCREMENT PRIMARY KEY,
`user_id` int NOT NULL,
`title` varchar(100) NOT NULL,
`content` text,
FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT
);
```

이 스키마로 API를 사용할 때는 **`POST /users`로 유저를 먼저 만들고**, 반환받은 ID를 글 작성의 `user_id`에 넣습니다. 예를 들어 유저의 ID가 1이면 글 본문은 `{ "user_id": 1, "title": "첫 글", "content": "안녕하세요" }`입니다.

| 외래키 규칙 | 지원 범위 |
| --- | --- |
| 참조 대상 | 같은 파일에 선언된 테이블·컬럼. 이름의 대소문자까지 일치해야 함 |
| 자료형 | 자식은 `int`, 부모는 `auto` 기본키 |
| 선언 순서 | 부모를 자식보다 먼저 작성. 자동 정렬·자기 참조·순환 참조 미지원 |
| 작성 위치 | `ref 테이블.컬럼`을 컬럼 끝에 한 번 작성. `NOT NULL`은 ref 앞에 작성 |
| 이름 구분 | 점 하나로 테이블·컬럼을 구분. 점이 포함된 이름을 참조하는 문법 미지원 |
| 삭제 규칙 | `ON DELETE RESTRICT` 고정. CASCADE·복합 외래키 미지원 |

글이 남아 있는 유저는 삭제할 수 없습니다. 글을 먼저 삭제하면 유저를 삭제할 수 있습니다. 실제 검증은 MySQL 9.3.0의 InnoDB와 `foreign_key_checks=1`에서 수행했습니다. `doctor`의 연결 성공만으로 외래키 동작까지 검증되지는 않습니다.

## DB와 테이블 생성 상세

### create-db

현재 폴더의 접속 정보로 MySQL에 접속해 `DB_NAME`의 DB를 만듭니다. 생성할 DB를 연결 옵션에 미리 지정하지 않으므로, 아직 없는 DB도 생성할 수 있습니다.

- DB 이름은 영문·숫자·밑줄(`_`), 1~64자로 제한합니다.
- 기본 문자셋은 `utf8mb4`, 정렬 규칙은 `utf8mb4_unicode_ci`입니다.
- SQL 확인 질문에서 Yes를 선택해야 생성합니다. 화살표 키로 고르거나 `y`/`n`을 바로 입력할 수 있고, No 선택이나 그냥 엔터(기본값)는 취소합니다.
- 질문 중 Ctrl+C로 취소할 수 있습니다. 기존 DB는 덮어쓰지 않고 오류를 안내합니다.

### preview와 create-table

`preview`는 **DB에 접속하지 않으며 `.env`도 필요하지 않습니다.** 출력 범위는 외래키를 포함한 `CREATE TABLE` SQL이며, CRUD·DB 생성·마이그레이션 SQL은 미리보지 않습니다. 전체 스키마가 유효해야 SQL을 출력합니다. 오류가 있으면 일부 SQL도 출력하지 않습니다. 줄 번호는 빈 줄을 포함한 원본 파일 기준입니다.

`create-table`은 접속 설정과 전체 스키마를 검사한 뒤 SQL을 보여줍니다. **Yes 한 번 선택으로 표시된 모든 테이블의 생성을 승인**하며, 파일 순서대로 하나씩 실행합니다. 대상 DB는 먼저 존재해야 합니다.

**중간에 실패해도 앞에서 생성한 테이블은 남습니다.** 기존 테이블을 건너뛰거나 구조를 변경하지 않으며, 전체 생성 작업을 롤백하지 않습니다. 다시 시도하기 전에 DB 상태를 확인하세요.

| 취소·실패 상황 | 동작 |
| --- | --- |
| 확인 질문에서 No 선택 또는 그냥 엔터(기본값) | 생성 취소, 종료 코드 0 |
| 확인 질문·연결 대기 중 Ctrl+C | SQL 실행 전에 취소, 종료 코드 130 |
| 일부 생성 후 다음 SQL 전에 취소 | 성공 개수를 안내하고 다음 SQL 실행 전 중단 |
| SQL 실행 중 취소 후 성공 응답 수신 | 성공 개수에 반영하고 다음 SQL 전에 중단. 마지막 SQL이면 전체 성공 안내 |
| SQL 실행 중 취소와 오류가 겹침 | 앞서 확인한 성공 개수와 현재 생성 여부를 확인할 수 없다는 안내 |
| 취소 없이 생성 오류 발생 | 성공 개수와 원인 안내, 종료 코드 1 |

Ctrl+C 요청이 있으면 종료 코드는 130입니다. 이미 실행 중인 SQL은 취소만으로 되돌릴 수 없으며, 응답을 받지 못했다면 DB에서 생성 여부를 확인해야 합니다. 성공한 테이블이 0개이면 개수 안내는 생략합니다.

## 설정 상세

### 읽는 위치와 우선순위

설정과 스키마는 Nanuk 설치 위치가 아닌 **명령을 실행한 현재 폴더**에서 읽습니다. 하위 폴더를 탐색하거나 스키마 경로를 인수로 받지는 않습니다.

`doctor`·`create-db`·`create-table`·`dev`가 `.env`를 읽습니다. 터미널에 이미 설정한 환경변수가 `.env`보다 우선합니다. `preview`·`generate`·`docs`는 접속 설정을 읽지 않고, 도움말·init도 기존 접속 설정을 로드하지 않습니다.

`.env` 없이 터미널 환경변수만 사용할 수도 있습니다. `doctor`는 파일이 없다는 안내 후 검사를 계속하며 다른 명령은 파일 부재를 별도로 안내하지 않습니다.

| 변수 | 의미 | 필수 여부·기본값 |
| --- | --- | --- |
| `DB_HOST` | MySQL 주소 | 필수. init 기본값 `127.0.0.1` |
| `DB_PORT` | MySQL 포트 | 필수, 1~65535 정수. init 기본값 `3306` |
| `DB_USER` | MySQL 계정 | 필수 |
| `DB_NAME` | 대상 DB | 필수 |
| `DB_PASSWORD` | 계정 비밀번호 | 빈 비밀번호 허용 |
| `FRONTEND_ORIGIN` | dev에서 허용할 프론트 Origin 하나 | 누락·빈 값이면 `http://localhost:5173` |
| `API_PORT` | Nanuk API 서버 포트 | 누락·빈 값·공백뿐이면 `3000`, 1~65535 정수 |

필수 DB 값이 없거나 공백만 있으면 누락으로 안내합니다. 다른 변수 이름을 자동으로 인식하지 않습니다. `init`은 위 기본값을 새 `.env`에 저장합니다. 직접 설정 파일을 만들 때는 필수 DB 값을 넣어야 합니다.

**`DB_PORT`는 MySQL에 접속할 포트, `API_PORT`는 프론트에서 호출할 Nanuk 서버의 포트입니다.** API 서버는 `127.0.0.1`에서만 수신합니다.

이전 버전의 `.env`에 새 변수가 없어도 기본 프론트 주소와 API 포트로 실행할 수 있습니다. 다른 값을 쓰려면 `FRONTEND_ORIGIN`과 `API_PORT`를 직접 추가하세요. `init`을 다시 실행해도 기존 `.env`의 내용을 갱신하지 않습니다.

### init의 저장·취소 동작

- `.gitignore` 준비 → 예시 스키마 준비 → `.env` 확인·입력 순서입니다. `.gitignore`의 기존 내용은 유지하고 정확한 `.env` 줄이 없으면 추가합니다.
- 기존 `schema.nanuk`은 보존합니다. 파일이 없을 때만 생성 여부를 묻고 Yes를 선택하면 예시를 만듭니다. 화살표 키로 고르거나 `y`/`n`을 바로 입력할 수 있습니다. No 선택이나 그냥 엔터(기본값)는 생성을 건너뛰고 다음 단계로 진행합니다.
- 기존 `.env`가 있으면 입력 질문을 생략하고 보존합니다. 스키마 준비는 그보다 먼저 하므로 `.env`가 있는 폴더에서도 예시 스키마만 만들 수 있습니다.
- 복잡한 Git 제외·예외 패턴을 해석하거나 이미 추적 중인 `.env`를 추적 해제하지 않습니다.
- 어느 질문에서든 Ctrl+C로 취소할 수 있습니다. 취소 안내 후 종료 코드 130으로 끝나며 새 `.env`는 만들지 않습니다. 이미 준비한 `.gitignore`와 앞서 생성한 예시 스키마는 남습니다. 뒤의 입력 검사가 실패했을 때도 앞서 만든 파일을 자동 삭제하지 않습니다.
- 새 `.env`는 모든 입력·저장 검사를 통과한 뒤에만 만듭니다. 저장 직전에 같은 이름의 파일이 생겨도 `.env`와 예시 스키마를 덮어쓰지 않도록 처리합니다.
- 비밀번호의 앞뒤 공백은 보존합니다. 한 줄 비밀번호를 `.env`로 저장하고 다시 읽었을 때 원본과 같은지 검사합니다. 작은따옴표·큰따옴표·백틱이 모두 포함되는 등 보존할 수 없는 문자 조합은 저장하지 않고 안내합니다.
- `.env`에는 비밀번호가 평문으로 저장됩니다. 입력을 숨기는 것은 파일 암호화가 아니므로 공유·커밋하지 마세요.

## 문제 해결

연결이 안 되면 `.env`가 있는 폴더에서 먼저 `nanuk doctor`를 실행하세요. 필수 설정·포트를 검사하고 실제로 `SELECT 1`이 성공한 뒤에만 연결 성공을 출력합니다.

| 상황 | 확인할 곳 |
| --- | --- |
| 필수 설정 누락 | 안내된 DB_* 값을 `.env` 또는 터미널 환경변수에 입력 |
| 인증 실패 | DB_USER·DB_PASSWORD와 계정의 접속 허용 설정 |
| 비밀번호 없이 접속하다 인증 실패 | DB_PASSWORD가 전달됐는지 확인 |
| 지정한 DB 없음 | DB_NAME 확인 또는 create-db로 생성 |
| 연결 거부 | MySQL 실행 상태·주소·포트·Docker 포트 공개 상태 |
| localhost로 접속하다 연결 거부 | DB_HOST를 127.0.0.1로 바꿔 재시도 |
| 시간 초과·연결 끊김 | 네트워크·방화벽·서버 상태 확인. 방금 재시작했다면 잠시 후 재시도 |
| schema.nanuk 없음 | 실행 폴더와 파일 이름 확인. init에서 예시 생성을 선택하거나 직접 작성 |
| 스키마 오류 | 표시된 줄 또는 테이블·컬럼의 이름·타입·옵션·참조 순서 확인 |
| 같은 DB·테이블 이름 존재 | 기존 대상 사용 또는 새 이름 사용. 자동 덮어쓰기 없음 |
| DB·테이블 생성 권한 부족 | 계정의 해당 대상에 대한 CREATE 권한 확인 |
| API_PORT 값 오류 | 1~65535 범위의 정수 사용. 누락·빈 값·공백뿐인 값은 기본값 3000 적용 |
| API 포트 사용 중 (EADDRINUSE) | 출력된 포트 번호 확인. 기존 서버를 직접 종료하거나 API_PORT를 다른 값으로 바꿔 재시작 |
| dev 시작 후 바로 종료 | 터미널의 DB·스키마·포트 오류 확인. doctor 성공만으로 API 시작이 보장되지는 않음 |
| 브라우저에서 Failed to fetch | API 서버 실행 상태를 먼저 확인하고 Network·Console의 CORS 안내와 FRONTEND_ORIGIN 비교 |
| generate가 지원하지 않는 명령으로 나옴 | 설치한 nanuk-cli가 0.8.0 이상인지 확인. 전역 설치·프로젝트 설치·npm link 중 어떤 명령을 실행하는지 확인 |
| docs가 지원하지 않는 명령으로 나옴 | nanuk-cli 0.9.0 이상인지 확인. `npx nanuk-cli@0.10.0 docs`로 실행하는 버전을 지정할 수 있음 |
| SDK 타입·호출 코드가 예전 내용임 | nanuk.config.json의 sdkOutputDir과 프론트의 import 위치를 확인하고 generate로 재생성. 별도로 복사한 파일은 자동 갱신되지 않음 |
| SDK 출력 경로 설정 오류 | 실행 폴더의 nanuk.config.json이 JSON 객체인지, sdkOutputDir이 비어 있지 않은 문자열인지 확인 |

포트 충돌 시 Nanuk은 안내 후 종료 코드 1로 끝납니다. 기존 서버를 종료하거나 다른 포트를 자동 선택하지 않습니다.

연결 성공은 테이블 구조·쓰기 권한·문자셋·시간대·CORS까지 검사했다는 뜻이 아닙니다. 인증 실패를 비밀번호 오류로 단정하거나 설정·권한을 자동 수정하지 않습니다.

### 종료 코드

| 코드 | 의미 |
| --- | --- |
| `0` | 정상 완료·도움말, 기존 .env 보존, create-db·create-table 질문에서 일반 취소 |
| `1` | 잘못된 명령·설정·스키마·파일·접속·생성 오류 또는 dev 시작 실패 |
| `130` | init·create-db 질문 중 Ctrl+C, create-table의 Ctrl+C 요청 |

`dev`는 Ctrl+C 종료 신호를 받으면 서버와 DB 연결 풀을 정리합니다. 생성 명령에서 SQL 실행 이후의 취소는 위 [생성 상세](#db와-테이블-생성-상세)를 참고하세요. `generate`의 종료 코드는 [SDK 재생성 안내](#스키마-변경-후-다시-생성하기), `docs`의 종료 코드는 [문서 재생성 안내](#문서-재생성)에 정리되어 있습니다.

## 현재 범위와 제한

- **로컬 개발용 API입니다. 로그인·인증·사용자별 권한 검사는 제공하지 않습니다.** 서버는 `127.0.0.1`에서만 수신합니다.
- 스키마에 등록한 테이블을 사용하며 실제 DB의 구조를 자동으로 읽어 스키마를 만들거나 일치 여부를 검사하지 않습니다.
- 스키마 변경 감지·자동 재시작·기존 테이블 변경·마이그레이션은 지원하지 않습니다.
- 주석 문법, 기본값, 별도 UNIQUE·인덱스, 시간 타입은 아직 지원하지 않습니다.
- SDK는 스키마에 맞는 타입을 생성하지만 서버 응답의 구조를 실행 중에 검증하지는 않습니다. 지정한 폴더에 생성하며 파일 변경을 감지해 자동 재생성하지는 않습니다.
- 프론트 .env 자동 설정, CORS 주소 자동 감지, React 화면·Express 서버 코드 생성, 호스팅·배포 자동화는 제공하지 않습니다.

## 개발에 참여하기

GitHub 소스를 받은 뒤 **Nanuk 소스 폴더에서** 실행합니다.

```bash
npm install
npm run build
npm test
node cli.js --help
```

현재 폴더에 접속 설정·스키마와 일치하는 DB 테이블을 준비한 후 `node cli.js dev`로 실행합니다. 다른 프로젝트 폴더에서 로컬 코드를 쓰려면 소스 폴더에서 한 번 `npm link`하고, 설정 폴더로 이동해 `nanuk dev`를 실행하세요.

`dist/`는 Git에 포함하지 않으므로 소스를 수정한 뒤 다시 빌드합니다. npm 설치본에는 `dist/`가 포함되며 `prepack`이 압축 전에 `npm run build`를 실행합니다. 빌드 파일이 없다는 안내가 나오면 소스 작업 시 빌드부터 확인하세요.

### 확인한 범위

**0.9.0 문서 생성 소스 검증(2026-12-09)**

- Node.js 22.19.0에서 `npm test` **176개 통과**. 기존 162개에 문서 JSON·auto 유무·특수 이름·길이 0·CLI 생성/재생성/파일 보존 등 14개를 추가했습니다.
- 실제 MySQL 9.7.1과 현재 소스를 새로 빌드한 Nest API에서 **50개 통과**(그룹 1개 + 세부 검사 49개). 생성 문서의 요청 JSON을 보내 HTTP 상태·응답·저장 결과를 비교하고, 400·404·409·500과 외래키 동작을 확인했습니다. 임시 DB는 검사 후 삭제했습니다.
- 별도 PTY에서 문서 재생성 질문의 Ctrl+C 안내·종료 코드 130·기존 파일 보존을 확인했습니다. `npm run build`도 통과했습니다.
- 실제 DB 검사와 PTY 검사는 `npm test` 176개에 합산하지 않습니다. 위 결과는 소스 검증입니다. 배포 파일의 설치 검증과 npm 공개 확인은 [개발 기록](https://github.com/jaeseong09/Nanuk/blob/main/DEVELOPMENT_LOG.md)에서 별도로 구분합니다.

실제 DB 검사를 다시 실행하려면 소스 폴더의 `.env`에 **로컬 MySQL** 접속 정보를 준비하고 아래 명령을 사용하세요. 임시 DB 생성·삭제 권한이 필요합니다. 일반 `npm test`에서는 실행되지 않습니다.

```bash
node --test test/api-docs-mysql.mjs
```

**0.8.0 소스 검증(2026-12-01~02)**

- 생성된 TypeScript SDK의 컴파일·요청 주소·삭제 응답 및 오류 전파를 검사했습니다. 주소 끝 `/` 처리와 재생성을 반영한 0.8.0 소스로 **전체 `npm test` 162개를 통과**했습니다(2026-12-02). SDK 테스트 12개가 이 집계에 포함됩니다.
- 임시 MySQL 9.3.0과 실제 생성 SDK·React·Chrome을 연결한 16개 확인 항목을 통과했습니다. CRUD 저장 결과, 부분 수정·null 처리, 외래키 관련 400·409 및 삭제 후 404, CORS 허용·차단을 확인했습니다. 이 과정에서 발견한 주소 끝 `/`의 404 문제는 위 요청 주소 회귀 검사로 보완했습니다.
- 별도 PTY에서 생성·재생성·일반 취소·Ctrl+C·잘못된 스키마의 기존 파일 보존 등 7개 시나리오를 확인했습니다. 사용자도 기존 React 게시판에서 SDK 연결을 확인했습니다.

위 검증은 소스 기준입니다. 실제 DB·브라우저·PTY 검사는 `npm test` 집계에 더하지 않습니다.

**기존 공개 기능 검증(2026-11-28~30)**

- **0.7.0 로컬 소스 전체 흐름**: 빈 폴더에서 init → preview → DB·테이블 생성 → doctor → dev → 글 작성·조회까지 14개 확인 항목 통과. 저장한 API 포트 4000·프론트 주소 5174 적용, HTTP CORS 사전 요청, 한글·이모지의 실제 DB 저장, 재실행 시 파일 보존, Ctrl+C 종료를 확인했습니다. 테스트 DB·서버는 정리했습니다. 이는 npm 설치본 검증과 구분합니다.
- **0.7.0 개별 기능 검사**: 예시 스키마 10개 시나리오와 별도 취소 검사, 프론트 주소 15개, API 포트 27개, API 목록·포트 충돌 4개 시나리오 통과. 기존 서버 보존과 오류·취소 시 종료 코드도 확인했습니다. 이 일회성 검사는 아래 자동 테스트 집계에 포함하지 않습니다.
- **자동 테스트 150개**: CLI·스키마·외래키·생성 취소·dev 로딩·CRUD 입력 검사와 HTTP 응답. 서버 그룹 1개와 세부 사례 105개를 포함한 Node 테스트 러너 집계입니다. 실제 MySQL 없이 DB 대역으로 실행합니다.
- **실제 MySQL CRUD 86건**: GET·POST 36건, PATCH 31건, DELETE 19건. 임시 DB에서 저장 결과·외래키·오류 시 데이터 유지까지 확인하고 정리했습니다.
- **실제 Chrome 검사 21건**: 별도 페이지에서 PATCH·400/404 응답·CORS 차단 확인. React 목록·작성·삭제 흐름은 사용자가 확인했습니다.
- **Node 호환성**: macOS arm64에서 22.13.0·24.0.0·24.22.1·25.9.0 각각 빌드·도움말·150개 테스트 통과. 잠금 파일의 의존성 요구 조건도 현재 engines 범위와 충돌하지 않았습니다.

기존 공개 기능의 검증일은 2026-11-28~30입니다. 실제 MySQL CRUD 86건·Chrome 21건·Node 호환성 검사는 0.6.0 준비 때 수행했고, 0.7.0에서는 위 전체 흐름·개별 기능과 기존 자동 테스트를 확인했습니다. 실제 DB·브라우저 검사는 `npm test`에 포함하지 않으며, 모든 Node 버전·OS·MySQL 구성이나 향후 의존성 업데이트를 검증한 것은 아닙니다. 상세 결과와 학습 중 막힌 지점은 [개발 기록](https://github.com/jaeseong09/Nanuk/blob/main/DEVELOPMENT_LOG.md)에 남깁니다.

## 문의와 라이선스

[GitHub Issues](https://github.com/jaeseong09/Nanuk/issues)에 실행한 명령, Node.js 버전, 기대한 결과와 실제 오류를 알려주세요. 비밀번호와 `.env` 내용은 올리지 마세요.

이 프로젝트는 [ISC 라이선스](./LICENSE)를 따릅니다.
