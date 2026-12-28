/**
 * @file loadingDemo.ts
 * @description
 * 白シルエットの村人とゾンビの追いかけアニメーション＋1 文字ずつ跳ねる「ローディング中...」を
 * 表示するローディング画面 UI（`/vcui:loading [seconds]`）。
 */
import { system } from "@minecraft/server";
import { JucfContainer } from "../VCUI/index";
const TEX_BASE = "textures/VCUI/loading";
const TEX_BG_DARK = `${TEX_BASE}/bg_dark`;
const TEX_VILLAGER_STAND = `${TEX_BASE}/villager_stand`;
const TEX_VILLAGER_STEP = `${TEX_BASE}/villager_step`;
const TEX_ZOMBIE_STAND = `${TEX_BASE}/zombie_stand`;
const TEX_ZOMBIE_STEP = `${TEX_BASE}/zombie_step`;
// スロット割り当て（計 14 スロット）
const SLOT_BG = 0;
const SLOT_VILLAGER = 1;
const SLOT_ZOMBIE = 2;
const SLOT_CHAR_START = 3; // 3..12 (10文字)
const SLOT_CLOSE_BTN = 13;
// 村人＆ゾンビの走行パラメータ（一番下の全幅を右から左へ移動）
const CHAR_SPRITE_W = 24;
const CHAR_SPRITE_H = 32;
const RUN_BASE_Y = 204;
const RUN_START_X = 472;
const RUN_END_X = -32;
const ZOMBIE_FOLLOW_GAP = 46;
const RUN_STEP_PX = 7;
const RUN_TICK_INTERVAL = 4; // 4 tick (0.2s) ごとに歩幅切替＆移動
// 「ローディング中...」パラメータ（村人＆ゾンビのすぐ上の右側）
const LOADING_CHARS = ["ロ", "ー", "デ", "ィ", "ン", "グ", "中", ".", ".", "."];
const LOADING_CHAR_XS = [354, 364, 374, 384, 394, 404, 414, 424, 429, 434];
const LOADING_BASE_Y = 182;
const LOADING_JUMP_OFFSET_Y = -6;
const WAVE_PAUSE_STEPS = 4;
const WAVE_TICK_INTERVAL = 3; // 3 tick (0.15s) ごとに次の文字へ跳ね移動
function playSoundSafe(player, soundId, pitch = 1.0, volume = 0.5) {
    try {
        player.playSound(soundId, { pitch, volume });
    }
    catch {
        // 無視
    }
}
/**
 * ローディング画面（`/vcui:loading [seconds]`）を開く。
 *
 * @param player 対象プレイヤー。
 * @param durationSeconds 正の数を指定するとその秒数後に自動で閉じて完了通知を出す。省略時はループ再生。
 */
