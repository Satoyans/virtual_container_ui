# Virtual Container UI (`virtual_container_ui`)

Minecraft Bedrock Edition **1.26.70+** の `VirtualContainer`（`@minecraft/server` `2.13.0-beta`）と JSON UI を組み合わせ、**画面を閉じずにリアルタイム更新できる自由配置 UI** を構築するためのサンプル兼ライブラリです。

## 主な特徴

- **任意座標・任意サイズの UI 配置**（`jucf2`: `465×262` 透明キャンバス、最大 54 スロット）
- **4 軸同時表示**：背景テクスチャ・アイテムアイコン（エンチャント光や装飾を保持）・テキスト・ホバー／クリック判定を独立制御
- **自前ウィンドウ＆プレイヤーインベントリ混在**：`showInventory: true` や素のアイテムスロット（`common.container_item`）と組み合わせて、装備・宝石ソケット・ショップ等の画面を構築可能
- **2D パン移動＆ズーム**（`pan` / `skill` プリセット）
- **スマホ（タッチ）操作対応**：`InputMode.Touch` を自動判定し、`touchSingleTap: true` を明示したボタンは 1 タップ即実行、ツールチップ確認が必要な要素は連続タップで実行
- **紙チラつき防止・ツールチップ残留回避**：座標移動／サイズ変更時の空きスロット退避と、モード切替時の直前 `itemId` 引き継ぎを内蔵

## 動作環境

- Minecraft Bedrock Edition `1.26.70` 以降
- `@minecraft/server` `2.13.0-beta`（ベータ API）
- Node.js / npm
- TypeScript `^5.8.0`

## セットアップ・ビルド・デプロイ

```bash
npm install
npm run build
npm run deploy
```

- `npm run build`：`src/**/*.ts` をコンパイルし、`BP/scripts/` へ出力します。
- `npm run deploy`：`BP/` と `RP/` を Minecraft Bedrock の開発用パックフォルダへコピーします。
  - Windows 環境では `APPDATA`（未設定時はホームディレクトリ配下）から `com.mojang` フォルダを自動解決します。
  - 別環境やカスタム保存先へ配置する場合は環境変数 `MC_COM_MOJANG` を指定してください。

```powershell
# PowerShell の例
$env:MC_COM_MOJANG = "C:\path\to\com.mojang"
npm run deploy
```

## サンプルコマンド・プリセット一覧

| コマンド | タイトル接頭辞 | 状態（JSON UI） | 内容 |
| --- | --- | --- | --- |
| `/vc:jucf2` | `vc_ui:jucf2` | 有効 | 透明キャンバス（`465×262`）の自前描画デモ（2 ウィンドウ・テーマ切替・閉じる） |
| `/vc:map` | `vc_ui:jucf2:map` | 有効 | ワールドマップ画像＋9 地点ピン＋詳細パネル＋現在地マーカー |
| `/vc:gem` | `vc_ui:jucf2:gem` | 有効 | 5 部位装備カルーセル＋上下左右 4 素スロットでの宝石埋め込み（DynamicProperty + Lore 保存） |
| `/vc:gacha` | `vc_ui:jucf2:gacha` | 有効 | 武器／素材ガチャ（色付きシュルカー演出・10 連順番配置・SSR 限定昇格・1.5 秒振動） |
| `/vc:skill [x] [y]` | `vc_ui:jucf:skill` | 有効 | 2D パン＋ズーム対応スキルツリー風デモ |
| `/vc:pan [x] [y]` | `vc_ui:jucf:pan` | 有効 | 2D パン移動（`640×360`）の試作デモ |
| `/vc:jucf [with_inv]` | `vc_ui:jucf` | 無効（`ignored: true`） | 旧標準プリセット（参考用コードのみ保持） |
| `/vc:open [size]` | `vc_ui:test` | バナーのみ無効（`ignored: true`） | 素の `VirtualContainer` 動作確認用 |

※ 無効化している `vc_ui_overlay`（デバッグバナー）および `vc_ui_jucf_root`（旧 `jucf`）は、[virtual_container_screen.json](RP/ui/virtual_container_screen.json) の `ignored: true` を外すことで再有効化できます。

## クイックスタート

`src/vc_ui/index.ts` から `JucfContainer` を読み込むだけでカスタム UI を作成できます（`ui.open(player)` 時にグローバルイベントが自動登録されます）。

> **重要（ESM パス表記）**: Bedrock Script API ではディレクトリ省略形 import（`"./vc_ui"`）が解決されないため、必ず **`"./vc_ui/index"`**（サブフォルダからは **`"../vc_ui/index"`**）まで指定してください。

