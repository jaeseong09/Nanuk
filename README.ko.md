<h1 align="center">
  <img src="https://cdn.jsdelivr.net/npm/nanuk-cli@latest/assets/nanuk-logo.png" alt="Nanuk" width="400">
</h1>

<p align="center">
  <img src="assets/nanuk-mascot.svg" alt="Nanuk 마스코트" width="110">
</p>

<p align="center">프론트 프로젝트를 위한 로컬 MySQL 백엔드 퀵스타터</p>
<p align="center">
  <a href="https://github.com/jaeseong09/Nanuk#readme">English</a> · 한국어 ·
  <a href="https://www.npmjs.com/package/nanuk-cli">npm</a> ·
  <a href="https://github.com/jaeseong09/Nanuk/issues">피드백·문제 제보</a>
</p>

간단한 스키마 파일을 작성해 MySQL 테이블을 만들고 CRUD API를 실행합니다. 프론트에서 사용할 TypeScript 타입과 API 호출 함수도 원하는 폴더에 생성할 수 있습니다.

프론트 화면에 데이터를 붙이고 싶지만 백엔드 구현이 낯선 사람을 위한 도구입니다. MySQL은 직접 준비하고, Nanuk은 내 컴퓨터에서 API를 실행합니다.

**현재는 로컬 개발용입니다.** 로그인·인증·사용자별 권한 검사는 없으며 API는 `127.0.0.1`에서만 수신합니다. CLI 질문과 오류 안내는 한국어로 제공합니다.

## 스키마 하나로 시작하기

```text
table posts {
  id auto
  title varchar(100) NOT NULL
  content text
}
```

이 스키마와 일치하는 테이블을 만든 뒤 `nanuk dev`를 실행하면 다음 API를 사용할 수 있습니다.

```text
GET    /posts
POST   /posts
PATCH  /posts/:id
DELETE /posts/:id
```

`nanuk generate`로 생성한 SDK는 프론트에서 import해 사용합니다.

```ts
import { createClient } from "./nanuk.generated";

const api = createClient("http://127.0.0.1:3000");

const created = await api.createRow("posts", { title: "Nanuk으로 쓴 글" });
const posts = await api.getRows("posts"); // 스키마에 맞는 타입 적용
await api.updateRow("posts", created.id, { title: "수정한 제목" });
await api.deleteRow("posts", created.id);
```

**타입은 실제 MySQL 테이블이 아닌 `schema.nanuk`을 기준으로 생성합니다.** 직접 실행한 `ALTER TABLE` 변경을 감지하지 않으므로, 불일치 경고 없이 생성된 타입과 실제 DB 구조가 달라질 수 있습니다. 스키마를 수정하지 않고 SDK만 재생성해도 이 차이는 해결되지 않습니다.

SDK는 직접 읽고 수정할 수 있는 소스 파일입니다. 다만 재생성하면 교체되므로 앱 전용 코드는 별도 파일에서 SDK를 import해 작성하세요.

## 빠른 시작

이 문서는 **0.10.0 사용법**입니다. Node.js **22.x는 22.13.0 이상, 또는 24 이상**, npm, 실행 중인 MySQL이 필요합니다. 예시를 실행할 계정에는 DB·테이블 생성 및 데이터 조회·작성·수정·삭제 권한이 있어야 합니다.

### 1. 초기 설정

```bash
npm install -g nanuk-cli@0.10.0
mkdir nanuk-demo
cd nanuk-demo
nanuk init
```

예시 스키마 생성 질문에 `y`를 선택하세요. MySQL 접속 정보를 입력하고 새 연습용 DB 이름(예: `nanuk_demo`)을 정합니다. 예시 스키마는 위의 `posts` 테이블입니다.

`.env`, `.gitignore`, 선택한 경우 `schema.nanuk`이 준비됩니다. 기존 `.env`와 스키마 파일은 보존합니다.

| 설정 | init 기본값 |
| --- | --- |
| MySQL 주소·포트 | `127.0.0.1` · `3306` |
| DB 사용자·DB 이름 | 필수 입력, 기본값 없음 |
| DB 비밀번호 | 빈 값 허용, 화면에 입력을 표시하지 않음 |
| 프론트 주소 | `http://localhost:5173` |
| API 포트 | `3000` |