export function openLoadingDemo(player, durationSeconds) {
    let animIntervalId;
    let autoCloseTimeoutId;
    const stopTimers = () => {
        if (animIntervalId !== undefined) {
            system.clearRun(animIntervalId);
            animIntervalId = undefined;
        }
        if (autoCloseTimeoutId !== undefined) {
            system.clearRun(autoCloseTimeoutId);
            autoCloseTimeoutId = undefined;
        }
    };
    const ui = new JucfContainer({
        size: 54,
        preset: "custom",
        titleSuffix: "loading",
        onClose: () => {
            stopTimers();
        },
    });
    // 画面全体（キャンバス外含む）を暗灰〜黒 1 色で塗りつぶし
    ui.setBackground(SLOT_BG, {
        x: -240,
        y: -140,
        width: 945,
        height: 542,
        texturePath: TEX_BG_DARK,
    });
    let villagerX = RUN_START_X;
    let runStep = 0;
    const renderRunners = () => {
        // 直立（少し高い） <-> 開脚（少し低い）を交互に切り替えて歩行感を出す
        const villagerStepping = runStep % 2 === 1;
        const zombieStepping = !villagerStepping; // 村人と半拍ずらして追いかける動きに
        const zombieX = villagerX + ZOMBIE_FOLLOW_GAP;
        ui.setBackground(SLOT_VILLAGER, {
            x: villagerX,
            y: villagerStepping ? RUN_BASE_Y + 1 : RUN_BASE_Y,
            width: CHAR_SPRITE_W,
            height: CHAR_SPRITE_H,
            texturePath: villagerStepping ? TEX_VILLAGER_STEP : TEX_VILLAGER_STAND,
        });
        ui.setBackground(SLOT_ZOMBIE, {
            x: zombieX,
            y: zombieStepping ? RUN_BASE_Y + 1 : RUN_BASE_Y,
            width: CHAR_SPRITE_W,
            height: CHAR_SPRITE_H,
            texturePath: zombieStepping ? TEX_ZOMBIE_STEP : TEX_ZOMBIE_STAND,
        });
    };
    const renderLoadingChar = (index, jumped) => {
        ui.setLabel(SLOT_CHAR_START + index, {
            x: LOADING_CHAR_XS[index],
            y: jumped ? LOADING_BASE_Y + LOADING_JUMP_OFFSET_Y : LOADING_BASE_Y,
            width: 18,
            height: 14,
            hideFrame: true,
            hideHover: true,
            labelText: `§f${LOADING_CHARS[index]}`,
        });
    };
    renderRunners();
    for (let i = 0; i < LOADING_CHARS.length; i++) {
        renderLoadingChar(i, false);
    }
    // 右上の目立たない閉じるボタン
    ui.setElement(SLOT_CLOSE_BTN, {
        x: 444,
        y: 24,
        width: 14,
        height: 14,
        showItem: false,
        hideFrame: true,
        labelText: "§8×",
        hoverText: "§7閉じる",
        touchSingleTap: true,
        onClick: ({ player: p, ui: target }) => {
            stopTimers();
            target.close(p);
        },
    });
    ui.fillUnusedSlots();
    ui.open(player);
    // アニメーションループ（1 tick ごとにカウントし、歩幅切替と文字ウェーブを独立リズムで更新）
    let tickCount = 0;
    let waveIndex = -1;
    const waveCycle = LOADING_CHARS.length + WAVE_PAUSE_STEPS;
    animIntervalId = system.runInterval(() => {
        if (!player.isValid || !ui.isOpen()) {
            stopTimers();
            return;
        }
        tickCount += 1;
        // 1. 村人＆ゾンビの移動＋足テクスチャ切替（4 tick ごと）
        if (tickCount % RUN_TICK_INTERVAL === 0) {
            runStep += 1;
            villagerX -= RUN_STEP_PX;
            if (villagerX + ZOMBIE_FOLLOW_GAP < RUN_END_X) {
                villagerX = RUN_START_X;
            }
            renderRunners();
        }
        // 2. 「ローディング中...」1 文字ずつ跳ねウェーブ（3 tick ごと）
        if (tickCount % WAVE_TICK_INTERVAL === 0) {
            const prevWave = waveIndex;
            waveIndex = (waveIndex + 1) % waveCycle;
            if (prevWave >= 0 && prevWave < LOADING_CHARS.length) {
                renderLoadingChar(prevWave, false);
            }
            if (waveIndex >= 0 && waveIndex < LOADING_CHARS.length) {
                renderLoadingChar(waveIndex, true);
            }
        }
    }, 1);
    // 秒数指定がある場合は指定秒数後に自動終了
    if (typeof durationSeconds === "number" && Number.isFinite(durationSeconds) && durationSeconds > 0) {
        const ticks = Math.max(20, Math.round(durationSeconds * 20));
        autoCloseTimeoutId = system.runTimeout(() => {
            stopTimers();
            if (player.isValid && ui.isOpen()) {
                ui.close(player);
                playSoundSafe(player, "note.pling", 1.3, 0.55);
                player.sendMessage("§aローディングが完了しました。");
            }
        }, ticks);
    }
}
