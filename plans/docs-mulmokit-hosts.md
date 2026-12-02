# docs: README に MulmoKit / Mulmo App とホストの説明を書く

Issue: #45

## 方針

- README の「Compatible Applications」を「MulmoKit, Mulmo Apps and hosts」に置き換える
  - 用語の表（MulmoKit / Mulmo App / ホスト）と、gui-chat-protocol がその中で規格に当たること
  - コード上は今も plugin と呼んでいること（型名・パッケージ名は変えない）
  - ホスト: MulmoClaude、MulmoTerminal（両者は導入記録 `plugins/plugins.json` を共有）
  - MulmoChat は研究用の試作として残す
  - 「Building Your Own Application」はそのまま残す（自前ホストの作り方）
- 冒頭の説明文に一文だけ足し、上の節へ案内する
- `spec/` は触らない

## 事実の出典

- MulmoClaude: receptron/mulmoclaude の README とリポジトリ説明
- MulmoTerminal: receptron/mulmoterminal の README（`plugin add`、共有の導入記録、同梱の Mulmo App 一覧）と npm の説明
