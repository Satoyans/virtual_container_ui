import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, ItemStack, Player, VirtualContainerOpenError, system, world, } from "@minecraft/server";
import { JucfContainer, registerJucfContainerEvents } from "./vc_ui/jucfContainer";
import { openSkillTreeDemo } from "./vc_ui/skillTreeDemo";
import { openMapDemo } from "./vc_ui/mapDemo";
import { openGemDemo } from "./vc_ui/gemDemo";
import { openGachaDemo } from "./vc_ui/gachaDemo";
const VC_TITLE_PREFIX = "vc_ui:";
const DEFAULT_CONTAINER_SIZE = 27;
const MIN_CONTAINER_SIZE = 1;
const MAX_CONTAINER_SIZE = 54;
registerJucfContainerEvents();
function clampContainerSize(value) {
    const truncated = Math.trunc(value);
    if (Number.isNaN(truncated)) {
        return DEFAULT_CONTAINER_SIZE;
    }
    return Math.max(MIN_CONTAINER_SIZE, Math.min(MAX_CONTAINER_SIZE, truncated));
}
function createSampleItem(typeId, nameTag, lore) {
    const item = new ItemStack(typeId, 1);
    item.nameTag = nameTag;
    item.setLore(lore);
    return item;
}
function openSampleVirtualContainer(player, requestedSize = DEFAULT_CONTAINER_SIZE) {
    const size = clampContainerSize(requestedSize);
    const title = `${VC_TITLE_PREFIX}test`;
    const container = world.virtualContainerManager.create({
        size,
        title,
    });
    if (size > 0) {
        container.setItem(0, createSampleItem("minecraft:diamond", "§bサンプルアイテム", ["§7スロット 0 のテスト項目"]));
    }
    if (size > 4) {
        container.setItem(4, createSampleItem("minecraft:emerald", "§aイベント確認用", [
            "§7移動するとチャットにログが出ます",
        ]));
    }
    if (size > 13) {
        container.setItem(13, createSampleItem("minecraft:nether_star", "§e中央スロット", [
            "§7VirtualContainer 26.70 テスト",
        ]));
    }
    try {
        container.open(player);
    }
    catch (error) {
        const reason = error instanceof VirtualContainerOpenError
            ? error.reason
            : error instanceof Error
                ? error.message
                : String(error);
        console.warn(`[vc_ui] VirtualContainer の表示に失敗しました: ${reason}`);
        if (player.isValid) {
            player.sendMessage(`§c[vc_ui] コンテナを開けませんでした: ${reason}`);
        }
    }
}
function openJucfDemo(player, showInventory = false) {
    const ui = new JucfContainer({
        size: 54,
        showInventory,
        zoom: true,
    });
    const starPositions = [
        { x: 156, y: 54, label: "中央" },
        { x: 124, y: 38, label: "左上寄り" },
        { x: 192, y: 38, label: "右上寄り" },
        { x: 156, y: 78, label: "下中央" },
    ];
    const bgPresets = [
        { label: "ダイヤブロック", texturePath: "textures/blocks/diamond_block", frameStyle: "none" },
        { label: "金ブロック", texturePath: "textures/blocks/gold_block", frameStyle: "none" },
        { label: "エメラルドブロック", texturePath: "textures/blocks/emerald_block", frameStyle: "none" },
        { label: "レッドストーンブロック", texturePath: "textures/blocks/redstone_block", frameStyle: "none" },
        { label: "標準枠", texturePath: "textures/ui/cell_image", frameStyle: "default" },
        { label: "背景なし", texturePath: "", frameStyle: "none" },
    ];
    const frameStyles = [
        "default",
        "gold",
        "green",
        "dark_dim",
        "none",
    ];
    const sizePresets = [
        { width: 36, height: 36, label: "36x36" },
        { width: 18, height: 18, label: "18x18" },
        { width: 48, height: 24, label: "48x24" },
    ];
    const stackAmounts = [1, 16, 32, 64];
    const itemVariants = [
        { itemId: "minecraft:iron_sword", label: "鉄の剣" },
        { itemId: "minecraft:diamond", label: "ダイヤモンド" },
        { itemId: "minecraft:enchanted_golden_apple", label: "エンチャントされた金のリンゴ" },
        { itemId: "minecraft:netherite_ingot", label: "ネザライトインゴット" },
    ];
    let noHoverBtnCount = 0;
    let bgIndex = 0;
    let frameIndex = 0;
    let dynamicVisible = false;
    let starStep = 0;
    let sizeIndex = 0;
    let stackIndex = 0;
    let itemIndex = 0;
    let slot16HiddenAbove = false;
    // --- 上段 (y=8..26): テキスト・ボタン・ホバー・クリック制御 ---
    ui.setTextElement(0, {
        x: 8,
        y: 8,
        width: 96,
        height: 18,
        hideFrame: false,
        hideHover: true,
        disableClick: false,
        labelText: "§eホバー無ボタン(0)",
        onClick: ({ player: p, ui: target }) => {
            noHoverBtnCount += 1;
            target.updateElement(0, { labelText: `§eホバー無ボタン(${noHoverBtnCount})` });
            p.sendMessage(`§e[jucf] ホバーなしボタンをクリック (${noHoverBtnCount})`);
        },
    });
    ui.setTextElement(1, {
        x: 110,
        y: 10,
        width: 98,
        height: 14,
        hideFrame: true,
        hideHover: true,
        disableClick: true,
        labelText: "§7ホバー無テキスト",
    });
    ui.setTextElement(2, {
        x: 214,
        y: 8,
        width: 96,
        height: 18,
        hideFrame: false,
        frameStyle: "green",
        disableClick: true,
        hideHover: false,
        labelText: "§aホバーのみ表示",
        hoverText: "§b別タイトルのホバー",
        lore: ["§7クリック無効 / ホバー有効", "§7ラベルと別内容を表示"],
    });
    // --- 左列 (x=8..110, y=34..146): テクスチャ・合成・枠スタイル・動的出現 ---
    ui.setImageElement(3, {
        x: 8,
        y: 34,
        width: 32,
        height: 32,
        texturePath: "textures/blocks/diamond_block",
        hideHover: false,
        hoverText: "§bダイヤブロック画像",
        lore: ["§7要素サイズ(32x32)で描画"],
    });
    ui.setElement(4, {
        itemId: "minecraft:diamond_sword",
        x: 48,
        y: 34,
        width: 32,
        height: 32,
        showItem: true,
        texturePath: bgPresets[0].texturePath,
        frameStyle: bgPresets[0].frameStyle,
        hoverText: "§b背景テクスチャ切替",
        lore: [`§7現在: ${bgPresets[0].label}`],
        onClick: ({ player: p, ui: target }) => {
            bgIndex = (bgIndex + 1) % bgPresets.length;
            const next = bgPresets[bgIndex];
            target.updateElement(4, {
                texturePath: next.texturePath,
                frameStyle: next.frameStyle,
                hideFrame: next.frameStyle === "none",
                lore: [`§7現在: ${next.label}`],
            });
            p.sendMessage(`§b[jucf] 背景テクスチャ切替: ${next.label}`);
        },
    });
    ui.setElement(5, {
        itemId: "minecraft:book",
        x: 8,
        y: 74,
        width: 102,
        height: 22,
        showItem: true,
        texturePath: "textures/blocks/lapis_block",
        frameStyle: "gold",
        hideHover: false,
        labelText: "§f背景+金枠+文字",
        hoverText: "§64軸同時テスト",
        lore: ["§7ラピス背景・本・金枠・文字を同時描画"],
        onClick: ({ player: p }) => {
            p.sendMessage("§6[jucf] 4軸同時デモ (Slot 5) をクリック");
        },
    });
    ui.setElement(6, {
        itemId: "minecraft:amethyst_shard",
        x: 8,
        y: 102,
        width: 102,
        height: 20,
        showItem: true,
        frameStyle: frameStyles[0],
        labelText: `§f枠: ${frameStyles[0]}`,
        hoverText: "§d枠スタイル切替",
        lore: ["§7default / gold / green / dark_dim / none"],
        onClick: ({ player: p, ui: target }) => {
            frameIndex = (frameIndex + 1) % frameStyles.length;
            const nextStyle = frameStyles[frameIndex];
            target.updateElement(6, {
                frameStyle: nextStyle,
                hideFrame: nextStyle === "none",
                labelText: `§f枠: ${nextStyle}`,
            });
            p.sendMessage(`§d[jucf] 枠スタイル切替: ${nextStyle}`);
        },
    });
    ui.setTextElement(7, {
        x: 8,
        y: 128,
        width: 102,
        height: 18,
        hideFrame: false,
        hideHover: true,
        labelText: "§d出現/消去テスト",
        onClick: ({ player: p, ui: target }) => {
            dynamicVisible = !dynamicVisible;
            if (dynamicVisible) {
                target.setElement(14, {
                    itemId: "minecraft:totem_of_undying",
                    x: 176,
                    y: 130,
                    width: 18,
                    height: 18,
                    frameStyle: "gold",
                    hoverText: "§6動的生成スロット",
                    lore: ["§7Slot 7 のボタンで出現/消去"],
                    onClick: ({ player: cp }) => {
                        cp.sendMessage("§6[jucf] 動的生成スロット (Slot 14) をクリック");
                    },
                });
                p.sendMessage("§d[jucf] 動的スロット (Slot 14) を表示しました");
            }
            else {
                target.hideElement(14);
                p.sendMessage("§7[jucf] 動的スロット (Slot 14) を非表示にしました");
            }
        },
    });
    // --- 中央 (x=120..218, y=38..148): 移動・サイズ変更・スタック数・アイテム種別 ---
    ui.setElement(8, {
        itemId: "minecraft:nether_star",
        x: starPositions[0].x,
        y: starPositions[0].y,
        width: 18,
        height: 18,
        hoverText: "§eクリックで移動",
        lore: ["§7空きスロット退避でツールチップ残留を回避"],
        onClick: ({ player: p, ui: target }) => {
            starStep = (starStep + 1) % starPositions.length;
            const next = starPositions[starStep];
            target.moveElement(8, next.x, next.y);
            p.sendMessage(`§e[jucf] 移動: ${next.label} (${next.x}, ${next.y})`);
        },
    });
    ui.setElement(9, {
        itemId: "minecraft:gold_ingot",
        x: 120,
        y: 102,
        width: sizePresets[0].width,
        height: sizePresets[0].height,
        hoverText: "§6クリックでサイズ切替",
        lore: ["§736x36 / 18x18 / 48x24 を切替"],
        onClick: ({ player: p, ui: target }) => {
            sizeIndex = (sizeIndex + 1) % sizePresets.length;
            const next = sizePresets[sizeIndex];
            target.resizeElement(9, next.width, next.height);
            p.sendMessage(`§6[jucf] サイズ変更: ${next.label}`);
        },
    });
    ui.setElement(10, {
        itemId: "minecraft:ender_pearl",
        x: 176,
        y: 104,
        width: 18,
        height: 18,
        amount: stackAmounts[0],
        hoverText: `§3個数切替 (${stackAmounts[0]})`,
        lore: ["§7クリックで個数(1/16/32/64)を切替"],
        onClick: ({ player: p, ui: target }) => {
            stackIndex = (stackIndex + 1) % stackAmounts.length;
            const nextAmount = stackAmounts[stackIndex];
            target.updateElement(10, {
                amount: nextAmount,
                hoverText: `§3個数切替 (${nextAmount})`,
            });
            p.sendMessage(`§3[jucf] スタック数変更: ${nextAmount}`);
        },
    });
    ui.setElement(11, {
        itemId: itemVariants[0].itemId,
        x: 200,
        y: 104,
        width: 18,
        height: 18,
        hoverText: "§fアイテム種別切替",
        lore: ["§7クリックでレアリティ別のアイテムを切替", `§7現在: ${itemVariants[0].label}`],
        onClick: ({ player: p, ui: target }) => {
            itemIndex = (itemIndex + 1) % itemVariants.length;
            const next = itemVariants[itemIndex];
            target.updateElement(11, {
                itemId: next.itemId,
                lore: ["§7クリックでレアリティ別のアイテムを切替", `§7現在: ${next.label}`],
            });
            p.sendMessage(`§f[jucf] アイテム種別切替: ${next.label}`);
        },
    });
    // --- 右列 (x=228..310, y=34..148): 透明ヒットボックス・画面外クリップ・ズーム固定・54マス確認 ---
    ui.setTextElement(12, {
        x: 228,
        y: 34,
        width: 82,
        height: 12,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: "§8透明クリック枠",
    });
    ui.setHitboxElement(13, {
        x: 236,
        y: 48,
        width: 68,
        height: 32,
        onClick: ({ player: p, ui: target }) => {
            noHoverBtnCount += 1;
            target.updateElement(0, { labelText: `§eホバー無ボタン(${noHoverBtnCount})` });
            p.sendMessage("§d[jucf] 透明クリック領域 (236, 48, 68x32) をクリック");
        },
    });
    ui.setTextElement(15, {
        x: 228,
        y: 88,
        width: 82,
        height: 18,
        hideFrame: false,
        hideHover: false,
        labelText: "§dSlot16画面外",
        hoverText: "§dビューポート外テスト",
        lore: ["§7右下のダイヤを y=130 ⇔ y=-40 で移動"],
        onClick: ({ player: p, ui: target }) => {
            slot16HiddenAbove = !slot16HiddenAbove;
            const nextY = slot16HiddenAbove ? -40 : 130;
            target.moveElement(16, 232, nextY);
            target.updateElement(15, {
                labelText: slot16HiddenAbove ? "§aSlot16戻す" : "§dSlot16画面外",
            });
            p.sendMessage(slot16HiddenAbove
                ? "§d[jucf] Slot 16 をビューポート外 (y=-40) に移動しました"
                : "§a[jucf] Slot 16 を表示域 (y=130) に戻しました");
        },
    });
    ui.setElement(16, {
        itemId: "minecraft:diamond",
        x: 232,
        y: 130,
        width: 18,
        height: 18,
        name: "ダイヤモンド",
        onClick: ({ player: p }) => {
            p.sendMessage("§b[jucf] Slot 16 (ダイヤモンド) をクリック");
        },
    });
    ui.setElement(17, {
        itemId: "minecraft:compass",
        x: 258,
        y: 130,
        width: 18,
        height: 18,
        fixed: true,
        frameStyle: "green",
        hoverText: "§aズーム固定 (fixed)",
        lore: ["§7+/-で拡大縮小しても位置・サイズ固定"],
        onClick: ({ player: p }) => {
            p.sendMessage("§a[jucf] ズーム固定アイテム (Slot 17) をクリック");
        },
    });
    ui.setElement(50, {
        itemId: "minecraft:netherite_ingot",
        x: 284,
        y: 130,
        width: 18,
        height: 18,
        frameStyle: "gold",
        name: "ネザライトインゴット",
        lore: ["§7Slot 50 (54マス対応確認)"],
        onClick: ({ player: p }) => {
            p.sendMessage("§6[jucf] Slot 50 (ネザライト) をクリック");
        },
    });
    ui.open(player);
}
function openJucf2Demo(player) {
    const ui = new JucfContainer({
        size: 54,
        preset: "jucf2",
    });
    const themes = [
        {
            label: "バニラ風",
            texturePath: "textures/ui/dialog_background_opaque",
            frameStyle: "none",
            headerTex: "textures/ui/cell_image_darkgrey",
        },
        {
            label: "ダーク",
            texturePath: "textures/ui/cell_image_darkgrey",
            frameStyle: "none",
            headerTex: "textures/ui/Black",
        },
        {
            label: "黒曜石",
            texturePath: "textures/blocks/obsidian",
            frameStyle: "none",
            headerTex: "textures/ui/cell_image_darkgrey",
        },
        {
            label: "ブルー",
            texturePath: "textures/vc_ui/l_bl",
            frameStyle: "none",
            headerTex: "textures/ui/cell_image_darkgrey",
        },
        {
            label: "枠なし透明",
            texturePath: "",
            frameStyle: "none",
            headerTex: "",
        },
    ];
    const bgPresets = [
        { label: "ダイヤブロック", texturePath: "textures/blocks/diamond_block", frameStyle: "none" },
        { label: "金ブロック", texturePath: "textures/blocks/gold_block", frameStyle: "none" },
        { label: "エメラルドブロック", texturePath: "textures/blocks/emerald_block", frameStyle: "none" },
        { label: "レッドストーンブロック", texturePath: "textures/blocks/redstone_block", frameStyle: "none" },
        { label: "標準枠", texturePath: "textures/ui/cell_image", frameStyle: "default" },
        { label: "背景なし", texturePath: "", frameStyle: "none" },
    ];
    const starPositions = [
        { x: 148, y: 92, label: "中央" },
        { x: 96, y: 86, label: "左上" },
        { x: 232, y: 86, label: "右上" },
        { x: 232, y: 140, label: "右下" },
    ];
    const sizePresets = [
        { width: 36, height: 36, label: "36x36" },
        { width: 18, height: 18, label: "18x18" },
        { width: 54, height: 24, label: "54x24" },
    ];
    let themeIndex = 0;
    let sideVisible = true;
    let bgIndex = 0;
    let starStep = 0;
    let sizeIndex = 0;
    let actionCount = 0;
    const renderSidePanel = () => {
        const theme = themes[themeIndex];
        ui.setImageElement(1, {
            x: 314,
            y: 22,
            width: 135,
            height: 218,
            texturePath: theme.texturePath,
            frameStyle: theme.frameStyle,
            disableClick: true,
            hideHover: true,
        });
        ui.setImageElement(3, {
            x: 320,
            y: 28,
            width: 123,
            height: 18,
            texturePath: theme.headerTex,
            frameStyle: "none",
            disableClick: true,
            hideHover: true,
        });
        ui.setTextElement(5, {
            x: 326,
            y: 31,
            width: 90,
            height: 12,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: "§eサイドパネル",
        });
        ui.setElement(15, {
            itemId: "minecraft:diamond_helmet",
            x: 326,
            y: 56,
            width: 28,
            height: 28,
            frameStyle: "gold",
            name: "ダイヤのヘルメット",
            onClick: ({ player: p }) => {
                p.sendMessage("§b[jucf2] ダイヤのヘルメットをクリック");
            },
        });
        ui.setElement(16, {
            itemId: "minecraft:diamond_chestplate",
            x: 366,
            y: 56,
            width: 28,
            height: 28,
            frameStyle: "green",
            name: "ダイヤのチェストプレート",
            onClick: ({ player: p }) => {
                p.sendMessage("§b[jucf2] ダイヤのチェストプレートをクリック");
            },
        });
        ui.setElement(17, {
            itemId: "minecraft:diamond_leggings",
            x: 406,
            y: 56,
            width: 28,
            height: 28,
            frameStyle: "gold",
            name: "ダイヤのレギンス",
            onClick: ({ player: p }) => {
                p.sendMessage("§b[jucf2] ダイヤのレギンスをクリック");
            },
        });
        ui.setTextElement(18, {
            x: 326,
            y: 98,
            width: 110,
            height: 20,
            hideFrame: false,
            hideHover: true,
            touchSingleTap: true,
            labelText: `§aアクション (${actionCount})`,
            onClick: ({ player: p, ui: target }) => {
                actionCount += 1;
                target.updateElement(18, { labelText: `§aアクション (${actionCount})` });
                target.updateElement(14, {
                    labelText: `§fテーマ: ${themes[themeIndex].label} / アクション: ${actionCount}`,
                });
                p.sendMessage(`§a[jucf2] サイドパネルのアクション (${actionCount})`);
            },
        });
        ui.setTextElement(19, {
            x: 326,
            y: 128,
            width: 110,
            height: 42,
            hideFrame: true,
            disableClick: true,
            hideHover: false,
            labelText: "§7465x262 透明キャンバス",
            hoverText: "§bJUCF2 仕様",
            lore: ["§7clips_children: false", "§7全54スロット自由配置"],
        });
        ui.setTextElement(20, {
            x: 326,
            y: 206,
            width: 110,
            height: 20,
            hideFrame: false,
            hideHover: true,
            touchSingleTap: true,
            labelText: "§c画面を閉じる",
            onClick: ({ player: p, ui: target }) => {
                target.close(p);
            },
        });
    };
    const hideSidePanel = () => {
        for (const slot of [1, 3, 5, 15, 16, 17, 18, 19, 20]) {
            ui.hideElement(slot);
        }
    };
    // --- 左メインウィンドウ (x: 16, y: 22, 286x218) ---
    ui.setImageElement(0, {
        x: 16,
        y: 22,
        width: 286,
        height: 218,
        texturePath: themes[0].texturePath,
        frameStyle: themes[0].frameStyle,
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(2, {
        x: 22,
        y: 28,
        width: 274,
        height: 18,
        texturePath: themes[0].headerTex,
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setTextElement(4, {
        x: 28,
        y: 31,
        width: 180,
        height: 12,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: "§bJUCF2 自前フォーム",
    });
    ui.setTextElement(6, {
        x: 278,
        y: 29,
        width: 16,
        height: 16,
        hideFrame: false,
        touchSingleTap: true,
        labelText: "§c×",
        hoverText: "§c閉じる",
        lore: ["§7ui.close(player) で終了"],
        onClick: ({ player: p, ui: target }) => {
            target.close(p);
        },
    });
    ui.setTextElement(7, {
        x: 26,
        y: 54,
        width: 126,
        height: 20,
        hideFrame: false,
        hideHover: true,
        touchSingleTap: true,
        labelText: `§e枠テーマ: ${themes[0].label}`,
        onClick: ({ player: p, ui: target }) => {
            themeIndex = (themeIndex + 1) % themes.length;
            const next = themes[themeIndex];
            target.updateElement(0, {
                texturePath: next.texturePath,
                frameStyle: next.frameStyle,
            });
            target.updateElement(2, {
                texturePath: next.headerTex,
                frameStyle: "none",
            });
            if (sideVisible) {
                target.updateElement(1, {
                    texturePath: next.texturePath,
                    frameStyle: next.frameStyle,
                });
                target.updateElement(3, {
                    texturePath: next.headerTex,
                    frameStyle: "none",
                });
            }
            target.updateElement(7, { labelText: `§e枠テーマ: ${next.label}` });
            target.updateElement(14, {
                labelText: `§fテーマ: ${next.label} / アクション: ${actionCount}`,
            });
            p.sendMessage(`§e[jucf2] 枠テーマ切替: ${next.label}`);
        },
    });
    ui.setTextElement(8, {
        x: 162,
        y: 54,
        width: 126,
        height: 20,
        hideFrame: false,
        hideHover: true,
        touchSingleTap: true,
        labelText: "§bサイドパネル: ON",
        onClick: ({ player: p, ui: target }) => {
            sideVisible = !sideVisible;
            if (sideVisible) {
                renderSidePanel();
                target.updateElement(8, { labelText: "§bサイドパネル: ON" });
                p.sendMessage("§b[jucf2] サイドパネルを表示しました");
            }
            else {
                hideSidePanel();
                target.updateElement(8, { labelText: "§7サイドパネル: OFF" });
                p.sendMessage("§7[jucf2] サイドパネルを非表示にしました");
            }
        },
    });
    ui.setElement(9, {
        itemId: "minecraft:nether_star",
        x: starPositions[0].x,
        y: starPositions[0].y,
        width: 20,
        height: 20,
        hoverText: "§eクリックで移動",
        lore: ["§7空きスロット退避でツールチップ残留を回避"],
        onClick: ({ player: p, ui: target }) => {
            starStep = (starStep + 1) % starPositions.length;
            const next = starPositions[starStep];
            target.moveElement(9, next.x, next.y);
            p.sendMessage(`§e[jucf2] 移動: ${next.label} (${next.x}, ${next.y})`);
        },
    });
    ui.setElement(10, {
        itemId: "minecraft:gold_ingot",
        x: 30,
        y: 134,
        width: sizePresets[0].width,
        height: sizePresets[0].height,
        hoverText: "§6クリックでサイズ切替",
        lore: ["§736x36 / 18x18 / 54x24 を切替"],
        onClick: ({ player: p, ui: target }) => {
            sizeIndex = (sizeIndex + 1) % sizePresets.length;
            const next = sizePresets[sizeIndex];
            target.resizeElement(10, next.width, next.height);
            p.sendMessage(`§6[jucf2] サイズ変更: ${next.label}`);
        },
    });
    ui.setElement(11, {
        itemId: "minecraft:diamond_sword",
        x: 30,
        y: 86,
        width: 32,
        height: 32,
        showItem: true,
        texturePath: bgPresets[0].texturePath,
        frameStyle: bgPresets[0].frameStyle,
        hoverText: "§b背景テクスチャ切替",
        lore: [`§7現在: ${bgPresets[0].label}`],
        onClick: ({ player: p, ui: target }) => {
            bgIndex = (bgIndex + 1) % bgPresets.length;
            const next = bgPresets[bgIndex];
            target.updateElement(11, {
                texturePath: next.texturePath,
                frameStyle: next.frameStyle,
                hideFrame: next.frameStyle === "none",
                lore: [`§7現在: ${next.label}`],
            });
            p.sendMessage(`§b[jucf2] 背景テクスチャ切替: ${next.label}`);
        },
    });
    ui.setElement(12, {
        itemId: "minecraft:book",
        x: 96,
        y: 140,
        width: 118,
        height: 24,
        showItem: true,
        texturePath: "textures/blocks/lapis_block",
        frameStyle: "gold",
        hideHover: false,
        labelText: "§f背景+金枠+文字",
        hoverText: "§64軸同時テスト",
        lore: ["§7ラピス背景・本・金枠・文字を同時描画"],
        onClick: ({ player: p }) => {
            p.sendMessage("§6[jucf2] 4軸同時デモ (Slot 12) をクリック");
        },
    });
    ui.setTextElement(13, {
        x: 24,
        y: 244,
        width: 180,
        height: 14,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: "§7ウィンドウ外にも自由に配置可能",
    });
    ui.setTextElement(14, {
        x: 26,
        y: 196,
        width: 260,
        height: 28,
        frameStyle: "dark_dim",
        disableClick: true,
        hideHover: true,
        labelText: "§f背景・枠・×ボタンすべて自前描画",
    });
    // --- 右サイドパネル (x: 314, y: 22, 135x218) ---
    renderSidePanel();
    ui.open(player);
}
function openJucfPanDemo(player, panOrigin = "center") {
    const ui = new JucfContainer({
        size: 27,
        preset: "pan",
        panOrigin,
    });
    const starPositions = [
        { x: 311, y: 171, label: "中央" },
        { x: 140, y: 96, label: "左上(NW)" },
        { x: 470, y: 96, label: "右上(NE)" },
        { x: 470, y: 260, label: "右下(SE)" },
        { x: 140, y: 260, label: "左下(SW)" },
    ];
    let starStep = 0;
    let nwCount = 0;
    let neCount = 0;
    let swCount = 0;
    let seCount = 0;
    // 左上 (NW)
    ui.setElement(0, {
        itemId: "minecraft:diamond",
        x: 16,
        y: 16,
        width: 18,
        height: 18,
        name: "§bNW ダイヤ (16, 16)",
        lore: ["§7初期表示域のアイテム"],
        onClick: ({ player: p }) => {
            p.sendMessage("§b[pan] NW ダイヤ (16, 16) をクリック");
        },
    });
    ui.setTextElement(1, {
        x: 54,
        y: 16,
        width: 150,
        height: 22,
        hideFrame: false,
        name: "§eNW カウントボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            nwCount += 1;
            target.updateElement(1, { name: `§eNW カウントボタン (${nwCount})` });
            p.sendMessage(`§e[pan] NW ボタン (${nwCount})`);
        },
    });
    ui.setTextElement(2, {
        x: 16,
        y: 48,
        width: 250,
        height: 14,
        hideFrame: true,
        name: "§7右ドラッグで 640x360 を自在に移動",
        onClick: ({ player: p }) => {
            p.sendMessage("§7[pan] NW 案内テキストをクリック");
        },
    });
    ui.setElement(3, {
        itemId: "minecraft:nether_star",
        x: starPositions[0].x,
        y: starPositions[0].y,
        width: 18,
        height: 18,
        name: "§e4象限ワープスター",
        lore: ["§7クリックで 中央→NW→NE→SE→SW を移動"],
        onClick: ({ player: p, ui: target }) => {
            starStep = (starStep + 1) % starPositions.length;
            const next = starPositions[starStep];
            target.moveElement(3, next.x, next.y);
            p.sendMessage(`§e[pan] スター移動: ${next.label} (${next.x}, ${next.y})`);
        },
    });
    // 右上 (NE)
    ui.setElement(4, {
        itemId: "minecraft:emerald",
        x: 360,
        y: 24,
        width: 18,
        height: 18,
        name: "§aNE エメラルド (360, 24)",
        lore: ["§7右へパンして表示"],
        onClick: ({ player: p }) => {
            p.sendMessage("§a[pan] NE エメラルド (360, 24) をクリック");
        },
    });
    ui.setTextElement(5, {
        x: 410,
        y: 70,
        width: 140,
        height: 22,
        hideFrame: false,
        name: "§aNE ボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            neCount += 1;
            target.updateElement(5, { name: `§aNE ボタン (${neCount})` });
            p.sendMessage(`§a[pan] NE ボタン (${neCount})`);
        },
    });
    ui.setElement(6, {
        itemId: "minecraft:gold_ingot",
        x: 590,
        y: 24,
        width: 32,
        height: 32,
        name: "§6NE 金インゴット (590, 24)",
        lore: ["§7右端付近の確認用 32x32"],
        onClick: ({ player: p }) => {
            p.sendMessage("§6[pan] NE 金インゴット (590, 24) をクリック");
        },
    });
    // 左下 (SW)
    ui.setElement(7, {
        itemId: "minecraft:amethyst_shard",
        x: 24,
        y: 210,
        width: 18,
        height: 18,
        name: "§dSW アメジスト (24, 210)",
        lore: ["§7下へパンして表示"],
        onClick: ({ player: p }) => {
            p.sendMessage("§d[pan] SW アメジスト (24, 210) をクリック");
        },
    });
    ui.setTextElement(8, {
        x: 70,
        y: 250,
        width: 140,
        height: 22,
        hideFrame: false,
        name: "§dSW ボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            swCount += 1;
            target.updateElement(8, { name: `§dSW ボタン (${swCount})` });
            p.sendMessage(`§d[pan] SW ボタン (${swCount})`);
        },
    });
    ui.setElement(9, {
        itemId: "minecraft:iron_sword",
        x: 24,
        y: 316,
        width: 24,
        height: 24,
        name: "§fSW 鉄の剣 (24, 316)",
        lore: ["§7下端付近の確認用 24x24"],
        onClick: ({ player: p }) => {
            p.sendMessage("§f[pan] SW 鉄の剣 (24, 316) をクリック");
        },
    });
    // 右下 (SE)
    ui.setElement(10, {
        itemId: "minecraft:compass",
        x: 360,
        y: 210,
        width: 18,
        height: 18,
        name: "§9SE コンパス (360, 210)",
        lore: ["§7右下へパンして表示"],
        onClick: ({ player: p }) => {
            p.sendMessage("§9[pan] SE コンパス (360, 210) をクリック");
        },
    });
    ui.setTextElement(11, {
        x: 420,
        y: 250,
        width: 150,
        height: 22,
        hideFrame: false,
        name: "§bSE ボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            seCount += 1;
            target.updateElement(11, { name: `§bSE ボタン (${seCount})` });
            p.sendMessage(`§b[pan] SE ボタン (${seCount})`);
        },
    });
    ui.setElement(12, {
        itemId: "minecraft:netherite_ingot",
        x: 596,
        y: 316,
        width: 28,
        height: 28,
        name: "§8SE ネザライト (596, 316)",
        lore: ["§7右下隅の確認用 28x28"],
        onClick: ({ player: p }) => {
            p.sendMessage("§7[pan] SE ネザライト (596, 316) をクリック");
        },
    });
    ui.setTextElement(13, {
        x: 340,
        y: 292,
        width: 240,
        height: 14,
        hideFrame: true,
        name: "§7右ドラッグで左・上(SW/NE/NW)へ移動",
        onClick: ({ player: p }) => {
            p.sendMessage("§7[pan] SE 案内テキストをクリック");
        },
    });
    ui.open(player);
}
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
        description: "アイテム名座標指定（vc_ui:jucf）のデモ画面を開きます",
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
            message: `vc_ui:jucf${showInventory ? ":inv" : ""} デモ画面を開きます。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:pan",
        description: "2D パン移動（vc_ui:jucf:pan）のデモ画面を開きます",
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
        const panOrigin = hasCoords
            ? { x: rawX ?? 0, y: rawY ?? 0 }
            : "center";
        const label = hasCoords ? `(${rawX ?? 0}, ${rawY ?? 0})` : "center";
        system.run(() => {
            if (entity.isValid) {
                openJucfPanDemo(entity, panOrigin);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:jucf:pan デモ画面を開きます（開始位置: ${label}）。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:skill",
        description: "スキルツリー風プリセット（vc_ui:jucf:skill）を開きます",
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
        const panOrigin = hasCoords
            ? { x: rawX ?? 0, y: rawY ?? 0 }
            : "center";
        const label = hasCoords ? `(${rawX ?? 0}, ${rawY ?? 0})` : "center";
        system.run(() => {
            if (entity.isValid) {
                openSkillTreeDemo(entity, panOrigin);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:jucf:skill 画面を開きます（開始位置: ${label}）。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:jucf2",
        description: "自前描画の透明キャンバス UI（vc_ui:jucf2 / 465x262）を開きます",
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
                openJucf2Demo(entity);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: "vc_ui:jucf2 画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:map",
        description: "マッププリセット（vc_ui:jucf2:map）を開きます",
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
            message: "vc_ui:jucf2:map 画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:gem",
        description: "装備への宝石埋め込みUI（vc_ui:jucf2:gem）を開きます",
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
            message: "vc_ui:jucf2:gem 画面を開きます。",
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:gacha",
        description: "色付きシュルカー演出付きガチャUI（vc_ui:jucf2:gacha）を開きます",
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
            message: "vc_ui:jucf2:gacha 画面を開きます。",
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
    if (!event.container.title.startsWith(VC_TITLE_PREFIX)) {
        return;
    }
    if (event.container.title.startsWith("vc_ui:jucf")) {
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
    if (!event.container.title.startsWith(VC_TITLE_PREFIX)) {
        return;
    }
    if (event.container.title.startsWith("vc_ui:jucf")) {
        return;
    }
    const filledCount = event.items.filter((item) => item !== undefined).length;
    const message = `[vc_ui] closed (${event.reason}) / items: ${filledCount}/${event.items.length}`;
    console.warn(message);
    if (event.player.isValid) {
        event.player.sendMessage(`§7${message}`);
    }
});
