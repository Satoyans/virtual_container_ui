/**
 * @file showcaseDemo.ts
 * @description
 * 背景・枠色・ブロック・サイズ切替、モード A/B トグル、毎 tick の移動／ゲージ伸縮、
 * および `noUI` 比較（素の `VirtualContainer` との違い確認）を備えた `/vcui:demo` 用ショーケースデモ。
 */
import { system, world } from "@minecraft/server";
import { JucfContainer } from "../VCUI/index";
/**
 * クイックスタートをベースにした機能紹介デモ画面（`/vcui:demo`）を開く。
 *
 * @param player 表示対象のプレイヤー。
 * @param noUI `true` の場合はタイトル先頭へ `§r` を付けて JSON UI 判定から外し、素のコンテナで比較表示する。
 */
export function openShowcaseDemo(player, noUI = false) {
    let moverIntervalId;
    const stopMover = () => {
        if (moverIntervalId !== undefined) {
            system.clearRun(moverIntervalId);
            moverIntervalId = undefined;
        }
    };
    const ui = new JucfContainer({
        preset: "custom",
        // showInventory: true, // 下部にプレイヤーインベントリを表示したい場合に指定
        onClose: () => {
            stopMover();
        },
    });
    // noUI 比較用
    if (noUI) {
        //@ts-expect-error テスト用途で readonly な container を差し替え
        ui.container = world.virtualContainerManager.create({
            size: ui.container.size,
            title: `§r${ui.container.title}`,
        });
    }
    const uiBackgrounds = [
        { label: "標準", texturePath: "textures/ui/dialog_background_opaque" },
        { label: "ダーク", texturePath: "textures/ui/cell_image_darkgrey" },
        { label: "黒曜石", texturePath: "textures/blocks/obsidian" },
        { label: "ブルー", texturePath: "textures/VCUI/l_bl" },
        { label: "透明", texturePath: "" },
    ];
    const diamondFrames = [
        { style: "gold", label: "gold" },
        { style: "green", label: "green" },
        { style: "default", label: "default" },
        { style: "dark_dim", label: "dark_dim" },
        { style: "none", label: "none" },
    ];
    const emeraldBgPresets = [
        { label: "エメラルドブロック", texturePath: "textures/blocks/emerald_block" },
        { label: "ダイヤブロック", texturePath: "textures/blocks/diamond_block" },
        { label: "金ブロック", texturePath: "textures/blocks/gold_block" },
        { label: "レッドストーンブロック", texturePath: "textures/blocks/redstone_block" },
        { label: "ラピスブロック", texturePath: "textures/blocks/lapis_block" },
        { label: "黒曜石", texturePath: "textures/blocks/obsidian" },
    ];
    const goldSizes = [
        { width: 32, height: 32, label: "32x32" },
        { width: 48, height: 48, label: "48x48" },
        { width: 48, height: 32, label: "48x32" },
        { width: 24, height: 32, label: "24x32" },
    ];
    let uiBgIndex = 0;
    let diamondFrameIndex = 0;
    let emeraldBgIndex = 0;
    let goldSizeIndex = 0;
    let isLeft = true;
    const renderToggle = () => {
        ui.setElement(7, {
            itemId: isLeft ? "minecraft:ender_eye" : "minecraft:ender_pearl",
            x: 56,
            y: 132,
            width: 28,
            height: 28,
            frameStyle: isLeft ? "green" : "dark_dim",
            touchSingleTap: true,
            hoverText: isLeft ? "§aモードA（選択中）" : "§7モードA",
            lore: ["§7クリックでモードAを選択"],
            onClick: ({ player: p }) => {
                if (!isLeft) {
                    isLeft = true;
                    renderToggle();
                }
            },
        })
            .setElement(8, {
            itemId: !isLeft ? "minecraft:ender_eye" : "minecraft:ender_pearl",
            x: 92,
            y: 132,
            width: 28,
            height: 28,
            frameStyle: !isLeft ? "green" : "dark_dim",
            touchSingleTap: true,
            hoverText: !isLeft ? "§aモードB（選択中）" : "§7モードB",
            lore: ["§7クリックでモードBを選択"],
            onClick: ({ player: p }) => {
                if (isLeft) {
                    isLeft = false;
                    renderToggle();
                }
            },
        })
            .setTextElement(9, {
            x: 132,
            y: 135,
            width: 276,
            height: 22,
            frameStyle: "dark_dim",
            hideFrame: false,
            disableClick: true,
            hideHover: true,
            labelText: isLeft ? "§a選択中: モードA" : "§d選択中: モードB",
        });
    };
    const moverMinX = 58;
    const moverMaxX = 386;
    const moverY1 = 175;
    const moverY2 = 200;
    const moverStep = 2;
    let moverX = moverMinX;
    // スロット番号が大きいほど前面に描画されます（背景 -> 装飾 -> 文字/ボタン/アイテム）
    ui.setBackground(0, {
        x: 42,
        y: 26,
        width: 380,
        height: 208,
        texturePath: uiBackgrounds[0].texturePath,
    })
        .setLabel(1, {
        x: 56,
        y: 38,
        width: 220,
        height: 14,
        labelText: "§e§lDEMO UI",
    })
        .setButton(2, {
        x: 56,
        y: 74,
        width: 100,
        height: 26,
        labelText: "§aクリック！",
        hoverText: "§aクリックで閉じる",
        onClick: ({ player: p, ui: target }) => {
            p.sendMessage("§aクリックされました");
            target.close(p);
        },
    })
        .setElement(3, {
        itemId: "minecraft:diamond",
        x: 174,
        y: 70,
        width: 32,
        height: 32,
        frameStyle: diamondFrames[0].style,
        hoverText: "§b枠色切替",
        lore: ["§7クリックで枠の色を切替", `§7現在: ${diamondFrames[0].label}`],
        onClick: ({ player: p, ui: target }) => {
            diamondFrameIndex = (diamondFrameIndex + 1) % diamondFrames.length;
            const next = diamondFrames[diamondFrameIndex];
            target.updateElement(3, {
                frameStyle: next.style,
                hideFrame: next.style === "none",
                lore: ["§7クリックで枠の色を切替", `§7現在: ${next.label}`],
            });
        },
    })
        .setButton(4, {
        x: 396,
        y: 35,
        width: 18,
        height: 18,
        labelText: "§c×",
        hoverText: "§c閉じる",
        onClick: ({ player: p, ui: target }) => {
            target.close(p);
        },
    })
        .setElement(5, {
        itemId: "minecraft:emerald",
        x: 224,
        y: 70,
        width: 32,
        height: 32,
        showItem: true,
        texturePath: emeraldBgPresets[0].texturePath,
        frameStyle: "none",
        hideFrame: true,
        hoverText: "§a背景ブロック切替",
        lore: ["§7クリックで背景テクスチャを切替", `§7現在: ${emeraldBgPresets[0].label}`],
        onClick: ({ player: p, ui: target }) => {
            emeraldBgIndex = (emeraldBgIndex + 1) % emeraldBgPresets.length;
            const next = emeraldBgPresets[emeraldBgIndex];
            target.updateElement(5, {
                texturePath: next.texturePath,
                lore: ["§7クリックで背景テクスチャを切替", `§7現在: ${next.label}`],
            });
        },
    })
        .setElement(6, {
        itemId: "minecraft:gold_ingot",
        x: 278,
        y: 66,
        width: goldSizes[0].width,
        height: goldSizes[0].height,
        hoverText: "§6サイズ切替",
        lore: ["§7クリックでサイズを切替", `§7現在: ${goldSizes[0].label}`],
        onClick: ({ player: p, ui: target }) => {
            goldSizeIndex = (goldSizeIndex + 1) % goldSizes.length;
            const next = goldSizes[goldSizeIndex];
            target.updateElement(6, {
                lore: ["§7クリックでサイズを切替", `§7現在: ${next.label}`],
            });
            target.resizeElement(6, next.width, next.height);
        },
    })
        .setButton(10, {
        x: 280,
        y: 34,
        width: 110,
        height: 20,
        labelText: `§b背景: ${uiBackgrounds[0].label}`,
        hoverText: "§bUI背景を切替",
        onClick: ({ player: p, ui: target }) => {
            uiBgIndex = (uiBgIndex + 1) % uiBackgrounds.length;
            const nextBg = uiBackgrounds[uiBgIndex];
            target.updateElement(0, {
                texturePath: nextBg.texturePath,
            });
            target.updateElement(10, {
                labelText: `§b背景: ${nextBg.label}`,
            });
        },
    })
        .setBackground(11, {
        x: moverMinX - 2,
        y: moverY1 - 2,
        width: 352,
        height: 24,
        texturePath: "textures/ui/cell_image_darkgrey",
    })
        .setElement(12, {
        itemId: "minecraft:nether_star",
        x: moverX,
        y: moverY1,
        width: 20,
        height: 20,
        frameStyle: "none",
        hideFrame: true,
        disableClick: true,
        hideHover: true,
    })
        .setBackground(13, {
        x: moverMinX - 2,
        y: moverY2 - 2,
        width: 352,
        height: 24,
        texturePath: "textures/ui/cell_image_darkgrey",
    })
        .setBackground(14, {
        x: moverMinX,
        y: moverY2,
        width: moverX - moverMinX + 10,
        height: 20,
        frameStyle: "none",
        texturePath: "textures/blocks/concrete_lime",
        hideFrame: true,
    });
    renderToggle();
    ui.open(player);
    moverIntervalId = system.runInterval(() => {
        if (!player.isValid || !ui.isOpen()) {
            stopMover();
            return;
        }
        if (moverX >= moverMaxX) {
            moverX = moverMinX;
        }
        else {
            moverX = Math.min(moverMaxX, moverX + moverStep);
        }
        ui.moveElement(12, moverX, moverY1, false);
        ui.resizeElement(14, moverX - moverMinX + 10, 20, false);
    });
}
