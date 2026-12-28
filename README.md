# Virtual Container UI (VCUI)

<img width="550" height="290" alt="sample_gacha" src="https://github.com/user-attachments/assets/01ecee63-e75a-4d9e-b399-7c3878538313" />

Minecraft Bedrock Edition **1.26.70** の `VirtualContainer` と JSON UI を組み合わせ、**JSON UI を変更することなく Script API 側だけで自由配置 UI を構築できる**ライブラリ兼サンプルです。画面を閉じずにリアルタイムで表示を更新できます。

## 主な特徴

- **JSON UI の編集不要でスクリプトから UI を作成可能**：VCUI を導入しておけば、JSON UI を書き換えることなく Script API のコードだけで新しい画面を作成・更新可能
- **画面を閉じずにリアルタイム更新**：座標・サイズ・画像・テキスト・アイテムを動的に変更でき、アニメーションや進捗バーも表現可能
- **任意の座標・サイズでパーツを独立制御**：背景テクスチャ・アイテム（エンチャントや染色付き `ItemStack` 対応）・テキスト（左／中央／右揃え）・ホバーテキスト・クリック判定を自由に組み合わせ可能
- **プレイヤーインベントリ・素のスロットを併用可能**：アイテムの出し入れを伴う画面も作成可能
- **スマホ（タッチ）操作対応**：要素ごとに、タップ時にホバーテキスト（説明）の表示を優先するか、クリック処理をそのまま実行するかを選択可能

## 動作環境

- Minecraft Bedrock Edition `1.26.70`（ワールド設定で **ベータ API** を有効化）
- `@minecraft/server` `2.13.0-beta`
- `@minecraft/server-ui` `2.0.0`（サンプル `/vcui:spellbook` の入力フォーム連携のみで使用。コアライブラリ `src/VCUI/` 本体は `@minecraft/server` のみで動作）
- Node.js / npm
- TypeScript `^5.8.0`

## クイックスタート

VCUI は **このリポジトリをそのまま開発環境として使う方法** と、**自分の既存アドオンへ組み込む方法** の 2 通りで利用できます。

### 1. このリポジトリでサンプルを試す・UI を作成する方法

まずはサンプル UI を試したい場合や、このリポジトリをベースにそのまま自分の UI を開発したい場合は、以下の手順でビルドして Minecraft へ反映します。

```bash
npm install
npm run build:deploy
```

- `npm run build:deploy`：`src/**/*.ts` をコンパイルして `BP/scripts/` へ出力し、`BP/` と `RP/` を Minecraft Bedrock の開発用パックフォルダへコピーします（個別に実行したい場合は `npm run build` / `npm run deploy` も利用できます）。
- Windows 環境では `APPDATA`（未設定時はホームディレクトリ配下）から `com.mojang` フォルダを自動解決します。別の保存先へ配置する場合は環境変数 `MC_COM_MOJANG` を指定してください。

```powershell
# PowerShell の例
$env:MC_COM_MOJANG = "C:\path\to\com.mojang"
npm run build:deploy
```

デプロイ後、ワールド設定で **「ベータ API」を有効化** し、**Behavior Pack と Resource Pack の両方** を適用してワールドを開いてください。

### 2. 自分のアドオンに組み込む方法

すでに作成している自分のアドオンへ VCUI だけを導入したい場合は、以下のファイルをコピーします。

1. **Resource Pack**：`RP/ui/` 配下（`_ui_defs.json` / `virtual_container_screen.json` / `virtual_container_ui.json`）を自分の RP へコピーします（既存の `_ui_defs.json` がある場合は `"ui/virtual_container_ui.json"` を追記してください）。
2. **Behavior Pack**：`src/VCUI/`（または JS へトランスパイル済みの `BP/scripts/VCUI/`）を自分の BP へコピーし、`./VCUI/index` から `JucfContainer` を読み込んで使用します。

### 3. 最小コード例

導入後、スクリプト側から UI を作成してカスタムコマンドで開く最小例です。

```ts
import { CommandPermissionLevel, CustomCommandStatus, Player, system } from "@minecraft/server";
import { JucfContainer } from "./VCUI/index";

// ボタンを 1 つ配置したシンプルな UI を作成し、プレイヤーへ表示する関数
function openSimpleMenu(player: Player): void {
  const ui = new JucfContainer({ preset: "custom" });

  ui.setButton(0, {
    x: 176,
    y: 118,
    width: 112,
    height: 26,
    labelText: "§aクリック！",
    onClick: ({ player: p, ui: target }) => {
      p.sendMessage("§aボタンがクリックされました");
      target.close(p);
    },
  }).open(player);
}

// /vcui:hello コマンドを登録し、実行したプレイヤーへ上の UI を開く処理
system.beforeEvents.startup.subscribe((event) => {
  event.customCommandRegistry.registerCommand(
    {
      name: "vcui:hello",
      description: "シンプルなカスタム UI を開きます",
      permissionLevel: CommandPermissionLevel.Any,
    },
    (origin) => {
      const entity = origin.sourceEntity;
      if (!(entity instanceof Player)) {
        return { status: CustomCommandStatus.Failure };
      }

      system.run(() => {
        if (entity.isValid) {
          openSimpleMenu(entity);
        }
      });

      return { status: CustomCommandStatus.Success };
    },
  );
});
```

背景・枠色・サイズ切替やアニメーションを含む応用例は [src/demos/showcaseDemo.ts](src/demos/showcaseDemo.ts)（`/vcui:demo`）を参照してください。

## サンプルコマンド一覧

| コマンド | プリセット | 内容 |
| --- | --- | --- |
| `/vcui:demo [no ui]` | `custom` | 背景・枠色・サイズ切替・アニメーション・素のコンテナ比較（`no ui`）デモ |
| `/vcui:custom` | `custom` | 透明キャンバス（`465×262`）の描画デモ |
| `/vcui:map` | `map` | ワールドマップ（ピン選択・テレポート） |
| `/vcui:gem` | `gem` | 装備への宝石埋め込み（インベントリ・素のスロット併用） |
| `/vcui:gacha` | `gacha` | 色付きシュルカー演出付きの武器／素材ガチャ |
| `/vcui:spellbook` | `custom` | Ars Nouveau 風スペルブック（`ModalFormData` による検索・名前入力連携） |
| `/vcui:quest` | `custom` | RPG ギルド風クエストボード（進捗バー・討伐／納品イベント連動） |
| `/vcui:loading [seconds]` | `custom` | 村人とゾンビの追いかけアニメーション付きローディング画面 |
| `/vcui:skill [x] [y]` | `skill` | 2D パン＋ズーム対応スキルツリー風デモ |
| `/vcui:pan [x] [y]` | `pan` | 2D パン移動（`640×360`）の試作デモ |

## リファレンス・補足

- 各メソッドやオプションの詳細は [src/VCUI/jucfContainer.ts](src/VCUI/jucfContainer.ts) および [src/VCUI/layoutCodec.ts](src/VCUI/layoutCodec.ts) の JSDoc コメントを参照してください。
- 画面サイズ・描画順・タッチ操作・キャッシュ対策などの設計メモは [NOTES.md](NOTES.md) にまとめています。