```ts
import { Player } from "@minecraft/server";
import { JucfContainer } from "./vc_ui/index";

export function openSimpleMenu(player: Player): void {
  const ui = new JucfContainer({
    preset: "jucf2",
    // showInventory: true, // 下部にプレイヤーインベントリを表示したい場合に指定
  });

  // スロット番号が大きいほど前面に描画されます（背景 -> 装飾 -> 文字/ボタン/アイテム）
  ui.setBackground(0, {
    x: 80,
    y: 40,
    width: 305,
    height: 170,
    texturePath: "textures/ui/dialog_background_opaque",
  })
    .setLabel(1, {
      x: 96,
      y: 52,
      width: 273,
      height: 14,
      labelText: "§eサンプルメニュー",
    })
    .setButton(2, {
      x: 112,
      y: 86,
      width: 112,
      height: 24,
      labelText: "§aアクション",
      onClick: ({ player: p }) => {
        p.sendMessage("§aボタンがクリックされました");
      },
    })
    .setElement(3, {
      itemId: "minecraft:diamond",
      x: 248,
      y: 82,
      width: 32,
      height: 32,
      frameStyle: "gold",
      hoverText: "§bダイヤモンド",
      lore: ["§7クリックで詳細ログを出力"],
      onClick: ({ player: p }) => {
        p.sendMessage("§bダイヤモンドをクリックしました");
      },
    })
    .setButton(4, {
      x: 356,
      y: 48,
      width: 18,
      height: 18,
      labelText: "§c×",
      hoverText: "§c閉じる",
      onClick: ({ player: p, ui: target }) => {
        target.close(p);
      },
    })
    .open(player);
}
```

## 主要 API（`JucfContainer`）

| メソッド | 用途 |
| --- | --- |
| `setBackground(slot, options)` | クリック不可・ホバー無しの背景画像を配置 |
| `setLabel(slot, options)` | クリック不可のテキスト見出し／ラベルを配置 |
| `setButton(slot, options)` | クリック可能なボタンを配置（既定で `touchSingleTap: true`） |
| `setElement(slot, options)` | アイテム・背景・テキスト・枠を自由に組み合わせた要素を配置（`itemStack` クローン対応） |
| `setImageElement(slot, options)` | 任意テクスチャ画像を配置（ホバーやクリックも付与可能） |
| `setTextElement(slot, options)` | アイテム非表示のテキスト要素を配置 |
| `setHitboxElement(slot, options)` | 枠なし・透明なクリック領域を配置 |
| `updateElement(slot, patch)` | 要素を部分更新して再描画 |
| `moveElement(slot, x, y)` / `resizeElement(slot, w, h)` | 座標・サイズを変更（既定で空きスロット退避を行いツールチップ残留を回避） |
| `hideElement(slot)` / `hideRange(from, to)` | `"vh"` マーカーで要素を非表示化 |
| `fillUnusedSlots(upToSlot?)` | 未使用スロットを `"vh"` マーカーで埋める（素スロット混在時の Shift+クリック対策） |
| `setRawItem(slot, item)` / `getRawItem(slot)` | 素のアイテムスロットを直接読み書き |
| `open(player)` / `close(player?)` / `isOpen()` / `getViewers()` | 画面の開閉と閲覧状態取得 |

詳細な型定義・オプション説明は [src/vc_ui/jucfContainer.ts](src/vc_ui/jucfContainer.ts) および [src/vc_ui/layoutCodec.ts](src/vc_ui/layoutCodec.ts) の JSDoc コメントを参照してください。

## 設計メモ・運用上の注意点

- **座標系（`jucf2`）**：基準サイズは `465×262` です。スマートフォン画面で上下が見切れないようにする場合は **`y = 24..238`** の範囲に主要 UI を収めると安定します。
- **描画順（Z 順）**：スロット番号が大きいほど前面に描画されます。背景・枠は若いスロット番号、ボタン・アイテム・マーカーは大きいスロット番号へ配置してください。
- **タッチ操作（`InputMode.Touch`）**：`touchSingleTap: true` を明示した要素は 1 タップ目で即実行され、未指定の要素は 1 タップ目でホバー確認・連続タップで実行されます。
- **LAN マルチプレイ時の RP キャッシュ**：`RP/` 配下（JSON UI やテクスチャ）を変更した際は、`RP/manifest.json` と `BP/manifest.json`（RP 依存バージョン含む）の両方の `version` を上げてください。
- **欠けやすい文字**：Bedrock の日本語フォント環境によっては `■`・`✦`・`◆`・`★` などの記号が欠けて表示されない場合があるため、通常の日本語・英数字・基本記号の使用を推奨します。
- **カーソル層の `layer`**：`common.inventory_selected_icon_button` は既定の `layer: -10` のままにしておく必要があります（親パネル等で正の `layer` を上書きするとホバーやアイテム掴み操作を奪うため）。

## ディレクトリ構成

```text
.
├── BP/                         # Behavior Pack（manifest.json / コンパイル済み scripts/）
├── RP/                         # Resource Pack（manifest.json / ui/ / textures/vc_ui/）
├── scripts/
│   └── deploy.mjs              # 開発用パック配置スクリプト
├── src/
│   ├── main.ts                 # サンプルコマンド登録エントリ
│   ├── vc_ui/                  # コアライブラリ（公開利用時はここを参照）
│   │   ├── index.ts            # 集約エクスポート
│   │   ├── jucfContainer.ts    # JucfContainer クラス・イベント管理
│   │   └── layoutCodec.ts      # 63B ヘッダ v3 エンコーダ / デコーダ
│   └── demos/                  # 各種サンプル画面
│       ├── basicDemos.ts       # test / jucf / jucf2 / pan
│       ├── skillTreeDemo.ts    # skill
│       ├── mapDemo.ts          # map
│       ├── gemDemo.ts          # gem
│       └── gachaDemo.ts        # gacha
├── docs/                       # 設計・検証ログ（トピック別）
├── package.json
├── tsconfig.json
└── README.md
```
