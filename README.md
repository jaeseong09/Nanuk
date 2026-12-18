<h1 align="center">
  <img src="https://cdn.jsdelivr.net/npm/nanuk-cli@latest/assets/nanuk-logo.png" alt="Nanuk" width="400">
</h1>

<p align="center">
  <img src="assets/nanuk-mascot.svg" alt="Nanuk mascot" width="110">
</p>

<p align="center">A local MySQL backend starter for frontend projects.</p>
<p align="center">
  English · <a href="https://github.com/jaeseong09/Nanuk/blob/main/README.ko.md">한국어</a> ·
  <a href="https://www.npmjs.com/package/nanuk-cli">npm</a> ·
  <a href="https://github.com/jaeseong09/Nanuk/issues">Feedback & issues</a>
</p>

Write a small schema file, create MySQL tables, and run a CRUD API. Generate TypeScript types and API calls into your frontend project when you need them.

Nanuk is for local prototypes and learning projects where you want to connect a frontend to MySQL before writing a backend yourself. You provide the MySQL server; Nanuk runs the API on your machine.

**Current scope:** local development only. There is no authentication or per-user authorization, and the API listens on `127.0.0.1`. CLI prompts and error messages are currently in **Korean**.

## A schema becomes an API

```text
table posts {
  id auto
  title varchar(100) NOT NULL
  content text
}
```

With the matching tables created, `nanuk dev` serves:

```text
GET    /posts
POST   /posts
PATCH  /posts/:id
DELETE /posts/:id
```

`nanuk generate` creates a TypeScript file you can import in your app:

```ts
import { createClient } from "./nanuk.generated";

const api = createClient("http://127.0.0.1:3000");

const created = await api.createRow("posts", { title: "Hello from Nanuk" });
const posts = await api.getRows("posts"); // Typed from your schema
await api.updateRow("posts", created.id, { title: "Updated title" });
await api.deleteRow("posts", created.id);
```

**Type generation is based on `schema.nanuk`, not the live MySQL tables.** Nanuk does not detect manual `ALTER TABLE` changes, so generated types can disagree with the database without a mismatch warning. Regenerating from an unchanged schema does not fix that mismatch.

The SDK is a generated source file. You can read and edit it, but regeneration replaces it. Keep app-specific code in separate files that import the SDK.

## Try it

This guide covers **0.10.0**. You need Node.js **22.13+ within 22.x, or 24+**, npm, and a running MySQL server. Your MySQL account needs permission to create the demo database and tables, and to read and write their data.

### 1. Prepare a project

```bash
npm install -g nanuk-cli@0.10.0
mkdir nanuk-demo
cd nanuk-demo
nanuk init
```

Choose `y` when asked to create an example schema. Enter your MySQL connection details and a new demo database name, such as `nanuk_demo`. The example schema is the `posts` table shown above.

`init` prepares `.env`, `.gitignore`, and optionally `schema.nanuk`. Existing `.env` and schema files are kept.

| Setting | Default in `init` |
| --- | --- |
| MySQL host / port | `127.0.0.1` / `3306` |
| DB user / database name | Required; no default |
| DB password | Empty password allowed; input is hidden |
| Frontend origin | `http://localhost:5173` |
| API port | `3000` |

The npm package is named `nanuk-cli`; the command is `nanuk`. Without a global install, use `npx nanuk-cli@0.10.0 init` and replace `init` with the command you need.

### 2. Create the tables and start the API

```bash
nanuk preview
nanuk create-db     # Skip this if the target database already exists
nanuk create-table
nanuk doctor
nanuk dev
```

Review the SQL and enter `y` at the creation prompts. Existing databases and tables are not overwritten. `doctor` checks the connection; `dev` starts the API and prints its address and routes.

In a second terminal:

```bash
curl -X POST http://127.0.0.1:3000/posts \
  -H 'Content-Type: application/json' \
  -d '{"title":"My first post"}'

curl http://127.0.0.1:3000/posts
```

The POST returns an ID object such as `{"id":1}`. The GET returns an array containing the new row. Use the port printed by `dev` if you changed it. Ctrl+C stops the API and closes its DB connection pool.

### 3. Generate the SDK into your frontend

From the folder containing `schema.nanuk`, run:

```bash
nanuk generate
```

On the first run, choose an output folder. For example, if your frontend is next to `nanuk-demo`, enter `../my-frontend/src`. Pressing Enter selects the current folder.

After the SDK is written successfully, Nanuk saves the choice in **`nanuk.config.json` beside your schema**:

```json
{
  "sdkOutputDir": "../my-frontend/src"
}
```

The generated file is `my-frontend/src/nanuk.generated.ts`. Subsequent runs reuse that path and ask before replacing an existing SDK. You do not need to copy it after each generation.

- Relative paths are resolved from the folder where you run `nanuk generate`; absolute paths also work. Missing output folders are created.
- To move future output, edit `sdkOutputDir` and run `generate` again. The old file is left in place.
- Declining regeneration or pressing Ctrl+C preserves the existing SDK. Invalid config files produce an error instead of silently choosing another path.
- Regeneration updates the generated file only. Code in separate files stays in place; edits inside the generated file are replaced after confirmation.

In your frontend, import the generated file as shown above. Set `FRONTEND_ORIGIN` in the backend's `.env` to your frontend's browser origin, then restart `nanuk dev`. CORS is not authentication.

The SDK exports `Tables`, `CreateInputs`, `UpdateInputs`, and `createClient`. `auto` fields are omitted from write inputs, nullable fields include `null`, and update fields are optional. TypeScript types do not perform runtime validation; the API validates supported inputs against the loaded schema. This does not verify that the schema matches the database.

## Commands

Run these from the folder containing your schema and settings.