설치 이름은 `nanuk-cli`, 실행 명령은 `nanuk`입니다. 전역 설치 없이 쓰려면 `npx nanuk-cli@0.10.0 init`에서 `init`을 원하는 명령으로 바꾸세요.

### 2. 테이블 생성과 API 실행

```bash
nanuk preview
nanuk create-db     # 대상 DB가 이미 있으면 생략
nanuk create-table
nanuk doctor
nanuk dev
```

생성 질문에서는 SQL을 확인하고 `y`를 입력하세요. 기존 DB·테이블은 덮어쓰지 않습니다. `doctor`는 실제 연결을 검사하고, `dev`는 API를 실행한 뒤 주소와 사용 가능한 경로를 출력합니다.

다른 터미널에서 글을 작성하고 조회해 보세요.

```bash
curl -X POST http://127.0.0.1:3000/posts \
  -H 'Content-Type: application/json' \
  -d '{"title":"첫 번째 글"}'

curl http://127.0.0.1:3000/posts
```

작성 응답은 `{"id":1}` 같은 ID 객체이며, 조회 응답은 저장된 행의 배열입니다. API 포트를 바꿨다면 `dev`에 표시된 주소를 사용하세요. Ctrl+C로 서버와 DB 연결 풀을 종료합니다.

### 3. 프론트 폴더에 SDK 생성

`schema.nanuk`이 있는 폴더에서 실행합니다.

```bash
nanuk generate
```

처음에는 출력 폴더를 묻습니다. 예를 들어 프론트 폴더가 `nanuk-demo` 옆의 `my-frontend`라면 `../my-frontend/src`를 입력하세요. 엔터만 누르면 현재 폴더를 사용합니다.

SDK 저장에 성공하면 **스키마 옆의 `nanuk.config.json`**에 경로를 저장합니다.

```json
{
  "sdkOutputDir": "../my-frontend/src"
}
```

SDK는 `my-frontend/src/nanuk.generated.ts`에 생성됩니다. 다음 실행부터 같은 경로를 사용하므로 매번 복사할 필요가 없습니다. 기존 SDK가 있으면 교체 여부를 묻습니다.

- 상대 경로는 명령 실행 폴더 기준이며 절대 경로도 지원합니다. 필요한 출력 폴더는 생성합니다.
- 위치를 바꾸려면 `sdkOutputDir`을 수정하고 다시 실행하세요. 이전 위치의 파일은 그대로 남습니다.
- 재생성을 거절하거나 Ctrl+C로 취소하면 기존 SDK를 보존합니다. 잘못된 설정은 다른 경로로 넘어가지 않고 오류를 안내합니다.
- 생성 파일만 교체합니다. 별도 파일의 앱 코드는 유지되며, 생성 파일 내부에 직접 추가한 코드는 재생성에 동의하면 교체됩니다.

프론트에서는 위 예시처럼 SDK를 import하세요. 백엔드 `.env`의 `FRONTEND_ORIGIN`을 실제 프론트 주소에 맞춘 뒤 `nanuk dev`를 다시 실행합니다. CORS 설정은 인증 기능이 아닙니다.

SDK는 `Tables`, `CreateInputs`, `UpdateInputs`, `createClient`를 내보냅니다. 작성·수정 타입에서 `auto`는 제외하고, NULL 허용 컬럼은 `null`을 포함하며, 수정 필드는 모두 선택 사항입니다. TypeScript 타입과 별개로 API가 읽어 둔 스키마를 기준으로 입력 규칙을 검사합니다. 이 검사가 실제 DB와 스키마의 일치를 보장하지는 않습니다.

## 명령어

스키마와 설정이 있는 폴더에서 실행합니다.

