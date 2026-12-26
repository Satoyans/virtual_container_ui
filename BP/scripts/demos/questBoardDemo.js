/**
 * @file questBoardDemo.ts
 * @description
 * RPG ギルド掲示板風のクエストボード UI（`/vcui:quest`）。
 *
 * - 左側：木枠付きコルクボードに貼られた依頼書カード（2 列 × 3 行・ページ送り・カテゴリ絞り込み対応）
 * - 右側：選択中の依頼詳細・伸縮する進捗バー・報酬アイテム枠・受注／納品／報酬受取／破棄ボタン
 * - 討伐イベント（`entityDie`）・インベントリ納品・探索判定と連動し、Dynamic Property へ永続保存
 */
import { ItemStack, Player, world } from "@minecraft/server";
import { JucfContainer, returnItemToPlayer } from "../VCUI/index";
// ============================================================================
// 定数・型定義
// ============================================================================
const QUEST_PROP_KEY = "VCUI:quest_board_v1";
const CARDS_PER_PAGE = 6;
const TEX_BASE = "textures/VCUI/quest";
const TEX_BOARD_BG = `${TEX_BASE}/board_bg`;
const TEX_CARD_AVAILABLE = `${TEX_BASE}/card_available`;
const TEX_CARD_SELECTED = `${TEX_BASE}/card_selected`;
const TEX_CARD_ACTIVE = `${TEX_BASE}/card_active`;
const TEX_CARD_READY = `${TEX_BASE}/card_ready`;
const TEX_CARD_COMPLETED = `${TEX_BASE}/card_completed`;
const TEX_TAB_NORMAL = `${TEX_BASE}/tab_normal`;
const TEX_TAB_ACTIVE = `${TEX_BASE}/tab_active`;
const TEX_BADGE_GUILD = `${TEX_BASE}/badge_guild`;
const TEX_BTN_ACCEPT = `${TEX_BASE}/btn_accept`;
const TEX_BTN_CLAIM = `${TEX_BASE}/btn_claim`;
const TEX_BTN_DELIVER = `${TEX_BASE}/btn_deliver`;
const TEX_BTN_ABANDON = `${TEX_BASE}/btn_abandon`;
const TEX_BTN_DEBUG = `${TEX_BASE}/btn_debug`;
const TEX_BTN_PAGE = `${TEX_BASE}/btn_page`;
const TEX_BAR_BG = `${TEX_BASE}/bar_bg`;
const TEX_BAR_BLUE = `${TEX_BASE}/bar_fill_blue`;
const TEX_BAR_GREEN = `${TEX_BASE}/bar_fill_green`;
const TEX_REWARD_SLOT = `${TEX_BASE}/reward_slot`;
// スロット割り当て（計 31 スロット: 0..30）
const SLOT_BG = 0;
const SLOT_TAB_START = 1; // 1..4
const SLOT_GUILD_BADGE = 5;
const SLOT_CARD_START = 6; // 6..11
const SLOT_CARD_ICON_START = 12; // 12..17
const SLOT_PAGE_PREV = 18;
const SLOT_PAGE_NEXT = 19;
const SLOT_DETAIL_TITLE = 20;
const SLOT_DETAIL_DESC = 21;
const SLOT_DETAIL_COND = 22;
const SLOT_BAR_BG = 23;
const SLOT_BAR_FILL = 24;
const SLOT_BAR_TEXT = 25;
const SLOT_REWARD_START = 26; // 26..27
const SLOT_ACTION_MAIN = 28;
const SLOT_ACTION_ABANDON = 29;
const SLOT_ACTION_DEBUG = 30;
const SLOT_CLOSE_BTN = 31;
const SLOT_CARD_TEXT_START = 32; // 32..37 (カード右側テキスト専用)
const SLOT_CARD_RANK_START = 38; // 38..43 (カード左上ランク表示)
const SLOT_DETAIL_CLIENT = 44; // 詳細：依頼主表示
const SLOT_DETAIL_COND_HEAD = 45; // 詳細：「目標:」左詰め見出し
const CATEGORY_TABS = [
    { id: "all", label: "すべて" },
    { id: "hunt", label: "討伐" },
    { id: "gather", label: "採集" },
    { id: "explore", label: "探索" },
];
const RANK_COLOR = {
    E: "§7",
    D: "§a",
    C: "§b",
    B: "§9",
    A: "§d",
    S: "§6",
};
const QUEST_LIST = [
    {
        id: "hunt_zombie",
        rank: "E",
        category: "hunt",
        title: "村外れのゾンビ掃討",
        client: "村の衛兵",
        description: "夜間に村へ近づくゾンビを追い払ってほしい。",
        conditionText: "ゾンビを 5 体討伐する",
        iconItemId: "minecraft:rotten_flesh",
        targetCount: 5,
        targetEntityId: "minecraft:zombie",
        guildPoints: 20,
        rewards: [
            { itemId: "minecraft:emerald", amount: 3, label: "エメラルド" },
            { itemId: "minecraft:bread", amount: 8, label: "パン" },
        ],
    },
    {
        id: "gather_oak_log",
        rank: "E",
        category: "gather",
        title: "修繕用の木材調達",
        client: "大工の親方",
        description: "酒場の屋根を直すためのオークの原木が足りない。",
        conditionText: "オークの原木を 16 個納品する",
        iconItemId: "minecraft:oak_log",
        targetCount: 16,
        targetItemId: "minecraft:oak_log",
        guildPoints: 20,
        rewards: [
            { itemId: "minecraft:emerald", amount: 2, label: "エメラルド" },
            { itemId: "minecraft:iron_axe", amount: 1, label: "鉄の斧" },
        ],
    },
    {
        id: "hunt_skeleton",
        rank: "D",
        category: "hunt",
        title: "骨弓兵の討伐依頼",
        client: "交易商",
        description: "街道沿いに現れるスケルトンを退治してくれ。",
        conditionText: "スケルトンを 5 体討伐する",
        iconItemId: "minecraft:bow",
        targetCount: 5,
        targetEntityId: "minecraft:skeleton",
        guildPoints: 35,
        rewards: [
            { itemId: "minecraft:emerald", amount: 5, label: "エメラルド" },
            { itemId: "minecraft:arrow", amount: 24, label: "矢" },
        ],
    },
    {
        id: "gather_iron",
        rank: "C",
        category: "gather",
        title: "鍛冶場への鉄納品",
        client: "鍛冶屋",
        description: "装備量産のため鉄インゴットをまとめて買い取る。",
        conditionText: "鉄インゴットを 12 個納品する",
        iconItemId: "minecraft:iron_ingot",
        targetCount: 12,
        targetItemId: "minecraft:iron_ingot",
        guildPoints: 50,
        rewards: [
            { itemId: "minecraft:diamond", amount: 2, label: "ダイヤモンド" },
            { itemId: "minecraft:experience_bottle", amount: 8, label: "エンチャントの瓶" },
        ],
    },
    {
        id: "explore_sky",
        rank: "C",
        category: "explore",
        title: "雲海の頂を望む",
        client: "地図職人",
        description: "高所からの地形調査のため Y=120 以上へ到達せよ。",
        conditionText: "高度 Y >= 120 で達成確認する",
        iconItemId: "minecraft:feather",
        targetCount: 1,
        exploreKind: "high_altitude",
        guildPoints: 45,
        rewards: [
            { itemId: "minecraft:emerald", amount: 6, label: "エメラルド" },
            { itemId: "minecraft:spyglass", amount: 1, label: "望遠鏡" },
        ],
    },
    {
        id: "hunt_creeper",
        rank: "B",
        category: "hunt",
        title: "緑の爆弾魔を止めろ",
        client: "ギルド受付嬢",
        description: "畑を荒らすクリーパーを安全に処理してほしい。",
        conditionText: "クリーパーを 3 体討伐する",
        iconItemId: "minecraft:gunpowder",
        targetCount: 3,
        targetEntityId: "minecraft:creeper",
        guildPoints: 70,
        rewards: [
            { itemId: "minecraft:diamond", amount: 3, label: "ダイヤモンド" },
            { itemId: "minecraft:golden_apple", amount: 1, label: "金のリンゴ" },
        ],
    },
    {
        id: "explore_deep",
        rank: "B",
        category: "explore",
        title: "深層岩帯の踏破調査",
        client: "鉱山組合",
        description: "深層岩が広がる地下深く（Y <= 0）を調査せよ。",
        conditionText: "高度 Y <= 0 で達成確認する",
        iconItemId: "minecraft:deepslate_diamond_ore",
        targetCount: 1,
        exploreKind: "deep_cave",
        guildPoints: 65,
        rewards: [
            { itemId: "minecraft:diamond", amount: 3, label: "ダイヤモンド" },
            { itemId: "minecraft:torch", amount: 32, label: "たいまつ" },
        ],
    },
    {
        id: "gather_gold",
        rank: "A",
        category: "gather",
        title: "王都献上用の金塊",
        client: "ギルドマスター",
        description: "祝典用の装飾に使う金インゴットを集めてくれ。",
        conditionText: "金インゴットを 10 個納品する",
        iconItemId: "minecraft:gold_ingot",
        targetCount: 10,
        targetItemId: "minecraft:gold_ingot",
        guildPoints: 90,
        rewards: [
            { itemId: "minecraft:golden_apple", amount: 3, label: "金のリンゴ" },
            { itemId: "minecraft:experience_bottle", amount: 16, label: "エンチャントの瓶" },
        ],
    },
    {
        id: "explore_nether",
        rank: "S",
        category: "explore",
        title: "紅蓮の異界・ネザー踏破",
        client: "大魔導士",
        description: "ネザーへ足を踏み入れ、その空間を記録してこい。",
        conditionText: "ネザーディメンションで達成確認する",
        iconItemId: "minecraft:blaze_powder",
        targetCount: 1,
        exploreKind: "nether",
        guildPoints: 150,
        rewards: [
            { itemId: "minecraft:netherite_scrap", amount: 1, label: "ネザライトの欠片" },
            { itemId: "minecraft:enchanted_golden_apple", amount: 1, label: "エンチャントされた金のリンゴ" },
        ],
    },
];
const QUEST_MAP = new Map(QUEST_LIST.map((q) => [q.id, q]));
// ============================================================================
// 状態管理・永続化
// ============================================================================
function defaultEntry() {
    return { status: "available", progress: 0, clearCount: 0 };
}
function loadPlayerQuestData(player) {
    const fallback = { guildPoints: 0, quests: {} };
    try {
        const raw = player.getDynamicProperty(QUEST_PROP_KEY);
        if (typeof raw !== "string" || raw.length === 0) {
            return fallback;
        }
        const parsed = JSON.parse(raw);
        const guildPoints = typeof parsed.guildPoints === "number" && Number.isFinite(parsed.guildPoints)
            ? Math.max(0, Math.floor(parsed.guildPoints))
            : 0;
        const quests = {};
        if (parsed.quests && typeof parsed.quests === "object") {
            for (const [id, val] of Object.entries(parsed.quests)) {
                if (!QUEST_MAP.has(id) || !val || typeof val !== "object") {
                    continue;
                }
                const entry = val;
                const status = entry.status === "active" || entry.status === "completed" ? entry.status : "available";
                const progress = typeof entry.progress === "number" && Number.isFinite(entry.progress)
                    ? Math.max(0, Math.floor(entry.progress))
                    : 0;
                const clearCount = typeof entry.clearCount === "number" && Number.isFinite(entry.clearCount)
                    ? Math.max(0, Math.floor(entry.clearCount))
                    : 0;
                quests[id] = { status, progress, clearCount };
            }
        }
        return { guildPoints, quests };
    }
    catch {
        return fallback;
    }
}
function savePlayerQuestData(player, data) {
    if (!player.isValid) {
        return;
    }
    try {
        player.setDynamicProperty(QUEST_PROP_KEY, JSON.stringify(data));
    }
    catch {
        // 例外は無視
    }
}
function getEntry(data, questId) {
    let entry = data.quests[questId];
    if (!entry) {
        entry = defaultEntry();
        data.quests[questId] = entry;
    }
    return entry;
}
function getGuildRankLabel(points) {
    if (points >= 300)
        return "§bミスリル";
    if (points >= 160)
        return "§6ゴールド";
    if (points >= 80)
        return "§fシルバー";
    if (points >= 30)
        return "§eブロンズ";
    return "§7見習い";
}
function playSoundSafe(player, soundId, pitch = 1.0, volume = 0.6) {
    try {
        player.playSound(soundId, { pitch, volume });
    }
    catch {
        // 無視
    }
}
/**
 * インベントリから指定アイテムを最大 `maxNeeded` 個消費して納品する。
 */