| Command | What it does |
| --- | --- |
| `nanuk init` | Prepare connection settings, Git ignore rules, and an optional sample schema |
| `nanuk preview` | Validate the schema and print CREATE TABLE SQL without a DB connection |
| `nanuk create-db` | Create a database after SQL review and confirmation |
| `nanuk create-table` | Create tables and foreign keys after confirmation |
| `nanuk doctor` | Check connection settings and test MySQL connectivity |
| `nanuk dev` | Run the local CRUD API |
| `nanuk generate` | Generate types and a CRUD SDK into the saved output folder |
| `nanuk docs` | Generate DB tables, a Mermaid ERD, and API documentation in `nanuk.database.md` |
| `nanuk --help` | Show usage |

`preview`, `generate`, and `docs` work without MySQL or `.env`. Documentation is derived from the schema, not from introspecting the live database.

## SQL preview and input handling

Run `nanuk preview` to print the `CREATE TABLE` statements, including foreign keys, generated from `schema.nanuk`. It does not connect to MySQL or execute SQL. It does not preview CRUD requests, `CREATE DATABASE`, or migrations, and it cannot confirm that the statements will succeed against your database.

`create-db` and `create-table` also show their SQL before asking for confirmation. They connect and execute only after you answer `y` (case-insensitive). **There is no `--dry-run` option.** Extra arguments are currently ignored, so adding that flag does not prevent execution. Use `nanuk preview` for a table-creation preview without execution.

The API handles values and SQL identifiers separately:

- **Values:** POST/PATCH field values and PATCH/DELETE row IDs use `?` placeholders and a separate values array passed to `mysql2.query(sql, values)`. The API checks supported types, lengths, nullability, and ID ranges before calling the database layer.
- **Names:** requested tables and input columns must exist in the loaded schema. Table and column names are then quoted with `escapeId(name, true)`; names are not passed as value placeholders.
- **Table definitions:** creation SQL uses the parser's supported types and options, with table, column, and reference names escaped separately.

The current `query` path escapes and formats values in the driver; it does **not** use server-side prepared statements. Its escaping requires `NO_BACKSLASH_ESCAPES` to be disabled; Nanuk does not currently check that SQL mode. These mechanisms do not provide authentication or authorization. See the [detailed input-handling notes (Korean)](docs/guide.ko.md#sql에-입력값을-전달하는-방식).

## Schema and API support

A schema can contain multiple tables. Supported types are `auto`, `int`, `text`, and `varchar(n)`. Add `NOT NULL` for required values, or `ref users.id` at the end of an `int` column to reference a previously declared table's `auto` key.

Foreign keys use `ON DELETE RESTRICT`. Parent tables must come first; self references, cycles, and composite keys are not supported. `NOT NULL` does not reject empty strings.

Every table has list and create routes. Update and delete routes require an `auto` key. List responses are arrays; write examples above return an ID object, not the full row. API input checks cover known columns, required values, types, integer ranges, and string lengths.

The [VS Code extension](https://marketplace.visualstudio.com/items?itemName=jaeseong09.nanuk-vscode) adds schema syntax highlighting and file icons. Version 0.1.1 also provides **Nanuk: 설정 파일 아이콘 적용** to associate `nanuk.config.json` with the bear icon when using Material Icon Theme.

## Limits to know before using it

- **Local development only:** no login, authorization, hosted service, or deployment automation. Keep DB credentials out of version control.
- **No migrations:** editing `schema.nanuk` does not alter existing tables. `create-table` reports an error when a table already exists; it does not drop and recreate it. For a column rename or another structure change, apply the DB change yourself, keep the schema file in sync, regenerate the SDK, and restart the API.
- **No DB/schema consistency check:** `doctor` tests connectivity, not agreement between the schema and live tables. Neither DB changes nor schema-file changes are automatically synchronized.
- **No generated backend project:** `dev` runs Nanuk's bundled Nest server. There is no supported extension point for custom business logic yet.
- **A small schema language:** no defaults, independent indexes, `UNIQUE`, date/time types, or schema comments yet.
- **No automatic rollback of table creation:** if creation stops partway through, previously created tables remain.
- **SDK limits:** regeneration is explicit; responses are not validated at runtime. Errors currently include the operation and HTTP status, not the server's detailed message. SDK types do not yet exclude update/delete calls for tables without an `auto` key.

For configuration details, foreign-key examples, error handling, and exit codes, see the [full guide in Korean](https://github.com/jaeseong09/Nanuk/blob/main/docs/guide.ko.md).

## Feedback

I'm building Nanuk while learning backend development. The question I'm trying to answer is whether a small CLI can make the path from a frontend screen to local MySQL data easier to understand.

If you try it, I'd especially like to hear:

- Where did setup become confusing or require a manual fix?
- Would you use this workflow, or does your current tool already handle it better?
- What would you need once basic CRUD is no longer enough?

[Open an issue](https://github.com/jaeseong09/Nanuk/issues) with your OS, Node/MySQL versions, what you tried, and any error output. Remove passwords and other secrets before sharing. Feedback on the scope is welcome too.

## Development

```bash
git clone https://github.com/jaeseong09/Nanuk.git
cd Nanuk
npm ci
npm run build
npm test
node cli.js --help
```

The standard tests use temporary files and DB substitutes; they do not require a running MySQL server. Runtime dependencies include Nest and mysql2. The published npm package includes the built server, so users do not need a separate TypeScript build.

See the [development log in Korean](https://github.com/jaeseong09/Nanuk/blob/main/DEVELOPMENT_LOG.md) for dated checks and release preparation notes.

## License

[ISC](https://github.com/jaeseong09/Nanuk/blob/main/LICENSE) · Copyright (c) 2026 jaeseong09.
