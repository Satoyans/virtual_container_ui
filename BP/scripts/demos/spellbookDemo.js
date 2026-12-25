/**
 * @file spellbookDemo.ts
 * @description
 * Ars Nouveau 風のスペルブック UI（`/vcui:spellbook`）。
 *
 * - 左側タブは本アイコンのみ（背景テクスチャに統合）
 * - 右側 1〜10 タブでプリセット切替（選択中ピンク強調）
 * - 解放済みグリフは明るく、未解放グリフは薄く表示
 * - グリフクリックで最下行（最大 10 枠）へ左から順に追加
 * - 最下行の選択済みグリフをクリックで解除し、右側の要素を左詰め
 * - 左下の名前入力欄・右上の検索欄は `@minecraft/server-ui` の `ModalFormData` と連携し、
 *   入力後にスペルブック画面へ自動で戻って反映する
 */
import { system } from "@minecraft/server";
import { FormCancelationReason, ModalFormData } from "@minecraft/server-ui";
import { JucfContainer } from "../VCUI/index";
// ============================================================================
// 定数・型定義
// ============================================================================
const SPELLBOOK_PROP_KEY = "VCUI:ars_spellbook_v1";
const PRESET_COUNT = 10;
const MAX_SPELL_SLOTS = 10;
const MAX_NAME_LENGTH = 16;
const TEX_BASE = "textures/VCUI/ars";
const TEX_BOOK_BG = `${TEX_BASE}/book_bg`;
const TEX_TAB_PURPLE = `${TEX_BASE}/tab_purple`;
const TEX_TAB_PINK = `${TEX_BASE}/tab_pink`;
const TEX_BTN_NAME = `${TEX_BASE}/btn_name`;
const TEX_BTN_CLEAR = `${TEX_BASE}/btn_clear`;
const TEX_BTN_CREATE = `${TEX_BASE}/btn_create`;
const TEX_BTN_SEARCH = `${TEX_BASE}/btn_search`;
// キャンバス座標（465x262 基準）
const BOOK_X = 68;
const BOOK_Y = 20;
const BOOK_W = 328;
const BOOK_H = 222;
// スロット割り当て（合計 53 スロット: 0..52 / 53 は空き予備）
const SLOT_BG = 0;
const SLOT_PRESET_START = 1; // 1..10 (10)
const SLOT_SPELL_START = 11; // 11..20 (10)
const SLOT_NAME_BTN = 21;
const SLOT_CLEAR_BTN = 22;
const SLOT_CREATE_BTN = 23;
const SLOT_SEARCH_BTN = 24;
const SLOT_GLYPH_START = 25; // 25..52 (28: フォーム4 + エフェクト18 + オーグメント6)
const CATEGORY_META = {
    form: { label: "フォーム", color: "§d" },
    effect: { label: "エフェクト", color: "§b" },
    augment: { label: "オーグメント", color: "§e" },
};
/**
 * 参考サイト（Ars Nouveau 解説）準拠のグリフ定義（計 28 種）。
 * 54 スロット上限内に収めるため、フォーム 4 + エフェクト 18 + オーグメント 6 の構成としている。
 */
