import { EquipmentSlot, ItemStack, } from "@minecraft/server";
import { JucfContainer, returnItemToPlayer } from "./jucfContainer";
const GEM_DYNAMIC_PROP_KEY = "vc_ui:gem_sockets";
const GEM_LORE_PREFIX = "§5§r";
const SOCKET_SLOTS = [50, 51, 52, 53];
const SOCKET_LABELS = ["上", "右", "下", "左"];
const ALLOWED_GEMS = [
    { id: "minecraft:diamond", label: "ダイヤモンド", color: "§b", stat: "防御 +2" },
    { id: "minecraft:emerald", label: "エメラルド", color: "§a", stat: "幸運 +1" },
    { id: "minecraft:amethyst_shard", label: "アメジスト", color: "§d", stat: "魔力 +3" },
    { id: "minecraft:quartz", label: "クォーツ", color: "§f", stat: "俊敏 +1" },
    { id: "minecraft:nether_star", label: "ネザースター", color: "§e", stat: "全能力 +2" },
];
const GEM_META_MAP = new Map(ALLOWED_GEMS.map((g) => [g.id, g]));
const EQUIP_PARTS = [
    { slot: EquipmentSlot.Mainhand, label: "メインハンド", shortLabel: "武器" },
    { slot: EquipmentSlot.Head, label: "ヘルメット", shortLabel: "頭" },
    { slot: EquipmentSlot.Chest, label: "チェストプレート", shortLabel: "胴" },
    { slot: EquipmentSlot.Legs, label: "レギンス", shortLabel: "脚" },
    { slot: EquipmentSlot.Feet, label: "ブーツ", shortLabel: "足" },
];
const CHEST_INDEX = 2;
function isAllowedGem(typeId) {
    return GEM_META_MAP.has(typeId);
}
function isSocketableItem(item) {
    return item.maxAmount === 1 && !isAllowedGem(item.typeId);
}
function emptySockets() {
    return [null, null, null, null];
}
function cloneSockets(src) {
    return [src[0], src[1], src[2], src[3]];
}
function countGems(sockets) {
    let n = 0;
    for (const id of sockets) {
        if (id !== null) {
            n += 1;
        }
    }
    return n;
}
function readSockets(item) {
    if (!item) {
        return emptySockets();
    }
    try {
        const raw = item.getDynamicProperty(GEM_DYNAMIC_PROP_KEY);
        if (typeof raw !== "string" || raw.length === 0) {
            return emptySockets();
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            return emptySockets();
        }
        const out = emptySockets();
        for (let i = 0; i < 4; i++) {
            const val = parsed[i];
            out[i] = typeof val === "string" && isAllowedGem(val) ? val : null;
        }
        return out;
    }
    catch {
        return emptySockets();
    }
}
function applySocketsToItem(item, sockets) {
    const updated = item.clone();
    const baseLore = updated.getLore().filter((line) => !line.startsWith(GEM_LORE_PREFIX));
    const total = countGems(sockets);
    if (total === 0) {
        updated.setDynamicProperty(GEM_DYNAMIC_PROP_KEY, undefined);
        updated.setLore(baseLore);
        return updated;
    }
    updated.setDynamicProperty(GEM_DYNAMIC_PROP_KEY, JSON.stringify(sockets));
    const gemLines = [`${GEM_LORE_PREFIX}§d宝石ソケット [${total}/4]`];
    for (let i = 0; i < 4; i++) {
        const gemId = sockets[i];
        if (!gemId) {
            continue;
        }
        const meta = GEM_META_MAP.get(gemId);
        if (!meta) {
            continue;
        }
        gemLines.push(`${GEM_LORE_PREFIX}§7${SOCKET_LABELS[i]}: ${meta.color}${meta.label} §8(${meta.stat})`);
    }
    updated.setLore([...baseLore, ...gemLines]);
    return updated;
}
function formatItemDisplayName(item) {
    if (item.nameTag && item.nameTag.length > 0) {
        return item.nameTag;
    }
    const raw = item.typeId.replace(/^minecraft:/, "");
    return raw.replace(/_/g, " ");
}
function buildPartHover(part, item, extraHint) {
    if (!item) {
        const lore = ["§8装備なし"];
        if (extraHint) {
            lore.push(extraHint);
        }
        return {
            hoverText: `§7${part.label}`,
            lore,
        };
    }
    const sockets = readSockets(item);
    const total = countGems(sockets);
    const lore = [
        `§f${formatItemDisplayName(item)}`,
        `§d宝石ソケット: ${total}/4`,
    ];
    for (let i = 0; i < 4; i++) {
        const gemId = sockets[i];
        const meta = gemId ? GEM_META_MAP.get(gemId) : undefined;
        lore.push(meta
            ? `§7${SOCKET_LABELS[i]}: ${meta.color}${meta.label}`
            : `§8${SOCKET_LABELS[i]}: 空き`);
    }
    if (!isSocketableItem(item)) {
        lore.push("§c※ 宝石の埋め込み対象外です");
    }
    if (extraHint) {
        lore.push(extraHint);
    }
    return {
        hoverText: `§e${part.label}`,
        lore,
    };
}
function chooseInitialIndex(player) {
    const equippable = player.getComponent("minecraft:equippable");
    if (!equippable) {
        return CHEST_INDEX;
    }
    if (equippable.getEquipment(EQUIP_PARTS[CHEST_INDEX].slot)) {
        return CHEST_INDEX;
    }
    for (let i = 0; i < EQUIP_PARTS.length; i++) {
        if (equippable.getEquipment(EQUIP_PARTS[i].slot)) {
            return i;
        }
    }
    return CHEST_INDEX;
}
export function openGemDemo(player) {
    const ui = new JucfContainer({
        size: 54,
        preset: "gem",
    });
    let selectedIndex = chooseInitialIndex(player);
    let syncingRawSlots = false;
    let loadedEquipTypeId;
    let loadedGems = emptySockets();
    const getEquipment = (index) => {
        if (!player.isValid) {
            return undefined;
        }
        const equippable = player.getComponent("minecraft:equippable");
        if (!equippable) {
            return undefined;
        }
        return equippable.getEquipment(EQUIP_PARTS[index].slot);
    };
    const setEquipment = (index, item) => {
        if (!player.isValid) {
            return false;
        }
        const equippable = player.getComponent("minecraft:equippable");
        if (!equippable) {
            return false;
        }
        return equippable.setEquipment(EQUIP_PARTS[index].slot, item);
    };
    const syncRawSocketsFromState = (gems) => {
        syncingRawSlots = true;
        try {
            for (let i = 0; i < 4; i++) {
                const gemId = gems[i];
                const stack = gemId ? new ItemStack(gemId, 1) : undefined;
                ui.container.setItem(SOCKET_SLOTS[i], stack);
            }
        }
        finally {
            syncingRawSlots = false;
        }
    };
    const loadRawSocketsForSelected = () => {
        const item = getEquipment(selectedIndex);
        if (!item || !isSocketableItem(item)) {
            loadedEquipTypeId = undefined;
            loadedGems = emptySockets();
            syncRawSocketsFromState(loadedGems);
            return;
        }
        loadedEquipTypeId = item.typeId;
        loadedGems = readSockets(item);
        syncRawSocketsFromState(loadedGems);
    };
    const renderEquipSlot = (uiSlot, partIndex, x, y, size, interactive, extraHint) => {
        const part = EQUIP_PARTS[partIndex];
        const item = getEquipment(partIndex);
        const info = buildPartHover(part, item, extraHint);
        const onClick = interactive
            ? () => {
                selectPart(partIndex);
            }
            : undefined;
        if (item) {
            ui.setElement(uiSlot, {
                itemStack: item,
                x,
                y,
                width: size,
                height: size,
                showItem: true,
                frameStyle: "none",
                hideFrame: true,
                hideHover: false,
                disableClick: !interactive,
                touchSingleTap: interactive ? true : undefined,
                hoverText: info.hoverText,
                lore: info.lore,
                onClick,
            });
        }
        else {
            ui.setTextElement(uiSlot, {
                x,
                y,
                width: size,
                height: size,
                frameStyle: "none",
                hideFrame: true,
                hideHover: false,
                disableClick: !interactive,
                touchSingleTap: interactive ? true : undefined,
                labelText: size >= 40 ? "§8未装備" : "§8なし",
                hoverText: info.hoverText,
                lore: info.lore,
                onClick,
            });
        }
    };
    const renderInfoPanels = () => {
        const part = EQUIP_PARTS[selectedIndex];
        const item = getEquipment(selectedIndex);
        const sockets = item && isSocketableItem(item) ? readSockets(item) : emptySockets();
        const total = countGems(sockets);
        // 左下パネル: 選択中装備の装着宝石一覧 (Slots 25..29)
        ui.setTextElement(25, {
            x: 10,
            y: 169,
            width: 124,
            height: 12,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: item
                ? `§e${part.label} §7[${total}/4]`
                : `§7${part.label} (未装備)`,
        });
        for (let i = 0; i < 4; i++) {
            let text;
            if (!item) {
                text = i === 0 ? "§8装備を身に付けると" : i === 1 ? "§8宝石を埋め込めます" : "";
            }
            else if (!isSocketableItem(item)) {
                text = i === 0 ? "§c対象外のアイテムです" : i === 1 ? "§8装備品を選んでください" : "";
            }
            else {
                const gemId = sockets[i];
                const meta = gemId ? GEM_META_MAP.get(gemId) : undefined;
                text = meta
                    ? `§7${SOCKET_LABELS[i]}: ${meta.color}${meta.label} §8(${meta.stat})`
                    : `§8${SOCKET_LABELS[i]}: 空き`;
            }
            if (text.length === 0) {
                ui.hideElement(26 + i);
            }
            else {
                ui.setTextElement(26 + i, {
                    x: 10,
                    y: 186 + i * 16,
                    width: 124,
                    height: 12,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: text,
                });
            }
        }
        // 右下パネル: 対応宝石と操作ヒント (Slots 30..35)
        ui.setTextElement(30, {
            x: 331,
            y: 169,
            width: 124,
            height: 12,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: "§d装着できる宝石",
        });
        const gemInfoLines = [
            "§bダイヤ§8(防御+2) §aエメ§8(幸運+1)",
            "§dアメジスト§8(魔力+3)",
            "§fクォーツ§8(俊敏+1)",
            "§eネザースター§8(全能力+2)",
            "§7下の枠から4スロットへ配置",
        ];
        for (let i = 0; i < gemInfoLines.length; i++) {
            ui.setTextElement(31 + i, {
                x: 331,
                y: 185 + i * 14,
                width: 124,
                height: 12,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: gemInfoLines[i],
            });
        }
    };
    const renderCarousel = () => {
        const backLeftIdx = (selectedIndex + 3) % EQUIP_PARTS.length;
        const backRightIdx = (selectedIndex + 2) % EQUIP_PARTS.length;
        const sideLeftIdx = (selectedIndex + 4) % EQUIP_PARTS.length;
        const sideRightIdx = (selectedIndex + 1) % EQUIP_PARTS.length;
        const currentItem = getEquipment(selectedIndex);
        const currentSockets = currentItem && isSocketableItem(currentItem) ? readSockets(currentItem) : emptySockets();
        const currentCount = countGems(currentSockets);
        // 奥2枠（クリック不可）
        renderEquipSlot(15, backLeftIdx, 151, 23, 22, false);
        renderEquipSlot(16, backRightIdx, 291, 23, 22, false);
        // 左右隣（クリックで切替）
        renderEquipSlot(17, sideLeftIdx, 100, 70, 32, true, "§8クリックで選択");
        renderEquipSlot(18, sideRightIdx, 332, 70, 32, true, "§8クリックで選択");
        // 中央選択中（大サイズ・表示専用）
        renderEquipSlot(19, selectedIndex, 210, 70, 44, false);
        // 部位ラベル
        ui.setTextElement(20, {
            x: 78,
            y: 111,
            width: 76,
            height: 12,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `§7< ${EQUIP_PARTS[sideLeftIdx].shortLabel}`,
        });
        ui.setTextElement(21, {
            x: 310,
            y: 111,
            width: 76,
            height: 12,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `§7${EQUIP_PARTS[sideRightIdx].shortLabel} >`,
        });
        ui.setTextElement(22, {
            x: 152,
            y: 145,
            width: 160,
            height: 12,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: currentItem
                ? `§e${EQUIP_PARTS[selectedIndex].label} §7[${currentCount}/4]`
                : `§7${EQUIP_PARTS[selectedIndex].label} §8(未装備)`,
        });
        ui.setTextElement(23, {
            x: 130,
            y: 51,
            width: 64,
            height: 10,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `§8${EQUIP_PARTS[backLeftIdx].shortLabel}`,
        });
        ui.setTextElement(24, {
            x: 270,
            y: 51,
            width: 64,
            height: 10,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `§8${EQUIP_PARTS[backRightIdx].shortLabel}`,
        });
        renderInfoPanels();
    };
    const selectPart = (nextIndex) => {
        const normalized = ((nextIndex % EQUIP_PARTS.length) + EQUIP_PARTS.length) % EQUIP_PARTS.length;
        if (normalized === selectedIndex) {
            return;
        }
        selectedIndex = normalized;
        loadRawSocketsForSelected();
        renderCarousel();
    };
    const handleRawSlotChange = (event) => {
        if (syncingRawSlots) {
            return;
        }
        const socketIdx = SOCKET_SLOTS.indexOf(event.slot);
        if (socketIdx < 0) {
            return;
        }
        const p = event.player;
        const afterItem = event.itemStack;
        const currentEquip = getEquipment(selectedIndex);
        // 未装備・対象外・装備の入れ替わり検出
        if (!currentEquip ||
            !isSocketableItem(currentEquip) ||
            loadedEquipTypeId === undefined ||
            currentEquip.typeId !== loadedEquipTypeId) {
            if (afterItem) {
                returnItemToPlayer(p, afterItem.clone());
            }
            loadRawSocketsForSelected();
            renderCarousel();
            if (p.isValid) {
                p.sendMessage("§c[gem] 装備が未装着または変更されたため、宝石を返却しました。");
            }
            return;
        }
        // 対応外のアイテムが投入された場合
        if (afterItem && !isAllowedGem(afterItem.typeId)) {
            returnItemToPlayer(p, afterItem.clone());
            syncRawSocketsFromState(loadedGems);
            if (p.isValid) {
                p.sendMessage("§c[gem] 装着できるのはダイヤ・エメラルド・アメジスト・クォーツ・ネザースターのみです。");
            }
            return;
        }
        // 対応宝石が2個以上スタックで投入された場合は1個だけ装着し、余剰を返却
        if (afterItem && afterItem.amount > 1) {
            const leftover = afterItem.clone();
            leftover.amount = afterItem.amount - 1;
            returnItemToPlayer(p, leftover);
        }
        const nextGems = cloneSockets(loadedGems);
        nextGems[socketIdx] = afterItem ? afterItem.typeId : null;
        const updatedEquip = applySocketsToItem(currentEquip, nextGems);
        if (!setEquipment(selectedIndex, updatedEquip)) {
            if (afterItem) {
                const refund = afterItem.clone();
                refund.amount = 1;
                returnItemToPlayer(p, refund);
            }
            syncRawSocketsFromState(loadedGems);
            if (p.isValid) {
                p.sendMessage("§c[gem] 装備の更新に失敗しました。");
            }
            return;
        }
        loadedGems = nextGems;
        syncRawSocketsFromState(loadedGems);
        renderCarousel();
    };
    ui.setRawSlotChangeHandler((event) => {
        handleRawSlotChange(event);
    });
    // --- 背景・オーブ・台座 (Slots 0..11: 最背面) ---
    ui.setImageElement(0, {
        x: 4,
        y: 2,
        width: 457,
        height: 158,
        texturePath: "textures/vc_ui/gem_arcane_bg",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(1, {
        x: 4,
        y: 164,
        width: 136,
        height: 96,
        texturePath: "textures/ui/cell_image_darkgrey",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(2, {
        x: 325,
        y: 164,
        width: 136,
        height: 96,
        texturePath: "textures/ui/cell_image_darkgrey",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    // 奥2オーブ
    ui.setImageElement(3, {
        x: 147,
        y: 19,
        width: 30,
        height: 30,
        texturePath: "textures/vc_ui/gem_orb_back",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(4, {
        x: 287,
        y: 19,
        width: 30,
        height: 30,
        texturePath: "textures/vc_ui/gem_orb_back",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    // 左右隣オーブ
    ui.setImageElement(5, {
        x: 94,
        y: 64,
        width: 44,
        height: 44,
        texturePath: "textures/vc_ui/gem_orb_side",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(6, {
        x: 326,
        y: 64,
        width: 44,
        height: 44,
        texturePath: "textures/vc_ui/gem_orb_side",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    // 中央オーブ
    ui.setImageElement(7, {
        x: 204,
        y: 64,
        width: 56,
        height: 56,
        texturePath: "textures/vc_ui/gem_orb_center",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    // 素の宝石スロット背後の魔法台座（Slots 8..11、各24x24で18x18スロットを包む）
    const ringPositions = [
        { x: 220, y: 42 },
        { x: 260, y: 80 },
        { x: 220, y: 118 },
        { x: 180, y: 80 },
    ];
    for (let i = 0; i < 4; i++) {
        ui.setImageElement(8 + i, {
            x: ringPositions[i].x,
            y: ringPositions[i].y,
            width: 24,
            height: 24,
            texturePath: "textures/vc_ui/gem_socket_ring",
            frameStyle: "none",
            disableClick: true,
            hideHover: true,
        });
    }
    // --- ヘッダー・閉じるボタン (Slots 12..13) ---
    ui.setTextElement(12, {
        x: 12,
        y: 6,
        width: 140,
        height: 14,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: "§d装備ジュエリー装着",
    });
    ui.setTextElement(13, {
        x: 439,
        y: 6,
        width: 16,
        height: 16,
        hideFrame: false,
        touchSingleTap: true,
        labelText: "§c×",
        hoverText: "§c閉じる",
        lore: ["§7画面を閉じます"],
        onClick: ({ player: p, ui: target }) => {
            target.close(p);
        },
    });
    // 初期データ読込・描画
    loadRawSocketsForSelected();
    renderCarousel();
    ui.open(player);
}
