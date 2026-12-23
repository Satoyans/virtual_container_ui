import { ItemStack, system, world } from "@minecraft/server";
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
    { level: 0, code: "a", slot: 50, x: 96, width: 42, label: "0x(0)", rendererCount: 0, viewBindCount: 0 },
    { level: 1, code: "b", slot: 51, x: 140, width: 48, label: "10x(500)", rendererCount: 500, viewBindCount: 5000 },
    { level: 2, code: "c", slot: 52, x: 190, width: 52, label: "40x(2000)", rendererCount: 2000, viewBindCount: 20000 },
];
function clampLevel(raw) {
    const truncated = Math.trunc(raw);
    if (Number.isNaN(truncated)) {
        return 0;
    }
    return Math.max(0, Math.min(BENCH_LEVELS.length - 1, truncated));
}
export function openBenchDemo(player, initialLevel = 0, initialLiveUpdate = false) {
    let currentLevel = clampLevel(initialLevel);
    let liveUpdate = initialLiveUpdate;
    let tickCount = 0;
    let intervalId;
    const ui = new JucfContainer({
        size: 54,
        preset: "bench",
    });
    const stopLiveTimer = () => {
        if (intervalId !== undefined) {
            system.clearRun(intervalId);
            intervalId = undefined;
        }
    };
    const writeBenchItems = () => {
        const def = BENCH_LEVELS[currentLevel] ?? BENCH_LEVELS[0];
        const num = String((tickCount % 900) + 100).padStart(4, " ");
        for (let i = 0; i < BENCH_SLOT_COUNT; i++) {
            const item = new ItemStack(BENCH_ITEMS[i % BENCH_ITEMS.length], 1);
            item.nameTag = `vb${def.code} ${num}   18  120   45 負荷検証`;
            ui.container.setItem(i, item);
        }
    };
    const startLiveTimer = () => {
        stopLiveTimer();
        intervalId = system.runInterval(() => {
            if (!player.isValid) {
                stopLiveTimer();
                return;
            }
            tickCount += 1;
            writeBenchItems();
        }, 1);
    };
    const closeSub = world.afterEvents.virtualContainerClose.subscribe((event) => {
        if (event.container !== ui.container) {
            return;
        }
        if (event.container.getViewers().length === 0) {
            stopLiveTimer();
            world.afterEvents.virtualContainerClose.unsubscribe(closeSub);
        }
    });
    const renderControls = (announcePlayer) => {
        const def = BENCH_LEVELS[currentLevel] ?? BENCH_LEVELS[0];
        writeBenchItems();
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
                    renderControls(p);
                },
            });
        }
        ui.setHudElement(53, {
            mode: "text",
            x: 244,
            y: 2,
            width: 52,
            height: 14,
            frameStyle: liveUpdate ? "green" : "default",
            hideHover: false,
            name: liveUpdate ? "§a毎tick:ON" : "§7毎tick:OFF",
            lore: [
                "§7全50スロットの nameTag を",
                "§7毎 tick 更新して view バインドを回します",
            ],
            onClick: ({ player: p }) => {
                liveUpdate = !liveUpdate;
                if (liveUpdate) {
                    startLiveTimer();
                }
                else {
                    stopLiveTimer();
                }
                renderControls(p);
            },
        });
        if (announcePlayer && announcePlayer.isValid) {
            announcePlayer.sendMessage(`§e[bench] ${def.label} (${def.rendererCount} レンダラー / ${def.viewBindCount} viewバインド) / 毎tick更新: ${liveUpdate ? "ON" : "OFF"}`);
        }
    };
    if (liveUpdate) {
        startLiveTimer();
    }
    renderControls();
    ui.open(player);
}
