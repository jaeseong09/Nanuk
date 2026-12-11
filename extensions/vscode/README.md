# Nanuk for VS Code

`.nanuk` 스키마 파일을 읽기 쉽게 표시하는 VS Code 확장입니다.
테이블·컬럼·자료형·외래키를 구분하는 문법 강조와 Nanuk 곰 파일 아이콘을 제공합니다.

## 제공 기능

- `.nanuk` 파일을 **Nanuk** 언어로 인식
- `table`, 자료형(`auto`, `int`, `text`, `varchar`), `NOT NULL`, `ref` 문법 강조
- 테이블 이름, 컬럼 이름, 길이 숫자와 외래키 참조 대상 구분
- 파일 탭과 탐색기에 Nanuk 아이콘 표시
- Material Icon Theme에서 `nanuk.config.json`에 곰 아이콘 연결

글자 색은 사용 중인 VS Code 색 테마를 따릅니다. 파일 아이콘은 사용 중인 파일 아이콘 테마가 Nanuk 아이콘을 덮어쓰는지에 따라 표시가 달라질 수 있습니다.

## 설정 파일 아이콘

**확장 0.1.1부터** 설정 파일 아이콘 연결 명령을 제공합니다.

[Material Icon Theme](https://marketplace.visualstudio.com/items?itemName=PKief.material-icon-theme)를 사용한다면 명령 팔레트에서 **Nanuk: 설정 파일 아이콘 적용**을 한 번 실행하세요. `nanuk.config.json`의 탭과 탐색기 아이콘을 기존 Nanuk 곰으로 연결합니다.

- 파일 언어는 **JSON**으로 유지하므로 기본 JSON 문법 검사·자동완성·포맷 기능을 계속 사용합니다.
- 기존 `.nanuk` 문법 강조와 다른 파일의 아이콘 연결은 유지합니다.
- 설치만으로 사용자 설정을 변경하지 않습니다. 명령 실행 시 사용자 설정의 `material-icon-theme.files.associations`에 `nanuk.config.json` 한 항목을 추가합니다.
- 기존 PNG를 그대로 담은 SVG를 VS Code의 `extensions/nanuk-file-icons/nanuk-file.svg`에 저장합니다. 테마나 Nanuk 확장의 버전별 폴더 밖에 두어 업데이트 후에도 경로를 유지합니다.
- 다른 아이콘 테마에서는 이 명령을 적용하지 않고 안내합니다. 모든 테마에서 설정 파일 아이콘을 보장하는 기능은 아닙니다.
- 작업 공간에 같은 파일 이름의 아이콘 연결이 있으면 해당 설정이 우선할 수 있습니다. 적용 후 안내가 표시되면 작업 공간 설정을 확인하세요.
- 되돌리려면 사용자 설정의 `material-icon-theme.files.associations`에서 `nanuk.config.json` 항목만 지우세요. 확장을 제거해도 이 사용자 설정은 자동 삭제되지 않습니다.

표시가 바로 바뀌지 않으면 **Developer: Reload Window**로 창을 다시 불러오세요. 연결 방식은 [Material Icon Theme의 사용자 SVG 아이콘 안내](https://github.com/material-extensions/vscode-material-icon-theme#custom-svg-icons)를 따릅니다.

## 스키마 예시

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

위 내용을 `schema.nanuk`으로 저장하면 문법 강조가 적용됩니다.

## 설치

VS Code **1.90.0 이상**에서 사용할 수 있습니다.

### Marketplace에서 설치

1. VS Code의 확장 화면을 엽니다.
2. 검색창에 `@id:jaeseong09.nanuk-vscode`를 입력합니다.
3. 제작자가 **Jaeseong**, 확장 ID가 **jaeseong09.nanuk-vscode**인 Nanuk 확장을 선택하고 **Install**을 누릅니다.
4. `.nanuk` 파일을 열면 언어 인식과 문법 강조가 적용됩니다.

### VSIX 파일로 설치

직접 만든 설치 파일이나 전달받은 VSIX 파일은 다음과 같이 설치할 수 있습니다.

1. 명령 팔레트를 엽니다. macOS에서는 `Cmd+Shift+P`, Windows/Linux에서는 `Ctrl+Shift+P`입니다.
2. **Extensions: Install from VSIX...**를 실행합니다.
3. `nanuk-vscode-0.1.1.vsix` 파일을 선택합니다.
4. 필요한 경우 창을 다시 불러온 뒤 `.nanuk` 파일을 엽니다.

언어가 자동으로 인식되지 않으면 오른쪽 아래의 언어 모드를 눌러 **Nanuk**을 선택하세요.

## Nanuk CLI와 함께 사용하기

이 확장은 편집기의 언어 표시 기능을 제공합니다. DB 생성, SQL 미리보기, 로컬 CRUD API 실행은 별도로 설치한 [Nanuk CLI](https://www.npmjs.com/package/nanuk-cli)를 사용합니다.

문법 강조는 스키마 유효성 검사가 아닙니다. 스키마 오류와 생성할 SQL은 프로젝트 폴더에서 `nanuk preview`로 확인할 수 있습니다.

## 확장 개발 및 포장

포장 도구를 실행하려면 Node.js **22 이상**이 필요합니다. 이 조건은 확장을 사용하는 VS Code의 요구 버전과 별개입니다.

저장소의 `extensions/vscode` 폴더에서 실행합니다.

```bash
npm ci
code --new-window --extensionDevelopmentPath="$PWD" ../..
```

확장을 수정한 뒤 개발용 창에서 **Developer: Reload Window**를 실행하면 변경 사항을 확인할 수 있습니다.

설치 파일을 만들 때는 같은 폴더에서 실행합니다.

```bash
npx vsce package
```

`package.json`의 `files` 배열로 문법 파일·최종 아이콘·명령 실행 코드·README·라이선스만 포장합니다. 확장 버전은 Nanuk CLI와 별도로 관리합니다.

## 라이선스

ISC · Copyright (c) 2026 jaeseong09. 라이선스 전문은 함께 포함된 `LICENSE` 파일을 참고하세요.
