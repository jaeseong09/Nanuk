const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');

async function setup(t, options = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'nanuk-icon-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const extensionRoot = path.resolve(__dirname, '..');
  const themeRoot = path.join(root, 'extensions', 'material-icon-theme');
  const calls = { updates: [], info: [], warnings: [], errors: [] };
  let associations = { 'keep.ts': 'typescript', ...(options.associations || {}) };
  const commands = new Map();
  const configuration = {
    inspect: () => ({ globalValue: associations }),
    get: () => options.workspaceOverride ? { ...associations, "nanuk.config.json": "json" } : associations,
    update: async (key, value, scope) => {
      calls.updates.push({ key, value, scope });
      associations = value;
    },
  };
  const vscode = {
    Uri: { joinPath: (uri, ...parts) => ({ fsPath: path.join(uri.fsPath, ...parts) }) },
    ConfigurationTarget: { Global: 1 },
    extensions: { getExtension: () => options.noTheme ? undefined : {
      extensionUri: { fsPath: themeRoot },
      packageJSON: { contributes: { iconThemes: [{ id: 'material-icon-theme', path: './dist/material-icons.json' }] } },
    } },
    workspace: {
      getConfiguration: (section) => section === 'workbench'
        ? { get: () => options.theme || 'material-icon-theme' } : configuration,
      fs: {
        readFile: (uri) => fs.readFile(uri.fsPath),
        createDirectory: (uri) => fs.mkdir(uri.fsPath, { recursive: true }),
        writeFile: (uri, content) => {
          if (options.failWrite) throw new Error('write failed');
          return fs.writeFile(uri.fsPath, content);
        },
      },
    },
    window: {
      showInformationMessage: (text) => {
        calls.info.push(text);
        return options.pendingInfo ? new Promise(() => {}) : Promise.resolve();
      },
      showWarningMessage: async (text) => calls.warnings.push(text),
      showErrorMessage: async (text) => calls.errors.push(text),
    },
    commands: { registerCommand: (id, callback) => {
      commands.set(id, callback);
      return { dispose() { commands.delete(id); } };
    } },
  };
  const source = await fs.readFile(path.join(extensionRoot, 'extension.js'), 'utf8');
  const module = { exports: {} };
  vm.runInNewContext(source, {
    require: (id) => id === 'vscode' ? vscode : require(id), module, exports: module.exports, Buffer,
  });
  module.exports.activate({ extensionUri: { fsPath: extensionRoot }, subscriptions: [] });
  const command = commands.get('nanuk.applyConfigIcon');
  assert.equal(typeof command, 'function');
  return { root, calls, command, extensionRoot, getAssociations: () => associations };
}

test('설정 파일 아이콘만 연결하고 기존 연결과 원본 PNG를 보존한다', async (t) => {
  const context = await setup(t, { associations: { 'nanuk.config.json': 'json' } });
  await context.command();
  assert.equal(context.calls.errors.length, 0);
  assert.equal(context.calls.info.length, 1);
  const associations = context.getAssociations();
  assert.equal(associations['keep.ts'], 'typescript');
  assert.equal(associations['nanuk.config.json'], '../../nanuk-file-icons/nanuk-file');
  assert.equal(Object.keys(associations).length, 2);
  assert.equal(context.calls.updates[0].key, 'files.associations');
  assert.equal(context.calls.updates[0].scope, 1);
  const svg = await fs.readFile(path.join(context.root, 'extensions/nanuk-file-icons/nanuk-file.svg'), 'utf8');
  const original = await fs.readFile(path.join(context.extensionRoot, 'icons/nanuk-file.png'));
  const encoded = svg.match(/base64,([A-Za-z0-9+/=]+)/)[1];
  assert.deepEqual(Buffer.from(encoded, 'base64'), original);
  // 재실행해도 다른 파일 연결을 지우거나 별도 테마로 전환하지 않는다.
  await context.command();
  assert.equal(context.getAssociations()['keep.ts'], 'typescript');
  assert.equal(context.calls.errors.length, 0);
});

for (const options of [{ noTheme: true }, { theme: 'vs-seti' }]) {
  test('지원 테마가 없거나 선택되지 않았으면 안내하고 설정을 유지한다: ' + JSON.stringify(options), async (t) => {
    const context = await setup(t, options);
    await context.command();
    assert.equal(context.calls.updates.length, 0);
    assert.equal(context.calls.info.length, 0);
    assert.equal(context.calls.warnings.length, 1);
    await assert.rejects(fs.stat(path.join(context.root, 'extensions/nanuk-file-icons')), { code: 'ENOENT' });
  });
}

test('아이콘 저장 실패 시 성공 안내나 설정 변경을 하지 않는다', async (t) => {
  const context = await setup(t, { failWrite: true });
  await context.command();
  assert.equal(context.calls.updates.length, 0);
  assert.equal(context.calls.info.length, 0);
  assert.equal(context.calls.errors.length, 1);
});


test('알림을 닫지 않아도 아이콘 명령은 완료된다', async (t) => {
  const context = await setup(t, { pendingInfo: true });
  let timer;
  try {
    await Promise.race([
      context.command(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('알림 응답 대기')), 1000); }),
    ]);
    assert.equal(context.calls.info.length, 1);
  } finally {
    clearTimeout(timer);
  }
});

test('작업 공간 설정이 우선하면 성공 대신 충돌을 안내한다', async (t) => {
  const context = await setup(t, { workspaceOverride: true });
  await context.command();
  assert.equal(context.calls.updates.length, 1);
  assert.equal(context.calls.info.length, 0);
  assert.equal(context.calls.warnings.length, 1);
});
