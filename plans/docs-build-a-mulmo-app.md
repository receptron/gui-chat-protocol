# docs: README から Mulmo App の作り方へ辿れるようにする

Issue: #48

## 方針

- README の「Creating a Plugin」を「Build a Mulmo App」に置き換える
  1. 雛形: `npx create-mulmoclaude-plugin <name>`
  2. 雛形が出すのはファクトリ形（`definePlugin`）→ `spec/PLUGIN_RUNTIME.md`
  3. ホストで試す: MulmoTerminal（`mulmoterminal-plugin-create` スキル、または `npm pack` → `plugin add ./x.tgz --cwd <workspace>`）、MulmoClaude（`--dev-plugin`）
  4. `spec/CREATING_A_PLUGIN.md` の `{ plugin }` オブジェクト形は、自前のビルドに取り込むホスト向けで、MulmoClaude / MulmoTerminal は導入物から読まない、と書く
- Documentation Map に `spec/PLUGIN_RUNTIME.md` と `spec/AI_NATIVE_BUSINESS_APP_ARCHITECTURE.md` を足す
- `spec/CREATING_A_PLUGIN.md` の冒頭に、MulmoClaude / MulmoTerminal 向けならファクトリ形と雛形から、という一段落
- 呼び名は「`{ plugin }` オブジェクト形」「ファクトリ形」。新旧では呼ばない
- `spec/PLUGIN_RUNTIME.md` は、`CREATING_A_PLUGIN.md` を「実行時ローダーが受け付ける旧来の形」と紹介している2箇所だけ直す。ローダー（`@mulmoclaude/core` の `runtime-plugins/load.ts` の `resolveCarrier`）が受け付けるのはファクトリ形と、`TOOL_DEFINITION` + ハンドラの名前付き export だけで、`{ plugin }` の default export は読み飛ばされる
- コード・型は触らない

## 事実の出典

- 雛形: receptron/mulmoclaude `packages/create-mulmoclaude-plugin/README.md`（出力構成、`--dev-plugin`）
- MulmoTerminal: receptron/mulmoterminal `server/skills/mulmoterminal-plugin-create/SKILL.md`、Settings の「Make a plugin」ボタン（`InstalledPluginsSection.vue`）、`plugin add` の `.tgz` 対応（#3723）。いずれも 15.3.0 から
- 実行時ローダーの受け付ける形: receptron/mulmoclaude `packages/core/src/runtime-plugins/load.ts`
- 開発者向けガイド: https://www.mulmoterminal.com/guide/en/plugin-development.html