function deliverItemsFromInventory(player, itemId, maxNeeded) {
    const inv = player.getComponent("minecraft:inventory")?.container;
    if (!inv || maxNeeded <= 0) {
        return 0;
    }
    let delivered = 0;
    for (let i = 0; i < inv.size && delivered < maxNeeded; i++) {
        const item = inv.getItem(i);
        if (!item || item.typeId !== itemId) {
            continue;
        }
        const take = Math.min(item.amount, maxNeeded - delivered);
        if (take >= item.amount) {
            inv.setItem(i, undefined);
        }
        else {
            item.amount -= take;
            inv.setItem(i, item);
        }
        delivered += take;
    }
    return delivered;
}
/**
 * 探索クエストの達成条件を現在位置・ディメンションから判定する。
 */
function checkExploreCondition(player, kind) {
    if (kind === "high_altitude") {
        return player.location.y >= 120;
    }
    if (kind === "deep_cave") {
        return player.location.y <= 0;
    }
    if (kind === "nether") {
        return player.dimension.id === "minecraft:nether";
    }
    return false;
}
// ============================================================================
// ゲーム内イベント連動（討伐カウント）
// ============================================================================
let questEventsRegistered = false;
export function registerQuestBoardEvents() {
    if (questEventsRegistered) {
        return;
    }
    questEventsRegistered = true;
    world.afterEvents.entityDie.subscribe((event) => {
        const killer = event.damageSource.damagingEntity;
        if (!(killer instanceof Player) || !killer.isValid) {
            return;
        }
        const deadType = event.deadEntity.typeId;
        const data = loadPlayerQuestData(killer);
        let updated = false;
        for (const quest of QUEST_LIST) {
            if (quest.category !== "hunt" || quest.targetEntityId !== deadType) {
                continue;
            }
            const entry = getEntry(data, quest.id);
            if (entry.status !== "active" || entry.progress >= quest.targetCount) {
                continue;
            }
            entry.progress = Math.min(quest.targetCount, entry.progress + 1);
            updated = true;
            if (entry.progress >= quest.targetCount) {
                killer.sendMessage(`§a[クエスト達成] §e「${quest.title}」§fの条件を満たしました！クエストボードで報酬を受け取れます。`);
                playSoundSafe(killer, "random.levelup", 1.2, 0.7);
            }
            else {
                killer.sendMessage(`§b[クエスト進捗] §f${quest.title}: §e${entry.progress} / ${quest.targetCount}`);
            }
        }
        if (updated) {
            savePlayerQuestData(killer, data);
        }
    });
}
// ============================================================================
// UI 構築・オープン
// ============================================================================
export function openQuestBoardDemo(player) {
    registerQuestBoardEvents();
    const data = loadPlayerQuestData(player);
    let activeCategory = "all";
    let page = 0;
    let selectedQuestId = QUEST_LIST[0].id;
    const ui = new JucfContainer({
        size: 54,
        preset: "custom",
        titleSuffix: "quest",
    });
    // --- 背景ボード（スロット 0） ---
    ui.setBackground(SLOT_BG, {
        x: 26,
        y: 18,
        width: 412,
        height: 226,
        texturePath: TEX_BOARD_BG,
    });
    const getFilteredQuests = () => {
        if (activeCategory === "all") {
            return [...QUEST_LIST];
        }
        return QUEST_LIST.filter((q) => q.category === activeCategory);
    };
    // --- 上部：カテゴリタブ＆ギルドランクバッジ ---
    const renderHeader = () => {
        for (let i = 0; i < CATEGORY_TABS.length; i++) {
            const tab = CATEGORY_TABS[i];
            const isSelected = tab.id === activeCategory;
            ui.setElement(SLOT_TAB_START + i, {
                x: 38 + i * 54,
                y: 28,
                width: 50,
                height: 17,
                showItem: false,
                texturePath: isSelected ? TEX_TAB_ACTIVE : TEX_TAB_NORMAL,
                hideFrame: true,
                labelText: isSelected ? `§0§l${tab.label}` : `§f${tab.label}`,
                hoverText: `§eカテゴリ: ${tab.label}`,
                lore: [isSelected ? "§a現在表示中" : "§7クリックで絞り込み"],
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    if (activeCategory === tab.id) {
                        return;
                    }
                    activeCategory = tab.id;
                    page = 0;
                    const list = getFilteredQuests();
                    if (list.length > 0 && !list.some((q) => q.id === selectedQuestId)) {
                        selectedQuestId = list[0].id;
                    }
                    playSoundSafe(p, "random.click", 1.1, 0.55);
                    renderAll();
                },
            });
        }
        const completedCount = Object.values(data.quests).filter((e) => e.clearCount > 0).length;
        const rankLabel = getGuildRankLabel(data.guildPoints);
        ui.setElement(SLOT_GUILD_BADGE, {
            x: 256,
            y: 28,
            width: 148,
            height: 17,
            showItem: false,
            texturePath: TEX_BADGE_GUILD,
            hideFrame: true,
            disableClick: true,
            labelText: `${rankLabel} §7| §e${data.guildPoints}pt`,
            hoverText: `§6ギルドランク: ${rankLabel}`,
            lore: [
                `§7累計ギルドポイント: §e${data.guildPoints} pt`,
                `§7クリア済み依頼数: §a${completedCount} / ${QUEST_LIST.length}`,
            ],
        });
        // 右上：閉じる（×）ボタン
        ui.setElement(SLOT_CLOSE_BTN, {
            x: 408,
            y: 28,
            width: 18,
            height: 17,
            showItem: false,
            texturePath: TEX_BTN_ABANDON,
            hideFrame: true,
            labelText: "§f§l×",
            hoverText: "§c閉じる",
            lore: ["§7クリックでクエストボードを閉じます"],
            touchSingleTap: true,
            onClick: ({ player: p, ui: target }) => {
                playSoundSafe(p, "random.click", 0.9, 0.5);
                target.close(p);
            },
        });
    };
    // --- 左側：依頼書カード一覧＆ページ送り ---
    const renderQuestCards = () => {
        const filtered = getFilteredQuests();
        const totalPages = Math.max(1, Math.ceil(filtered.length / CARDS_PER_PAGE));
        if (page >= totalPages) {
            page = totalPages - 1;
        }
        const startIdx = page * CARDS_PER_PAGE;
        for (let i = 0; i < CARDS_PER_PAGE; i++) {
            const cardSlot = SLOT_CARD_START + i;
            const iconSlot = SLOT_CARD_ICON_START + i;
            const textSlot = SLOT_CARD_TEXT_START + i;
            const rankSlot = SLOT_CARD_RANK_START + i;
            const quest = filtered[startIdx + i];
            if (!quest) {
                ui.hideElement(cardSlot);
                ui.hideElement(iconSlot);
                ui.hideElement(textSlot);
                ui.hideElement(rankSlot);
                continue;
            }
            const entry = getEntry(data, quest.id);
            const isSelected = quest.id === selectedQuestId;
            const isReady = entry.status === "active" && entry.progress >= quest.targetCount;
            let cardTex = TEX_CARD_AVAILABLE;
            let statusBadge = "§8[未受注]";
            if (isSelected) {
                cardTex = TEX_CARD_SELECTED;
            }
            else if (isReady) {
                cardTex = TEX_CARD_READY;
            }
            else if (entry.status === "active") {
                cardTex = TEX_CARD_ACTIVE;
            }
            else if (entry.status === "completed") {
                cardTex = TEX_CARD_COMPLETED;
            }
            if (isReady)
                statusBadge = "§2§l[報告可!]";
            else if (entry.status === "active")
                statusBadge = `§1[受注 ${entry.progress}/${quest.targetCount}]`;
            else if (entry.status === "completed")
                statusBadge = "§8[完了済]";
            const col = i % 2;
            const row = Math.floor(i / 2);
            const cardX = 42 + col * 110;
            const cardY = 58 + row * 52;
            const shortTitle = quest.title.length > 10 ? `${quest.title.slice(0, 9)}…` : quest.title;
            // カード本体（背景＋クリック領域）
            ui.setElement(cardSlot, {
                x: cardX,
                y: cardY,
                width: 104,
                height: 48,
                showItem: false,
                texturePath: cardTex,
                hideFrame: true,
                hoverText: `${RANK_COLOR[quest.rank]}[${quest.rank}] §f${quest.title}`,
                lore: [
                    `§7依頼主: §f${quest.client}`,
                    `§7条件: §e${quest.conditionText}`,
                    `§7進捗: §b${entry.progress} / ${quest.targetCount}`,
                    "§aクリックで詳細を表示",
                ],
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    selectedQuestId = quest.id;
                    playSoundSafe(p, "item.book.page_turn", 1.1, 0.65);
                    renderQuestCards();
                    renderDetailPanel();
                },
            });
            // カード左上角（アイテムの上あたり）にクエストランクを左詰めで配置
            ui.setLabel(rankSlot, {
                x: cardX + 7,
                y: cardY + 5,
                width: 20,
                height: 11,
                hideFrame: true,
                hideHover: true,
                textAlign: "left",
                labelText: `${RANK_COLOR[quest.rank]}[${quest.rank}]`,
            });
            // カード左端に象徴アイテムアイコンを配置（テキスト領域と独立配置）
            ui.setElement(iconSlot, {
                itemId: quest.iconItemId,
                x: cardX + 6,
                y: cardY + 18,
                width: 16,
                height: 16,
                showItem: true,
                hideFrame: true,
                hideHover: true,
                disableClick: true,
            });
            // カード右側にタイトル＆状態テキストを配置（+6px 右・+4px 下へ微調整）
            ui.setLabel(textSlot, {
                x: cardX + 8,
                y: cardY + 17,
                width: 120,
                height: 30,
                hideFrame: true,
                hideHover: true,
                labelText: `§0${shortTitle}\n${statusBadge}`,
            });
        }
        // ページ送りボタン
        if (page > 0) {
            ui.setElement(SLOT_PAGE_PREV, {
                x: 42,
                y: 214,
                width: 48,
                height: 15,
                showItem: false,
                texturePath: TEX_BTN_PAGE,
                hideFrame: true,
                labelText: "§f< 前へ",
                hoverText: "§e前のページ",
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    page = Math.max(0, page - 1);
                    playSoundSafe(p, "item.book.page_turn", 0.95, 0.6);
                    renderQuestCards();
                },
            });
        }
        else {
            ui.hideElement(SLOT_PAGE_PREV);
        }
        if (page + 1 < totalPages) {
            ui.setElement(SLOT_PAGE_NEXT, {
                x: 208,
                y: 214,
                width: 48,
                height: 15,
                showItem: false,
                texturePath: TEX_BTN_PAGE,
                hideFrame: true,
                labelText: "§f次へ >",
                hoverText: "§e次のページ",
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    page = Math.min(totalPages - 1, page + 1);
                    playSoundSafe(p, "item.book.page_turn", 1.05, 0.6);
                    renderQuestCards();
                },
            });
        }
        else {
            ui.hideElement(SLOT_PAGE_NEXT);
        }
    };
    // --- 右側：依頼詳細パネル ---
    const renderDetailPanel = () => {
        const quest = QUEST_MAP.get(selectedQuestId) ?? QUEST_LIST[0];
        const entry = getEntry(data, quest.id);
        const isReady = entry.status === "active" && entry.progress >= quest.targetCount;
        // タイトル＆ランク（上仕切り線の上・左詰め x=280）
        ui.setLabel(SLOT_DETAIL_TITLE, {
            x: 280,
            y: 60,
            width: 120,
            height: 13,
            hideFrame: true,
            textAlign: "left",
            labelText: `${RANK_COLOR[quest.rank]}§l[${quest.rank}] §0${quest.title}`,
            hoverText: `${RANK_COLOR[quest.rank]}[${quest.rank}] §f${quest.title}`,
            lore: [`§7依頼主: §f${quest.client}`, `§7獲得ポイント: §e+${quest.guildPoints} pt`],
        });
        // 依頼主（タイトル下・上仕切り線のすぐ上・左詰め x=280）
        ui.setLabel(SLOT_DETAIL_CLIENT, {
            x: 280,
            y: 73,
            width: 136,
            height: 12,
            hideFrame: true,
            hideHover: true,
            textAlign: "left",
            labelText: `§8依頼主: ${quest.client}`,
        });
        // 依頼説明（上仕切り線のすぐ下・複数行折り返しのため中央揃え）
        ui.setLabel(SLOT_DETAIL_DESC, {
            x: 276,
            y: 89,
            width: 144,
            height: 23,
            hideFrame: true,
            labelText: `§0${quest.description}`,
            hoverText: "§e依頼内容",
            lore: [`§f${quest.description}`],
        });
        // 達成条件見出し（「目標:」を左詰め x=280 で配置）
        ui.setLabel(SLOT_DETAIL_COND_HEAD, {
            x: 280,
            y: 113,
            width: 136,
            height: 11,
            hideFrame: true,
            hideHover: true,
            textAlign: "left",
            labelText: "§4目標:",
        });
        // 達成条件本文（左詰め x=280 で配置）
        ui.setLabel(SLOT_DETAIL_COND, {
            x: 280,
            y: 124,
            width: 136,
            height: 12,
            hideFrame: true,
            textAlign: "left",
            labelText: `§0${quest.conditionText}`,
            hoverText: "§e目標",
            lore: [`§f${quest.conditionText}`],
        });
        const ratio = Math.max(0, Math.min(1, entry.progress / Math.max(1, quest.targetCount)));
        const pct = Math.round(ratio * 100);
        // 進捗テキスト（プログレスバーの上・左詰め x=280）
        ui.setLabel(SLOT_BAR_TEXT, {
            x: 280,
            y: 137,
            width: 136,
            height: 11,
            hideFrame: true,
            hideHover: true,
            textAlign: "left",
            labelText: `§8進捗: §0${entry.progress} / ${quest.targetCount} (${pct}％)`,
        });
        // 進捗バー（背景 + 伸縮本体）
        ui.setBackground(SLOT_BAR_BG, {
            x: 280,
            y: 149,
            width: 136,
            height: 9,
            texturePath: TEX_BAR_BG,
        });
        const fillW = Math.round(132 * ratio);
        if (fillW > 0) {
            ui.setBackground(SLOT_BAR_FILL, {
                x: 282,
                y: 151,
                width: fillW,
                height: 5,
                texturePath: ratio >= 1 ? TEX_BAR_GREEN : TEX_BAR_BLUE,
            });
        }
        else {
            ui.hideElement(SLOT_BAR_FILL);
        }
        // 報酬アイテム枠（下仕切り線の下・報酬ボックス内に左詰めで配置）
        for (let i = 0; i < 2; i++) {
            const slot = SLOT_REWARD_START + i;
            const reward = quest.rewards[i];
            if (!reward) {
                ui.hideElement(slot);
                continue;
            }
            ui.setElement(slot, {
                itemId: reward.itemId,
                amount: reward.amount,
                x: 284 + i * 23,
                y: 167,
                width: 19,
                height: 19,
                showItem: true,
                texturePath: TEX_REWARD_SLOT,
                hideFrame: true,
                disableClick: true,
                hoverText: `§e報酬: §f${reward.label} ×${reward.amount}`,
                lore: [`§7達成時にインベントリへ付与されます`],
            });
        }
        // メインアクションボタン（状態に応じて切替）
        if (entry.status === "available" || entry.status === "completed") {
            const isRetry = entry.status === "completed";
            ui.setElement(SLOT_ACTION_MAIN, {
                x: 280,
                y: 192,
                width: 136,
                height: 17,
                showItem: false,
                texturePath: TEX_BTN_ACCEPT,
                hideFrame: true,
                labelText: isRetry ? "§f§l再挑戦する" : "§f§l依頼を受注する",
                hoverText: isRetry ? "§aこの依頼に再挑戦" : "§a依頼を受注",
                lore: [isRetry ? `§7過去クリア回数: §e${entry.clearCount} 回` : "§7クリックして依頼を開始します"],
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    entry.status = "active";
                    entry.progress = 0;
                    savePlayerQuestData(p, data);
                    playSoundSafe(p, "random.orb", 1.2, 0.65);
                    p.sendMessage(`§a[クエスト受注] §e「${quest.title}」§fを受注しました！`);
                    renderAll();
                },
            });
            ui.hideElement(SLOT_ACTION_ABANDON);
            ui.hideElement(SLOT_ACTION_DEBUG);
            return;
        }
        if (isReady) {
            ui.setElement(SLOT_ACTION_MAIN, {
                x: 280,
                y: 192,
                width: 136,
                height: 17,
                showItem: false,
                texturePath: TEX_BTN_CLAIM,
                hideFrame: true,
                labelText: "§0§l★ 報酬を受け取る！",
                hoverText: "§6報酬を受け取る",
                lore: [
                    ...quest.rewards.map((r) => `§7・§f${r.label} §e×${r.amount}`),
                    `§7・ギルドポイント §e+${quest.guildPoints} pt`,
                ],
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    entry.status = "completed";
                    entry.clearCount += 1;
                    data.guildPoints += quest.guildPoints;
                    savePlayerQuestData(p, data);
                    for (const reward of quest.rewards) {
                        returnItemToPlayer(p, new ItemStack(reward.itemId, reward.amount));
                    }
                    playSoundSafe(p, "random.levelup", 1.15, 0.8);
                    p.sendMessage(`§6[クエスト完了] §e「${quest.title}」§fの報酬とギルドポイント §e+${quest.guildPoints}pt §fを獲得しました！`);
                    renderAll();
                },
            });
            ui.hideElement(SLOT_ACTION_ABANDON);
            ui.hideElement(SLOT_ACTION_DEBUG);
            return;
        }
        // 受注中（未達成）
        let mainLabel = "§f§l進捗を確認";
        let mainHover = "§b進捗確認";
        let mainLore = ["§7条件を満たすと報酬を受け取れます"];
        if (quest.category === "gather") {
            mainLabel = "§f§lアイテムを納品する";
            mainHover = "§bインベントリから納品";
            mainLore = [`§7手持ちの対象アイテムを納品して進捗を進めます`];
        }
        else if (quest.category === "explore") {
            mainLabel = "§f§l到達をチェックする";
            mainHover = "§b探索条件を判定";
            mainLore = [`§7現在地が条件を満たしているか確認します`];
        }
        ui.setElement(SLOT_ACTION_MAIN, {
            x: 280,
            y: 192,
            width: 136,
            height: 17,
            showItem: false,
            texturePath: TEX_BTN_DELIVER,
            hideFrame: true,
            labelText: mainLabel,
            hoverText: mainHover,
            lore: mainLore,
            touchSingleTap: true,
            onClick: ({ player: p }) => {
                if (quest.category === "gather" && quest.targetItemId) {
                    const remain = quest.targetCount - entry.progress;
                    const delivered = deliverItemsFromInventory(p, quest.targetItemId, remain);
                    if (delivered > 0) {
                        entry.progress = Math.min(quest.targetCount, entry.progress + delivered);
                        savePlayerQuestData(p, data);
                        playSoundSafe(p, "random.pop", 1.2, 0.7);
                        p.sendMessage(`§b[納品] §f${delivered} 個納品しました（${entry.progress}/${quest.targetCount}）`);
                        renderAll();
                    }
                    else {
                        playSoundSafe(p, "note.bass", 0.7, 0.5);
                        p.sendMessage("§c[クエスト] 納品対象のアイテムがインベントリにありません。");
                    }
                    return;
                }
                if (quest.category === "explore" && quest.exploreKind) {
                    if (checkExploreCondition(p, quest.exploreKind)) {
                        entry.progress = quest.targetCount;
                        savePlayerQuestData(p, data);
                        playSoundSafe(p, "random.levelup", 1.2, 0.7);
                        p.sendMessage(`§a[クエスト達成] §e「${quest.title}」§fの探索条件を達成しました！`);
                        renderAll();
                    }
                    else {
                        playSoundSafe(p, "note.bass", 0.7, 0.5);
                        p.sendMessage(`§e[クエスト] まだ探索条件（${quest.conditionText}）を満たしていません。`);
                    }
                    return;
                }
                playSoundSafe(p, "random.click", 1.0, 0.5);
                p.sendMessage(`§b[クエスト進捗] §f${quest.title}: §e${entry.progress} / ${quest.targetCount}`);
            },
        });
        // サブボタン左：破棄
        ui.setElement(SLOT_ACTION_ABANDON, {
            x: 280,
            y: 211,
            width: 65,
            height: 14,
            showItem: false,
            texturePath: TEX_BTN_ABANDON,
            hideFrame: true,
            labelText: "§f破棄する",
            hoverText: "§c依頼を破棄",
            lore: ["§7現在の進捗をリセットして未受注に戻します"],
            touchSingleTap: true,
            onClick: ({ player: p }) => {
                entry.status = "available";
                entry.progress = 0;
                savePlayerQuestData(p, data);
                playSoundSafe(p, "random.fizz", 1.0, 0.5);
                p.sendMessage(`§7[クエスト] 「${quest.title}」を破棄しました。`);
                renderAll();
            },
        });
        // サブボタン右：デモ用進捗 +1
        ui.setElement(SLOT_ACTION_DEBUG, {
            x: 351,
            y: 211,
            width: 65,
            height: 14,
            showItem: false,
            texturePath: TEX_BTN_DEBUG,
            hideFrame: true,
            labelText: "§f+1 進捗",
            hoverText: "§dテスト用: 進捗を +1",
            lore: ["§7UI 動作確認用に進捗を 1 進めます"],
            touchSingleTap: true,
            onClick: ({ player: p }) => {
                entry.progress = Math.min(quest.targetCount, entry.progress + 1);
                savePlayerQuestData(p, data);
                playSoundSafe(p, entry.progress >= quest.targetCount ? "random.levelup" : "random.orb", 1.25, 0.6);
                renderAll();
            },
        });
    };
    const renderAll = () => {
        renderHeader();
        renderQuestCards();
        renderDetailPanel();
    };
    renderAll();
    ui.fillUnusedSlots();
    ui.open(player);
}
