/**
 * @file main.ts
 * @description
 * サンプルアドオンのエントリポイント。
 * カスタムコマンド（`/vc:open`, `/vc:jucf`, `/vc:pan`, `/vc:skill`, `/vc:custom`, `/vc:map`, `/vc:gem`, `/vc:gacha`, `/vc:demo`）
 * およびテスト用イベント（コンパス使用・`vc_ui:test` ログ出力）を登録する。
 */
import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player, system, world } from "@minecraft/server";
import { registerJucfContainerEvents } from "./vc_ui/index";
import { DEFAULT_CONTAINER_SIZE, VC_TITLE_PREFIX, clampContainerSize, openCustomDemo, openJucfDemo, openJucfPanDemo, openSampleVirtualContainer } from "./demos/basicDemos";
import { openSkillTreeDemo } from "./demos/skillTreeDemo";
import { openMapDemo } from "./demos/mapDemo";
import { openGemDemo } from "./demos/gemDemo";
import { openGachaDemo } from "./demos/gachaDemo";
import { openShowcaseDemo } from "./demos/showcaseDemo";
registerJucfContainerEvents();
system.beforeEvents.startup.subscribe((event) => {
    event.customCommandRegistry.registerCommand({
        name: "vc:open",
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
        name: "vc:jucf",
        description: "アイテム名座標指定（旧 vc_ui:legacy）のデモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "with_inv",
                type: CustomCommandParamType.Boolean,
            },
        ],
    }, (origin, withInv) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const showInventory = withInv === true;
        system.run(() => {
            if (entity.isValid) {
                openJucfDemo(entity, showInventory);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:legacy${showInventory ? ":inv" : ""} デモ画面を開きます。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:pan",
        description: "2D パン移動（vc_ui:custom:pan）のデモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "x",
                type: CustomCommandParamType.Integer,
            },
            {
                name: "y",
                type: CustomCommandParamType.Integer,
            },
        ],
    }, (origin, rawX, rawY) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const hasCoords = typeof rawX === "number" || typeof rawY === "number";
        const panOrigin = hasCoords ? { x: rawX ?? 0, y: rawY ?? 0 } : "center";
        const label = hasCoords ? `(${rawX ?? 0}, ${rawY ?? 0})` : "center";
        system.run(() => {
            if (entity.isValid) {
                openJucfPanDemo(entity, panOrigin);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:custom:pan デモ画面を開きます（開始位置: ${label}）。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:skill",
        description: "スキルツリー風プリセット（vc_ui:custom:skill）を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "x",
                type: CustomCommandParamType.Integer,
            },
            {
                name: "y",
                type: CustomCommandParamType.Integer,
            },
        ],
    }, (origin, rawX, rawY) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const hasCoords = typeof rawX === "number" || typeof rawY === "number";
        const panOrigin = hasCoords ? { x: rawX ?? 0, y: rawY ?? 0 } : "center";
        const label = hasCoords ? `(${rawX ?? 0}, ${rawY ?? 0})` : "center";
        system.run(() => {
            if (entity.isValid) {
                openSkillTreeDemo(entity, panOrigin);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:custom:skill 画面を開きます（開始位置: ${label}）。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:custom",
        description: "自前描画の透明キャンバス UI（vc_ui:custom / 465x262）を開きます",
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
            message: "vc_ui:custom 画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:map",
        description: "マッププリセット（vc_ui:custom:map）を開きます",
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
            message: "vc_ui:custom:map 画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:gem",
        description: "装備への宝石埋め込み UI（vc_ui:custom:gem）を開きます",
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
            message: "vc_ui:custom:gem 画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:gacha",
        description: "色付きシュルカー演出付きガチャ UI（vc_ui:custom:gacha）を開きます",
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
            message: "vc_ui:custom:gacha 画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:demo",
        description: "README.md のデモを開きます。",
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
            message: "vc:demoを送信しました。",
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
    const message = `[vc_ui] slot ${event.slot}: ${beforeId} -> ${afterId}`;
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
    const message = `[vc_ui] closed (${event.reason}) / items: ${filledCount}/${event.items.length}`;
    console.warn(message);
    if (event.player.isValid) {
        event.player.sendMessage(`§7${message}`);
    }
});
