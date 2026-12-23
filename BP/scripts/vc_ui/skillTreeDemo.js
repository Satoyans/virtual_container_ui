import { JucfContainer } from "./jucfContainer";
const INITIAL_SP = 12;
const NODE_SIZE = 22;
const CENTER_X = 320;
const CENTER_Y = 180;
const DEFAULT_ZOOM_INDEX = 2;
const ZOOM_STEPS = [
    { scale: 0.45, label: "0.45x", nodeSize: 14, lineThick: 1, spRect: [284, 166, 72, 14], resetRect: [294, 182, 52, 12] },
    { scale: 0.75, label: "0.75x", nodeSize: 18, lineThick: 2, spRect: [276, 162, 88, 18], resetRect: [290, 183, 60, 14] },
    { scale: 1.0, label: "1.0x", nodeSize: 22, lineThick: 2, spRect: [264, 160, 112, 22], resetRect: [286, 186, 68, 16] },
    { scale: 1.35, label: "1.35x", nodeSize: 28, lineThick: 3, spRect: [252, 155, 136, 26], resetRect: [278, 186, 84, 20] },
];
const BRANCH_LABELS = [
    { slot: 18, x: 320, y: 6, text: "§c攻撃" },
    { slot: 19, x: 320, y: 352, text: "§9防御" },
    { slot: 20, x: 20, y: 171, text: "§6採掘" },
    { slot: 21, x: 620, y: 171, text: "§a機動" },
];
const ZOOM_OUT_SLOT = 24;
const ZOOM_LABEL_SLOT = 25;
const ZOOM_IN_SLOT = 26;
function scaleCoord(value, center, scale) {
    return Math.round(center + (value - center) * scale);
}
function scaleLineRect(line, scale, lineThick) {
    if (line.width >= line.height) {
        const x1 = scaleCoord(line.x, CENTER_X, scale);
        const x2 = scaleCoord(line.x + line.width, CENTER_X, scale);
        const midY = scaleCoord(line.y + line.height / 2, CENTER_Y, scale);
        return {
            x: x1,
            y: Math.round(midY - lineThick / 2),
            width: Math.max(1, x2 - x1),
            height: lineThick,
        };
    }
    const midX = scaleCoord(line.x + line.width / 2, CENTER_X, scale);
    const y1 = scaleCoord(line.y, CENTER_Y, scale);
    const y2 = scaleCoord(line.y + line.height, CENTER_Y, scale);
    return {
        x: Math.round(midX - lineThick / 2),
        y: y1,
        width: lineThick,
        height: Math.max(1, y2 - y1),
    };
}
const SKILL_NODES = [
    // 上：攻撃系
    {
        id: "atk_1",
        slot: 2,
        x: 309,
        y: 116,
        name: "攻撃力 I",
        description: "近接ダメージ +1",
        cost: 1,
        branchColor: "§c",
        icon: "minecraft:iron_sword",
        lines: [{ x: 319, y: 127, width: 2, height: 33 }],
    },
    {
        id: "atk_2",
        slot: 3,
        x: 309,
        y: 70,
        name: "攻撃力 II",
        description: "近接ダメージ +2",
        cost: 2,
        req: "atk_1",
        branchColor: "§c",
        icon: "minecraft:diamond_sword",
        lines: [{ x: 319, y: 81, width: 2, height: 46 }],
    },
    {
        id: "atk_3a",
        slot: 4,
        x: 239,
        y: 16,
        name: "会心の一撃",
        description: "クリティカル率UP",
        cost: 3,
        req: "atk_2",
        branchColor: "§c",
        icon: "minecraft:nether_star",
        lines: [
            { x: 249, y: 80, width: 71, height: 2 },
            { x: 249, y: 27, width: 2, height: 55 },
        ],
    },
    {
        id: "atk_3b",
        slot: 5,
        x: 379,
        y: 16,
        name: "連撃の極意",
        description: "連続攻撃で追加ダメージ",
        cost: 3,
        req: "atk_2",
        branchColor: "§c",
        icon: "minecraft:trident",
        lines: [
            { x: 320, y: 80, width: 71, height: 2 },
            { x: 389, y: 27, width: 2, height: 55 },
        ],
    },
    // 下：防御系
    {
        id: "def_1",
        slot: 6,
        x: 309,
        y: 224,
        name: "防御力 I",
        description: "被ダメージ軽減",
        cost: 1,
        branchColor: "§9",
        icon: "minecraft:shield",
        lines: [{ x: 319, y: 202, width: 2, height: 33 }],
    },
    {
        id: "def_2",
        slot: 7,
        x: 309,
        y: 270,
        name: "体力強化",
        description: "最大HPアップ",
        cost: 2,
        req: "def_1",
        branchColor: "§9",
        icon: "minecraft:golden_apple",
        lines: [{ x: 319, y: 235, width: 2, height: 46 }],
    },
    {
        id: "def_3a",
        slot: 8,
        x: 239,
        y: 322,
        name: "鉄壁の構え",
        description: "ノックバック耐性UP",
        cost: 3,
        req: "def_2",
        branchColor: "§9",
        icon: "minecraft:netherite_chestplate",
        lines: [
            { x: 249, y: 280, width: 71, height: 2 },
            { x: 249, y: 280, width: 2, height: 54 },
        ],
    },
    {
        id: "def_3b",
        slot: 9,
        x: 379,
        y: 322,
        name: "自然治癒",
        description: "HP自動回復を強化",
        cost: 3,
        req: "def_2",
        branchColor: "§9",
        icon: "minecraft:totem_of_undying",
        lines: [
            { x: 320, y: 280, width: 71, height: 2 },
            { x: 389, y: 280, width: 2, height: 54 },
        ],
    },
    // 左：採掘系
    {
        id: "mine_1",
        slot: 10,
        x: 204,
        y: 160,
        name: "採掘速度 I",
        description: "ブロック破壊速度UP",
        cost: 1,
        branchColor: "§6",
        icon: "minecraft:iron_pickaxe",
        lines: [{ x: 215, y: 170, width: 49, height: 2 }],
    },
    {
        id: "mine_2",
        slot: 11,
        x: 132,
        y: 160,
        name: "幸運の目",
        description: "鉱石ドロップ量UP",
        cost: 2,
        req: "mine_1",
        branchColor: "§6",
        icon: "minecraft:emerald",
        lines: [{ x: 143, y: 170, width: 72, height: 2 }],
    },
    {
        id: "mine_3a",
        slot: 12,
        x: 44,
        y: 101,
        name: "範囲採掘",
        description: "周囲の鉱石もまとめて採掘",
        cost: 3,
        req: "mine_2",
        branchColor: "§6",
        icon: "minecraft:tnt",
        lines: [
            { x: 142, y: 111, width: 2, height: 60 },
            { x: 55, y: 111, width: 89, height: 2 },
        ],
    },
    {
        id: "mine_3b",
        slot: 13,
        x: 44,
        y: 219,
        name: "経験値ブースト",
        description: "採掘時の経験値UP",
        cost: 3,
        req: "mine_2",
        branchColor: "§6",
        icon: "minecraft:experience_bottle",
        lines: [
            { x: 142, y: 171, width: 2, height: 60 },
            { x: 55, y: 229, width: 89, height: 2 },
        ],
    },
    // 右：機動系
    {
        id: "mob_1",
        slot: 14,
        x: 414,
        y: 160,
        name: "移動速度 I",
        description: "歩行・ダッシュ速度UP",
        cost: 1,
        branchColor: "§a",
        icon: "minecraft:diamond_boots",
        lines: [{ x: 376, y: 170, width: 49, height: 2 }],
    },
    {
        id: "mob_2",
        slot: 15,
        x: 486,
        y: 160,
        name: "跳躍力強化",
        description: "ジャンプ高度UP",
        cost: 2,
        req: "mob_1",
        branchColor: "§a",
        icon: "minecraft:slime_ball",
        lines: [{ x: 425, y: 170, width: 72, height: 2 }],
    },
    {
        id: "mob_3a",
        slot: 16,
        x: 574,
        y: 101,
        name: "空中ステップ",
        description: "空中での移動制御UP",
        cost: 3,
        req: "mob_2",
        branchColor: "§a",
        icon: "minecraft:elytra",
        lines: [
            { x: 496, y: 111, width: 2, height: 60 },
            { x: 496, y: 111, width: 90, height: 2 },
        ],
    },
    {
        id: "mob_3b",
        slot: 17,
        x: 574,
        y: 219,
        name: "落下軽減",
        description: "落下ダメージを軽減",
        cost: 3,
        req: "mob_2",
        branchColor: "§a",
        icon: "minecraft:feather",
        lines: [
            { x: 496, y: 171, width: 2, height: 60 },
            { x: 496, y: 229, width: 90, height: 2 },
        ],
    },
];
const playerStates = new Map();
function getOrCreateState(player) {
    let state = playerStates.get(player.id);
    if (!state) {
        state = { sp: INITIAL_SP, unlocked: new Set(), zoomIndex: DEFAULT_ZOOM_INDEX };
        playerStates.set(player.id, state);
    }
    return state;
}
export function openSkillTreeDemo(player, panOrigin = "center") {
    const state = getOrCreateState(player);
    const ui = new JucfContainer({
        size: 27,
        preset: "skill",
        panOrigin,
    });
    const renderTree = () => {
        const step = ZOOM_STEPS[state.zoomIndex] ?? ZOOM_STEPS[DEFAULT_ZOOM_INDEX];
        const [spX, spY, spW, spH] = step.spRect;
        const [rsX, rsY, rsW, rsH] = step.resetRect;
        ui.setTextElement(0, {
            x: spX,
            y: spY,
            width: spW,
            height: spH,
            frameStyle: "default",
            name: `§e残りSP: ${state.sp}`,
            onClick: ({ player: p }) => {
                p.sendMessage(`§e[skill] 残りSP: ${state.sp} / 習得済み: ${state.unlocked.size}/${SKILL_NODES.length}`);
            },
        });
        ui.setTextElement(1, {
            x: rsX,
            y: rsY,
            width: rsW,
            height: rsH,
            frameStyle: "default",
            name: "§c[リセット]",
            onClick: ({ player: p }) => {
                state.sp = INITIAL_SP;
                state.unlocked.clear();
                renderTree();
                p.sendMessage(`§c[skill] スキルをリセットしました（SP: ${state.sp}）`);
            },
        });
        for (const label of BRANCH_LABELS) {
            const lx = scaleCoord(label.x, CENTER_X, step.scale);
            const ly = scaleCoord(label.y, CENTER_Y, step.scale);
            ui.setTextElement(label.slot, {
                x: lx - 18,
                y: ly - 7,
                width: 36,
                height: 14,
                frameStyle: "none",
                disableClick: true,
                hideHover: true,
                name: label.text,
            });
        }
        const atMinZoom = state.zoomIndex <= 0;
        const atMaxZoom = state.zoomIndex >= ZOOM_STEPS.length - 1;
        ui.setTextElement(ZOOM_OUT_SLOT, {
            x: 74,
            y: 2,
            width: 18,
            height: 14,
            frameStyle: atMinZoom ? "dark_dim" : "default",
            hideHover: false,
            touchSingleTap: true,
            name: atMinZoom ? "§8-" : "§f-",
            lore: [atMinZoom ? "§7最小倍率です" : "§7クリックで縮小"],
            onClick: () => {
                if (state.zoomIndex > 0) {
                    state.zoomIndex -= 1;
                    renderTree();
                }
            },
        });
        ui.setTextElement(ZOOM_LABEL_SLOT, {
            x: 94,
            y: 2,
            width: 36,
            height: 14,
            frameStyle: "default",
            hideHover: false,
            touchSingleTap: true,
            name: `§f${step.label}`,
            lore: ["§7クリックで 1.0x にリセット"],
            onClick: () => {
                if (state.zoomIndex !== DEFAULT_ZOOM_INDEX) {
                    state.zoomIndex = DEFAULT_ZOOM_INDEX;
                    renderTree();
                }
            },
        });
        ui.setTextElement(ZOOM_IN_SLOT, {
            x: 132,
            y: 2,
            width: 18,
            height: 14,
            frameStyle: atMaxZoom ? "dark_dim" : "default",
            hideHover: false,
            touchSingleTap: true,
            name: atMaxZoom ? "§8+" : "§f+",
            lore: [atMaxZoom ? "§7最大倍率です" : "§7クリックで拡大"],
            onClick: () => {
                if (state.zoomIndex < ZOOM_STEPS.length - 1) {
                    state.zoomIndex += 1;
                    renderTree();
                }
            },
        });
        for (const node of SKILL_NODES) {
            const reqMet = !node.req || state.unlocked.has(node.req);
            if (!reqMet) {
                ui.hideElement(node.slot);
                continue;
            }
            const isUnlocked = state.unlocked.has(node.id);
            const canAfford = state.sp >= node.cost;
            const frameStyle = isUnlocked
                ? "gold"
                : canAfford
                    ? "green"
                    : "dark_dim";
            const lineTex = isUnlocked ? "gd" : canAfford ? "gn" : "gy";
            const subImages = node.lines.map((line) => {
                const scaled = scaleLineRect(line, step.scale, step.lineThick);
                return {
                    texId: lineTex,
                    x: scaled.x,
                    y: scaled.y,
                    width: scaled.width,
                    height: scaled.height,
                };
            });
            const nodeCenterX = scaleCoord(node.x + NODE_SIZE / 2, CENTER_X, step.scale);
            const nodeCenterY = scaleCoord(node.y + NODE_SIZE / 2, CENTER_Y, step.scale);
            const nodeX = Math.round(nodeCenterX - step.nodeSize / 2);
            const nodeY = Math.round(nodeCenterY - step.nodeSize / 2);
            const title = isUnlocked
                ? `§6[習得済] ${node.name}`
                : `${node.branchColor}${node.name}`;
            const lore = isUnlocked
                ? [`§7${node.description}`, "§6[習得済]"]
                : [
                    `§7${node.description}`,
                    `§e必要SP: ${node.cost}`,
                    canAfford ? "§a[左クリックで習得]" : "§c[SP不足]",
                ];
            ui.setElement(node.slot, {
                itemId: node.icon,
                x: nodeX,
                y: nodeY,
                width: step.nodeSize,
                height: step.nodeSize,
                frameStyle,
                subImages,
                name: title,
                lore,
                onClick: ({ player: p }) => {
                    if (state.unlocked.has(node.id)) {
                        p.sendMessage(`§7[skill] 「${node.name}」は習得済みです`);
                        return;
                    }
                    if (state.sp < node.cost) {
                        p.sendMessage(`§c[skill] SP が足りません（必要: ${node.cost}, 残り: ${state.sp}）`);
                        return;
                    }
                    state.sp -= node.cost;
                    state.unlocked.add(node.id);
                    renderTree();
                    p.sendMessage(`§a[skill] 「${node.name}」を習得しました（残りSP: ${state.sp}）`);
                },
            });
        }
    };
    renderTree();
    ui.open(player);
}
