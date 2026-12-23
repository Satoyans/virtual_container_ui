import { ItemStack } from "@minecraft/server";
import { JucfContainer } from "./jucfContainer";
const BENCH_SLOT_COUNT = 50;
const BENCH_ITEMS = [
    "minecraft:diamond",
    "minecraft:emerald",
    "minecraft:gold_ingot",
    "minecraft:iron_sword",
    "minecraft:nether_star",
    "minecraft:ender_pearl",
    "minecraft:amethyst_shard",
    "minecraft:redstone",
    "minecraft:lapis_lazuli",
    "minecraft:netherite_ingot",
];
const BENCH_LEVELS = [
    { level: 0, code: "a", slot: 50, x: 96, width: 46, label: "0x(非表示)", rendererCount: 0, viewBindCount: 0 },
    { level: 1, code: "b", slot: 51, x: 144, width: 48, label: "10x(500)", rendererCount: 500, viewBindCount: 5000 },
    { level: 2, code: "c", slot: 52, x: 194, width: 50, label: "20x(1000)", rendererCount: 1000, viewBindCount: 10000 },
    { level: 3, code: "d", slot: 53, x: 246, width: 50, label: "30x(1500)", rendererCount: 1500, viewBindCount: 15000 },
];
function clampLevel(raw) {
    const truncated = Math.trunc(raw);
    if (Number.isNaN(truncated)) {
        return 0;
    }
    return Math.max(0, Math.min(BENCH_LEVELS.length - 1, truncated));
}
export function openBenchDemo(player, initialLevel = 0) {
    let currentLevel = clampLevel(initialLevel);
    const ui = new JucfContainer({
        size: 54,
        preset: "bench",
    });
    const renderLevel = (announcePlayer) => {
        const def = BENCH_LEVELS[currentLevel] ?? BENCH_LEVELS[0];
        for (let i = 0; i < BENCH_SLOT_COUNT; i++) {
            const item = new ItemStack(BENCH_ITEMS[i % BENCH_ITEMS.length], 1);
            item.nameTag = `vb${def.code}   18   18  120   45 負荷検証用ダミーデータ`;
            ui.container.setItem(i, item);
        }
        for (const btn of BENCH_LEVELS) {
            const selected = btn.level === currentLevel;
            ui.setHudElement(btn.slot, {
                mode: "text",
                x: btn.x,
                y: 2,
                width: btn.width,
                height: 14,
                frameStyle: selected ? "gold" : "default",
                hideHover: false,
                name: selected ? `§e${btn.label}` : `§f${btn.label}`,
                lore: [
                    `§7追加レンダラー: ${btn.rendererCount} 個`,
                    `§7追加 view バインド: ${btn.viewBindCount} 個`,
                ],
                onClick: ({ player: p }) => {
                    if (currentLevel === btn.level) {
                        return;
                    }
                    currentLevel = btn.level;
                    renderLevel(p);
                },
            });
        }
        if (announcePlayer && announcePlayer.isValid) {
            announcePlayer.sendMessage(`§e[bench] 切替: ${def.label} (${def.rendererCount} レンダラー / ${def.viewBindCount} viewバインド)`);
        }
    };
    renderLevel();
    ui.open(player);
}