| 명령 | 하는 일 |
| --- | --- |
| `nanuk init` | 접속 설정·Git 제외 규칙·선택적 예시 스키마 준비 |
| `nanuk preview` | DB 접속 없이 스키마 검사·CREATE TABLE SQL 출력 |
| `nanuk create-db` | SQL 확인과 동의 후 DB 생성 |
| `nanuk create-table` | 확인 후 테이블·외래키 생성 |
| `nanuk doctor` | 접속 설정 검사·실제 MySQL 연결 확인 |
| `nanuk dev` | 로컬 CRUD API 실행 |
| `nanuk generate` | 저장한 폴더에 타입·CRUD SDK 생성 |
| `nanuk docs` | DB 명세서·Mermaid ERD·API 명세서를 `nanuk.database.md`로 생성 |
| `nanuk --help` | 도움말 표시 |

`preview`, `generate`, `docs`에는 MySQL이나 `.env`가 필요하지 않습니다. 문서는 실제 DB를 조회한 결과가 아닌 스키마 기준입니다.

## SQL 미리보기와 입력값 처리

`nanuk preview`는 `schema.nanuk`에서 만든 **외래키를 포함한 `CREATE TABLE` SQL**을 출력합니다. MySQL에 접속하거나 SQL을 실행하지 않습니다. CRUD 요청·`CREATE DATABASE`·마이그레이션 미리보기는 지원하지 않으며, 실제 DB에서 실행에 성공할지도 확인하지 않습니다.

`create-db`와 `create-table`도 SQL을 먼저 보여주고, 확인 질문에 `y`를 입력해야 접속·실행합니다. 대소문자는 구분하지 않습니다. **`--dry-run` 옵션은 없습니다.** 현재 명령 뒤의 추가 인수는 무시하므로 이 옵션을 붙여도 실행을 막지 못합니다. 실행 없이 테이블 생성 SQL만 보려면 `nanuk preview`를 사용하세요.

API는 값과 테이블·컬럼 이름을 나누어 처리합니다.

- **값:** POST·PATCH의 필드 값과 PATCH·DELETE의 행 ID는 SQL의 `?`와 별도 값 배열로 나누어 `mysql2.query(sql, values)`에 전달합니다. DB 계층을 호출하기 전에 지원 자료형·길이·NULL 허용·ID 범위를 검사합니다.
- **이름:** 요청한 테이블과 입력 컬럼이 읽어 둔 스키마에 있는지 확인하고, SQL에 넣을 테이블·컬럼 이름은 `escapeId(name, true)`로 감쌉니다. 이름을 값 자리의 `?`에 넣지는 않습니다.
- **테이블 정의:** 생성 SQL에는 파서가 지원하는 자료형·옵션을 사용하며 테이블·컬럼·참조 대상 이름은 별도로 이스케이프합니다.