const GLYPH_LIST = [
    // --- フォーム (4) ---
    {
        id: "self",
        name: "自己",
        enName: "Self",
        category: "form",
        unlocked: true,
        description: "自分自身を対象に魔法を発動する",
        manaCost: 10,
    },
    {
        id: "touch",
        name: "接触",
        enName: "Touch",
        category: "form",
        unlocked: true,
        description: "触れたブロックやモブを対象に発動する",
        manaCost: 5,
    },
    {
        id: "projectile",
        name: "投射物",
        enName: "Projectile",
        category: "form",
        unlocked: true,
        description: "視線の先へ魔弾を飛ばして発動する",
        manaCost: 10,
    },
    {
        id: "underfoot",
        name: "足元",
        enName: "Underfoot",
        category: "form",
        unlocked: false,
        description: "自分の足元にあるブロックを対象にする",
        manaCost: 5,
    },
    // --- エフェクト (18) ---
    {
        id: "break",
        name: "破壊",
        enName: "Break",
        category: "effect",
        unlocked: true,
        description: "対象のブロックを採掘・破壊する",
        manaCost: 10,
    },
    {
        id: "harm",
        name: "攻撃",
        enName: "Harm",
        category: "effect",
        unlocked: true,
        description: "対象に魔法ダメージを与える",
        manaCost: 15,
    },
    {
        id: "ignite",
        name: "着火",
        enName: "Ignite",
        category: "effect",
        unlocked: true,
        description: "モブやブロックに火を付ける",
        manaCost: 15,
    },
    {
        id: "freeze",
        name: "凍結",
        enName: "Freeze",
        category: "effect",
        unlocked: true,
        description: "水を凍らせ、モブの移動速度を下げる",
        manaCost: 15,
    },
    {
        id: "harvest",
        name: "収穫",
        enName: "Harvest",
        category: "effect",
        unlocked: true,
        description: "成長した作物を収穫して植え直す",
        manaCost: 10,
    },
    {
        id: "light",
        name: "魔法の光",
        enName: "Light",
        category: "effect",
        unlocked: true,
        description: "光源を設置、または対象を発光させる",
        manaCost: 25,
    },
    {
        id: "heal",
        name: "治癒",
        enName: "Heal",
        category: "effect",
        unlocked: true,
        description: "対象の体力を回復する",
        manaCost: 50,
    },
    {
        id: "leap",
        name: "跳躍",
        enName: "Leap",
        category: "effect",
        unlocked: true,
        description: "向いている方向へ大きく跳び上がる",
        manaCost: 25,
    },
    {
        id: "launch",
        name: "打ち上げ",
        enName: "Launch",
        category: "effect",
        unlocked: true,
        description: "対象を真上へ高く打ち上げる",
        manaCost: 30,
    },
    {
        id: "pull",
        name: "引き寄せ",
        enName: "Pull",
        category: "effect",
        unlocked: true,
        description: "対象やアイテムを自分側へ引き寄せる",
        manaCost: 15,
    },
    {
        id: "gust",
        name: "突風",
        enName: "Gust",
        category: "effect",
        unlocked: true,
        description: "強い風で対象を後方へ吹き飛ばす",
        manaCost: 15,
    },
    {
        id: "place_block",
        name: "ブロック設置",
        enName: "Place Block",
        category: "effect",
        unlocked: true,
        description: "所持しているブロックを対象位置へ置く",
        manaCost: 10,
    },
    {
        id: "interact",
        name: "干渉",
        enName: "Interact",
        category: "effect",
        unlocked: true,
        description: "対象のブロックやモブを右クリック操作する",
        manaCost: 10,
    },
    {
        id: "craft",
        name: "作業台",
        enName: "Craft",
        category: "effect",
        unlocked: true,
        description: "その場でクラフト画面を開く",
        manaCost: 50,
    },
    {
        id: "snare",
        name: "拘束",
        enName: "Snare",
        category: "effect",
        unlocked: false,
        description: "対象の動きを一時的に封じる",
        manaCost: 80,
    },
    {
        id: "evaporate",
        name: "蒸発",
        enName: "Evaporate",
        category: "effect",
        unlocked: false,
        description: "周囲の水や液体を蒸発させる",
        manaCost: 50,
    },
    {
        id: "explosion",
        name: "爆発",
        enName: "Explosion",
        category: "effect",
        unlocked: false,
        description: "対象地点に爆発を起こす",
        manaCost: 200,
    },
    {
        id: "lightning",
        name: "落雷",
        enName: "Lightning",
        category: "effect",
        unlocked: false,
        description: "対象地点に雷を落とす",
        manaCost: 100,
    },
    // --- オーグメント / 増強 (6) ---
    {
        id: "amplify",
        name: "出力増強",
        enName: "Amplify",
        category: "augment",
        unlocked: true,
        description: "直前のエフェクトの威力・効果量を上げる",
        manaCost: 50,
    },
    {
        id: "aoe",
        name: "範囲拡大",
        enName: "AOE",
        category: "augment",
        unlocked: true,
        description: "直前のエフェクトの効果範囲を広げる",
        manaCost: 35,
    },
    {
        id: "extend_time",
        name: "時間延長",
        enName: "Extend Time",
        category: "augment",
        unlocked: true,
        description: "直前のエフェクトの持続時間を延ばす",
        manaCost: 10,
    },
    {
        id: "pierce",
        name: "貫通",
        enName: "Pierce",
        category: "augment",
        unlocked: true,
        description: "投射物や採掘の貫通回数を増やす",
        manaCost: 40,
    },
    {
        id: "accelerate",
        name: "加速",
        enName: "Accelerate",
        category: "augment",
        unlocked: false,
        description: "投射物の飛翔速度を上げる",
        manaCost: 10,
    },
    {
        id: "extract",
        name: "シルクタッチ",
        enName: "Extract",
        category: "augment",
        unlocked: false,
        description: "破壊時にブロックをそのまま回収する",
        manaCost: 80,
    },
];
const GLYPH_MAP = new Map(GLYPH_LIST.map((g) => [g.id, g]));
// ============================================================================
// 状態管理・永続化
// ============================================================================
function createDefaultPresets() {
    const presets = [];
    for (let i = 0; i < PRESET_COUNT; i++) {
        if (i === 0) {
            presets.push({
                name: "破壊",
                glyphs: ["touch", "break"],
            });
        }
        else if (i === 1) {
            presets.push({
                name: "火球",
                glyphs: ["projectile", "ignite", "amplify"],
            });
        }
        else {
            presets.push({
                name: `スペル ${i + 1}`,
                glyphs: [],
            });
        }
    }
    return presets;
}
function loadSpellbookState(player) {
    const fallback = {
        activePreset: 0,
        presets: createDefaultPresets(),
        searchQuery: "",
    };
    try {
        const raw = player.getDynamicProperty(SPELLBOOK_PROP_KEY);
        if (typeof raw !== "string" || raw.length === 0) {
            return fallback;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.presets)) {
            return fallback;
        }
        const presets = createDefaultPresets();
        for (let i = 0; i < PRESET_COUNT; i++) {
            const entry = parsed.presets[i];
            if (!entry || typeof entry !== "object") {
                continue;
            }
            const name = typeof entry.name === "string" && entry.name.trim().length > 0
                ? entry.name.trim().slice(0, MAX_NAME_LENGTH)
                : presets[i].name;
            const glyphs = Array.isArray(entry.glyphs)
                ? entry.glyphs
                    .filter((id) => typeof id === "string" && GLYPH_MAP.has(id))
                    .slice(0, MAX_SPELL_SLOTS)
                : [];
            presets[i] = { name, glyphs };
        }
        const activePreset = typeof parsed.activePreset === "number" &&
            Number.isInteger(parsed.activePreset) &&
            parsed.activePreset >= 0 &&
            parsed.activePreset < PRESET_COUNT
            ? parsed.activePreset
            : 0;
        return { activePreset, presets, searchQuery: "" };
    }
    catch {
        return fallback;
    }
}
function saveSpellbookState(player, state) {
    if (!player.isValid) {
        return;
    }
    try {
        player.setDynamicProperty(SPELLBOOK_PROP_KEY, JSON.stringify({
            activePreset: state.activePreset,
            presets: state.presets,
        }));
    }
    catch {
        // 保存サイズ超過等の例外は無視
    }
}
function glyphTexturePath(glyph, forceUnlocked = false) {
    return glyph.unlocked || forceUnlocked
        ? `${TEX_BASE}/g_${glyph.id}`
        : `${TEX_BASE}/g_${glyph.id}_locked`;
}
function matchesSearch(glyph, query) {
    const q = query.trim().toLowerCase();
    if (q.length === 0) {
        return true;
    }
    const catLabel = CATEGORY_META[glyph.category].label.toLowerCase();
    return (glyph.name.toLowerCase().includes(q) ||
        glyph.enName.toLowerCase().includes(q) ||
        glyph.id.toLowerCase().includes(q) ||
        catLabel.includes(q));
}
function calcTotalMana(glyphIds) {
    let total = 0;
    for (const id of glyphIds) {
        const def = GLYPH_MAP.get(id);
        if (def) {
            total += def.manaCost;
        }
    }
    return total;
}
function formatGlyphSequence(glyphIds) {
    if (glyphIds.length === 0) {
        return "§8（未設定）";
    }
    return glyphIds
        .map((id) => {
        const def = GLYPH_MAP.get(id);
        if (!def) {
            return id;
        }
        return `${CATEGORY_META[def.category].color}${def.name}`;
    })
        .join(" §7→ ");
}
function playSoundSafe(player, soundId, pitch = 1.0, volume = 0.6) {
    try {
        player.playSound(soundId, { pitch, volume });
    }
    catch {
        // サウンド再生失敗は無視
    }
}
/**
 * コンテナを閉じた直後の `UserBusy` を回避しつつ `ModalFormData` を表示する。
 */
