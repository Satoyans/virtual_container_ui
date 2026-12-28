/**
 * @file main.ts
 * @description
 * サンプルアドオンのエントリポイント。
 * カスタムコマンド（`/vcui:open`, `/vcui:custom`, `/vcui:map`, `/vcui:gem`, `/vcui:gacha`, `/vcui:demo`, `/vcui:spellbook`, `/vcui:quest`, `/vcui:loading`）
 * およびテスト用イベント（コンパス使用・`VCUI:test` ログ出力）を登録する。
 */
import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player, system, world } from "@minecraft/server";
import { registerJucfContainerEvents } from "./VCUI/index";
import { DEFAULT_CONTAINER_SIZE, VC_TITLE_PREFIX, clampContainerSize, openCustomDemo, openSampleVirtualContainer } from "./demos/basicDemos";
import { openMapDemo } from "./demos/mapDemo";
import { openGemDemo } from "./demos/gemDemo";
import { openGachaDemo } from "./demos/gachaDemo";
import { openShowcaseDemo } from "./demos/showcaseDemo";
import { openSpellbookDemo } from "./demos/spellbookDemo";
import { openQuestBoardDemo, registerQuestBoardEvents } from "./demos/questBoardDemo";
import { openLoadingDemo } from "./demos/loadingDemo";
registerJucfContainerEvents();
registerQuestBoardEvents();
system.beforeEvents.startup.subscribe((event) => {
    event.customCommandRegistry.registerCommand({
        name: "vcui:open",
        description: "バーチャルコンテナのテスト画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "size",
                type: CustomCommandParamType.Integer,
            },
        ],
    }, (origin, rawSize) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const size = typeof rawSize === "number" ? clampContainerSize(rawSize) : DEFAULT_CONTAINER_SIZE;
        system.run(() => {
            if (entity.isValid) {
                openSampleVirtualContainer(entity, size);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `VirtualContainer (${size}) を開きます。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:custom",
        description: "透明キャンバスのカスタム UI デモを開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
    }, (origin) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openCustomDemo(entity);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "カスタム UI デモを開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:map",
        description: "ワールドマップのデモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
    }, (origin) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openMapDemo(entity);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "ワールドマップのデモ画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:gem",
        description: "装備への宝石埋め込みデモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
    }, (origin) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openGemDemo(entity);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "宝石埋め込みデモ画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:gacha",
        description: "色付きシュルカー演出付きのガチャデモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
    }, (origin) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openGachaDemo(entity);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "ガチャデモ画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:demo",
        description: "機能紹介デモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "no ui",
                type: CustomCommandParamType.Boolean,
            },
        ],
    }, (origin, noUI) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openShowcaseDemo(entity, noUI === true);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "デモ画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:spellbook",
        description: "Ars Nouveau 風のスペルブック UI を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
    }, (origin) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openSpellbookDemo(entity);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "スペルブック UI を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:quest",
        description: "RPG ギルド風のクエストボード UI を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
    }, (origin) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openQuestBoardDemo(entity);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "クエストボードを開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vcui:loading",
        description: "村人とゾンビのローディング画面を表示します",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "seconds",
                type: CustomCommandParamType.Integer,
            },
        ],
    }, (origin, seconds) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        system.run(() => {
            if (entity.isValid) {
                openLoadingDemo(entity, seconds);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: typeof seconds === "number" && seconds > 0
                ? `ローディング画面を開きます（${seconds} 秒後に自動終了）。`
                : "ローディング画面を開きます。",
        };
    });
});
world.afterEvents.itemUse.subscribe((event) => {
    if (event.itemStack.typeId !== "minecraft:compass") {
        return;
    }
    openSampleVirtualContainer(event.source, DEFAULT_CONTAINER_SIZE);
});
world.afterEvents.virtualContainerItemChange.subscribe((event) => {
    if (event.container.title !== `${VC_TITLE_PREFIX}test`) {
        return;
    }
    const beforeId = event.beforeItemStack?.typeId ?? "empty";
    const afterId = event.itemStack?.typeId ?? "empty";
    const message = `[VCUI] slot ${event.slot}: ${beforeId} -> ${afterId}`;
    console.warn(message);
    if (event.player.isValid) {
        event.player.sendMessage(`§a${message}`);
    }
});
world.afterEvents.virtualContainerClose.subscribe((event) => {
    if (event.container.title !== `${VC_TITLE_PREFIX}test`) {
        return;
    }
    const filledCount = event.items.filter((item) => item !== undefined).length;
    const message = `[VCUI] closed (${event.reason}) / items: ${filledCount}/${event.items.length}`;
    console.warn(message);
    if (event.player.isValid) {
        event.player.sendMessage(`§7${message}`);
    }
});