현재 `query`는 드라이버에서 값을 이스케이프하여 SQL을 조립하는 방식이며, **서버 측 prepared statement를 사용하지 않습니다.** 이 방식은 `NO_BACKSLASH_ESCAPES`가 꺼져 있어야 하며, Nanuk은 현재 해당 SQL 모드를 검사하지 않습니다. 입력값 처리가 인증·권한 검사를 대신하지는 않습니다. [입력값 처리 상세 설명](docs/guide.ko.md#sql에-입력값을-전달하는-방식)을 참고하세요.

## 지원하는 스키마와 API

한 파일에 여러 테이블을 작성할 수 있습니다. 타입은 `auto`, `int`, `text`, `varchar(n)`을 지원합니다. 필수 값에는 `NOT NULL`을 붙이고, `int` 컬럼 끝에 `ref users.id`를 붙여 먼저 선언한 테이블의 `auto` 기본키를 참조합니다.

외래키 삭제 규칙은 `ON DELETE RESTRICT`입니다. 부모 테이블을 먼저 작성해야 하며 자기 참조·순환 참조·복합키는 지원하지 않습니다. `NOT NULL`은 빈 문자열을 막지는 않습니다.

모든 테이블에 목록·작성 API를 제공하고 `auto` 기본키가 있을 때 수정·삭제를 지원합니다. 목록 응답은 배열이며 위 작성·수정·삭제 예시는 전체 행 대신 ID 객체를 반환합니다. 입력 컬럼·필수 값·자료형·정수 범위·문자열 길이를 검사합니다.

[VS Code 확장](https://marketplace.visualstudio.com/items?itemName=jaeseong09.nanuk-vscode)은 스키마 문법 강조와 파일 아이콘을 제공합니다. 확장 0.1.1부터 Material Icon Theme 사용 시 **Nanuk: 설정 파일 아이콘 적용** 명령으로 `nanuk.config.json`에도 곰 아이콘을 연결할 수 있습니다.

## 현재 한계

- **로컬 개발용:** 로그인·권한 검사·호스팅·배포 자동화가 없습니다. DB 비밀번호는 Git에 올리지 마세요.
- **마이그레이션 없음:** `schema.nanuk`을 수정해도 기존 테이블은 변경되지 않습니다. 같은 이름의 테이블이 있으면 `create-table`은 오류를 안내하며 삭제·재생성하지 않습니다. 컬럼 이름 등 구조를 바꾸려면 직접 DB를 변경하고 스키마를 맞춘 뒤 SDK 재생성과 API 재시작을 해야 합니다.
- **DB·스키마 일치 검사 없음:** `doctor`는 연결을 검사하며 실제 테이블과 스키마를 비교하지 않습니다. DB 변경과 스키마 파일 변경을 서로 자동 반영하지 않습니다.
- **백엔드 프로젝트를 생성하지 않음:** `dev`는 Nanuk에 포함된 Nest 서버를 실행합니다. 사용자 비즈니스 로직을 추가하는 공식 확장 지점은 아직 없습니다.
- **제한된 스키마 문법:** 기본값·별도 인덱스·UNIQUE·시간 타입·주석 문법은 아직 없습니다.
- **테이블 생성 전체 롤백 없음:** 중간 실패 전에 생성된 테이블은 남습니다.
- **SDK 제한:** 재생성은 직접 실행하며 응답 구조를 런타임에 검사하지 않습니다. 오류는 작업 이름·HTTP 상태만 전달합니다. `auto` 없는 테이블의 수정·삭제 호출을 SDK 타입에서 제외하지는 않습니다.

설정 상세, 외래키 예시, 오류 대응, 종료 코드는 [상세 사용 안내](https://github.com/jaeseong09/Nanuk/blob/main/docs/guide.ko.md)를 참고하세요.

## 피드백을 받고 싶습니다

백엔드를 공부하면서 Nanuk을 만들고 있습니다. 작은 CLI로 프론트 화면에 로컬 MySQL 데이터를 붙이는 과정을 더 이해하기 쉽게 만들 수 있을지 확인하고 싶습니다.

써보셨다면 다음 내용이 궁금합니다.

- 설정 과정에서 막히거나 직접 고쳐야 했던 부분이 있었나요?
- 이 흐름을 사용할 의향이 있나요? 기존 도구가 더 편하다면 어떤 점인가요?
- 기본 CRUD 이후에는 어떤 기능이 필요했나요?

[이슈](https://github.com/jaeseong09/Nanuk/issues)에 OS, Node·MySQL 버전, 시도한 작업과 오류를 남겨주세요. 비밀번호 등 민감한 정보는 지워주세요. 기능뿐 아니라 도구의 방향에 대한 의견도 환영합니다.

## 개발 참여

```bash
git clone https://github.com/jaeseong09/Nanuk.git
cd Nanuk
npm ci
npm run build
npm test
node cli.js --help
```

일반 테스트는 임시 파일과 DB 대역을 사용하므로 실행 중인 MySQL이 필요하지 않습니다. 런타임은 Nest와 mysql2를 사용합니다. npm 설치본에는 서버 빌드 파일이 포함되어 별도 TypeScript 빌드가 필요하지 않습니다.

날짜별 검증·배포 준비 내역은 [개발 기록](https://github.com/jaeseong09/Nanuk/blob/main/DEVELOPMENT_LOG.md)에 남깁니다.

## 라이선스

[ISC](https://github.com/jaeseong09/Nanuk/blob/main/LICENSE) · Copyright (c) 2026 jaeseong09.