function showModalWithRetry(player, form, onDone, attempt = 0) {
    system.runTimeout(() => {
        if (!player.isValid) {
            return;
        }
        form
            .show(player)
            .then((res) => {
            if (res.canceled && res.cancelationReason === FormCancelationReason.UserBusy) {
                if (attempt < 6) {
                    showModalWithRetry(player, form, onDone, attempt + 1);
                }
                else {
                    onDone(undefined);
                }
                return;
            }
            if (res.canceled) {
                onDone(undefined);
                return;
            }
            const raw = res.formValues?.[0];
            onDone(typeof raw === "string" ? raw : "");
        })
            .catch(() => {
            onDone(undefined);
        });
    }, attempt === 0 ? 3 : 4);
}
// ============================================================================
// グリフ配置座標の計算
// ============================================================================
function getGlyphPosition(indexInList) {
    // 0..3: フォーム（左ページ上段 4列x1行）
    if (indexInList < 4) {
        return {
            x: 102 + indexInList * 20,
            y: 60,
        };
    }
    // 4..21: エフェクト（左ページ中段 6列x3行）
    if (indexInList < 22) {
        const local = indexInList - 4;
        const col = local % 6;
        const row = Math.floor(local / 6);
        return {
            x: 102 + col * 20,
            y: 98 + row * 20,
        };
    }
    // 22..27: オーグメント（右ページ上段 6列x1行）
    const local = indexInList - 22;
    return {
        x: 244 + local * 20,
        y: 60,
    };
}
function getSelectedSpellPosition(spellIndex) {
    // 左ページ下 5 枠 (0..4) / 右ページ下 5 枠 (5..9)
    if (spellIndex < 5) {
        return {
            x: 102 + spellIndex * 24,
            y: 186,
        };
    }
    return {
        x: 244 + (spellIndex - 5) * 24,
        y: 186,
    };
}
// ============================================================================
// UI 構築・オープン
// ============================================================================
function openSpellbookWithState(player, state) {
    const ui = new JucfContainer({
        size: 54,
        preset: "custom",
        titleSuffix: "spellbook",
    });
    const currentPreset = () => state.presets[state.activePreset];
    // --- 背景（スロット 0） ---
    ui.setBackground(SLOT_BG, {
        x: BOOK_X,
        y: BOOK_Y,
        width: BOOK_W,
        height: BOOK_H,
        texturePath: TEX_BOOK_BG,
    });
    // --- 右側プリセットタブ 1..10（スロット 1..10） ---
    const renderPresetTabs = () => {
        for (let i = 0; i < PRESET_COUNT; i++) {
            const preset = state.presets[i];
            const isSelected = i === state.activePreset;
            ui.setElement(SLOT_PRESET_START + i, {
                x: 376,
                y: 36 + i * 16,
                width: 20,
                height: 15,
                showItem: false,
                texturePath: isSelected ? TEX_TAB_PINK : TEX_TAB_PURPLE,
                hideFrame: true,
                labelText: isSelected ? `§f§l${i + 1}` : `§f${i + 1}`,
                hoverText: `${isSelected ? "§d★ " : "§7"}プリセット ${i + 1}: §f${preset.name}`,
                lore: [
                    `§7構成: ${formatGlyphSequence(preset.glyphs)}`,
                    `§7消費マナ目安: §b${calcTotalMana(preset.glyphs)}`,
                    isSelected ? "§d現在選択中" : "§aクリックで切り替え",
                ],
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    if (state.activePreset === i) {
                        return;
                    }
                    state.activePreset = i;
                    playSoundSafe(p, "item.book.page_turn", 1.05, 0.7);
                    renderPresetTabs();
                    renderSelectedSpellRow();
                    renderBottomControls();
                },
            });
        }
    };
    // --- ページ下段：選択済みスペル行（スロット 11..20） ---
    const renderSelectedSpellRow = () => {
        const glyphs = currentPreset().glyphs;
        for (let i = 0; i < MAX_SPELL_SLOTS; i++) {
            const slot = SLOT_SPELL_START + i;
            const glyphId = glyphs[i];
            if (!glyphId) {
                ui.hideElement(slot);
                continue;
            }
            const def = GLYPH_MAP.get(glyphId);
            if (!def) {
                ui.hideElement(slot);
                continue;
            }
            const pos = getSelectedSpellPosition(i);
            const cat = CATEGORY_META[def.category];
            ui.setElement(slot, {
                x: pos.x,
                y: pos.y,
                width: 20,
                height: 20,
                showItem: false,
                texturePath: glyphTexturePath(def, true),
                hideFrame: true,
                hoverText: `${cat.color}${def.name} §8(${def.enName})`,
                lore: [
                    `§7スロット #${i + 1} / ${cat.color}${cat.label}`,
                    `§7${def.description}`,
                    "§cクリックで解除（右の要素を左詰め）",
                ],
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    const list = currentPreset().glyphs;
                    if (i >= list.length) {
                        return;
                    }
                    // 選択解除し、右側を左詰め（Array.prototype.splice）
                    list.splice(i, 1);
                    playSoundSafe(p, "random.click", 0.85, 0.55);
                    renderSelectedSpellRow();
                    renderPresetTabs();
                },
            });
        }
    };
    // --- 下部ボタン（名前入力・初期化・作成）および右上検索ボタン ---
    const renderBottomControls = () => {
        const preset = currentPreset();
        const displayName = preset.name.length > 0 ? preset.name : "名称未設定";
        // 左下：名前インプット（ModalFormData 連携）
        ui.setElement(SLOT_NAME_BTN, {
            x: 98,
            y: 224,
            width: 122,
            height: 18,
            showItem: false,
            texturePath: TEX_BTN_NAME,
            hideFrame: true,
            labelText: `   §8${displayName}`,
            hoverText: `§eスペル名: §f${displayName}`,
            lore: [
                "§7クリックで名前入力フォームを開きます",
                "§8入力確定後、スペルブック画面へ自動で戻ります",
            ],
            touchSingleTap: true,
            onClick: ({ player: p }) => {
                playSoundSafe(p, "random.click", 1.1, 0.6);
                ui.close(p);
                const form = new ModalFormData()
                    .title(`プリセット ${state.activePreset + 1} のスペル名`)
                    .textField("スペル名を入力してください", "例: 破壊", {
                    defaultValue: preset.name,
                })
                    .submitButton("決定");
                showModalWithRetry(p, form, (value) => {
                    if (value !== undefined) {
                        const trimmed = value.trim().slice(0, MAX_NAME_LENGTH);
                        if (trimmed.length > 0) {
                            preset.name = trimmed;
                        }
                    }
                    if (p.isValid) {
                        openSpellbookWithState(p, state);
                    }
                });
            },
        });
        // 下部：「初期化」ボタン
        ui.setElement(SLOT_CLEAR_BTN, {
            x: 244,
            y: 224,
            width: 56,
            height: 18,
            showItem: false,
            texturePath: TEX_BTN_CLEAR,
            hideFrame: true,
            labelText: "  §8初期化",
            hoverText: "§c初期化",
            lore: ["§7現在選択中のスペル構成をすべて解除します"],
            touchSingleTap: true,
            onClick: ({ player: p }) => {
                if (preset.glyphs.length === 0) {
                    playSoundSafe(p, "note.bass", 0.7, 0.4);
                    return;
                }
                preset.glyphs = [];
                playSoundSafe(p, "random.fizz", 1.2, 0.5);
                renderSelectedSpellRow();
                renderPresetTabs();
            },
        });
        // 下部：「作成」ボタン
        ui.setElement(SLOT_CREATE_BTN, {
            x: 306,
            y: 224,
            width: 56,
            height: 18,
            showItem: false,
            texturePath: TEX_BTN_CREATE,
            hideFrame: true,
            labelText: "  §8作成",
            hoverText: "§a作成（プリセットへ保存）",
            lore: [
                `§7保存先: §dプリセット ${state.activePreset + 1}`,
                `§7名前: §f${displayName}`,
                `§7消費マナ目安: §b${calcTotalMana(preset.glyphs)}`,
            ],
            touchSingleTap: true,
            onClick: ({ player: p }) => {
                saveSpellbookState(p, state);
                playSoundSafe(p, "random.levelup", 1.25, 0.65);
                p.sendMessage(`§d[スペルブック] §fプリセット ${state.activePreset + 1}「§e${displayName}§f」を作成しました: ${formatGlyphSequence(preset.glyphs)}`);
                renderPresetTabs();
            },
        });
    };
    // --- 右上：「検索」ボタン（ModalFormData 連携） ---
    const renderSearchButton = () => {
        const q = state.searchQuery.trim();
        const label = q.length > 0 ? `  §5${q.slice(0, 7)}` : "  §8検索";
        ui.setElement(SLOT_SEARCH_BTN, {
            x: 294,
            y: 16,
            width: 74,
            height: 16,
            showItem: false,
            texturePath: TEX_BTN_SEARCH,
            hideFrame: true,
            labelText: label,
            hoverText: q.length > 0 ? `§e検索中: §f${q}` : "§eグリフ検索",
            lore: [
                "§7クリックで検索フォームを開きます",
                "§8空欄で確定すると検索を解除します",
            ],
            touchSingleTap: true,
            onClick: ({ player: p }) => {
                playSoundSafe(p, "random.click", 1.1, 0.6);
                ui.close(p);
                const form = new ModalFormData()
                    .title("グリフ検索")
                    .textField("グリフ名・英語名・カテゴリで絞り込み", "例: 破壊 / break / フォーム", {
                    defaultValue: state.searchQuery,
                })
                    .submitButton("検索");
                showModalWithRetry(p, form, (value) => {
                    if (value !== undefined) {
                        state.searchQuery = value.trim();
                    }
                    if (p.isValid) {
                        openSpellbookWithState(p, state);
                    }
                });
            },
        });
    };
    // --- グリフ一覧（スロット 25..52） ---
    const renderGlyphCatalog = () => {
        for (let i = 0; i < GLYPH_LIST.length; i++) {
            const def = GLYPH_LIST[i];
            const slot = SLOT_GLYPH_START + i;
            if (!matchesSearch(def, state.searchQuery)) {
                ui.hideElement(slot);
                continue;
            }
            const pos = getGlyphPosition(i);
            const cat = CATEGORY_META[def.category];
            ui.setElement(slot, {
                x: pos.x,
                y: pos.y,
                width: 18,
                height: 18,
                showItem: false,
                texturePath: glyphTexturePath(def),
                hideFrame: true,
                hoverText: def.unlocked
                    ? `${cat.color}${def.name} §8(${def.enName})`
                    : `§8${def.name} (${def.enName}) §c[未解放]`,
                lore: def.unlocked
                    ? [
                        `§7分類: ${cat.color}${cat.label} §8/ §bマナ ${def.manaCost}`,
                        `§f${def.description}`,
                        "§aクリックで下段へ追加",
                    ]
                    : [
                        `§7分類: ${cat.color}${cat.label} §8/ §7マナ ${def.manaCost}`,
                        `§8${def.description}`,
                        "§cこのグリフはまだ解放されていません",
                    ],
                touchSingleTap: true,
                onClick: ({ player: p }) => {
                    if (!def.unlocked) {
                        playSoundSafe(p, "note.bass", 0.65, 0.5);
                        return;
                    }
                    const list = currentPreset().glyphs;
                    if (list.length >= MAX_SPELL_SLOTS) {
                        playSoundSafe(p, "note.bass", 0.75, 0.5);
                        p.sendMessage("§c[スペルブック] スペル枠（最大 10）が満杯です。");
                        return;
                    }
                    list.push(def.id);
                    playSoundSafe(p, "random.orb", 1.35, 0.5);
                    renderSelectedSpellRow();
                    renderPresetTabs();
                },
            });
        }
    };
    renderPresetTabs();
    renderSelectedSpellRow();
    renderBottomControls();
    renderSearchButton();
    renderGlyphCatalog();
    ui.fillUnusedSlots();
    ui.open(player);
}
/**
 * Ars Nouveau 風スペルブック UI（`/vcui:spellbook`）を開く。
 */
export function openSpellbookDemo(player) {
    const state = loadSpellbookState(player);
    openSpellbookWithState(player, state);
}
