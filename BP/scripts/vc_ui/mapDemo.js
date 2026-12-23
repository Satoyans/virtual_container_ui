import { JucfContainer } from "./jucfContainer";
/**
 * マップ画像に対応するワールド座標範囲（仮値）。
 * 実際のワールド範囲へ差し替えることで現在地マーカーの対応位置を調整できます。
 */
export const MAP_WORLD_BOUNDS = {
    minX: -500,
    maxX: 500,
    minZ: -500,
    maxZ: 500,
};
const MAP_IMG_X = 14;
const MAP_IMG_Y = 12;
const MAP_IMG_W = 264;
const MAP_IMG_H = 238;
const PIN_SIZE = 14;
const PLAYER_MARKER_SIZE = 12;
const PLAYER_MARKER_SLOT = 30;
const CATEGORY_META = {
    town: {
        label: "拠点",
        color: "§6",
        texture: "textures/vc_ui/map_pin_town",
    },
    port: {
        label: "海・水辺",
        color: "§b",
        texture: "textures/vc_ui/map_pin_port",
    },
    landmark: {
        label: "施設・自然",
        color: "§c",
        texture: "textures/vc_ui/map_pin_landmark",
    },
};
const SELECTED_PIN_TEXTURE = "textures/vc_ui/map_pin_selected";
const PLAYER_MARKER_TEXTURE = "textures/vc_ui/map_pin_player";
export const MAP_WAYPOINTS = [
    {
        id: "port_town",
        slot: 20,
        name: "港町",
        category: "town",
        u: 0.17,
        v: 0.85,
        description1: "§7南西の城壁に囲まれた港町",
        description2: "§7桟橋と赤屋根の市場が並ぶ",
    },
    {
        id: "great_ship",
        slot: 21,
        name: "大帆船の桟橋",
        category: "port",
        u: 0.04,
        v: 0.86,
        description1: "§7港町の西側に停泊する大型帆船",
        description2: "§7外海へ向かう航路の玄関口",
    },
    {
        id: "palm_beach",
        slot: 22,
        name: "西海岸のヤシ浜",
        category: "port",
        u: 0.24,
        v: 0.21,
        description1: "§7ヤシの木が並ぶ北西の砂浜",
        description2: "§7川が海へ注ぐ穏やかな浜辺",
    },
    {
        id: "west_ruins",
        slot: 23,
        name: "西の石造遺跡",
        category: "landmark",
        u: 0.38,
        v: 0.44,
        description1: "§7森林の中に佇む古い石造建築",
        description2: "§7中央の村から西へ進んだ先にある",
    },
    {
        id: "central_town",
        slot: 24,
        name: "中央の城壁村",
        category: "town",
        u: 0.58,
        v: 0.4,
        description1: "§7川をまたぐ街道の要衝",
        description2: "§7南北と東へ伸びる道の中心地",
    },
    {
        id: "north_pass",
        slot: 25,
        name: "北の渓谷峠",
        category: "landmark",
        u: 0.69,
        v: 0.09,
        description1: "§7北部の岩山を切り開いた峠道",
        description2: "§7高台から森と川を見渡せる",
    },
    {
        id: "northeast_lake",
        slot: 26,
        name: "北東の湖と小島",
        category: "port",
        u: 0.88,
        v: 0.2,
        description1: "§7中央に小さな島が浮かぶ湖",
        description2: "§7蛇行する川の先に広がる水辺",
    },
    {
        id: "airship_dock",
        slot: 27,
        name: "飛行船発着場",
        category: "landmark",
        u: 0.82,
        v: 0.53,
        description1: "§7東の街道沿いに停泊する大型飛行船",
        description2: "§7空路の拠点として整備されている",
    },
    {
        id: "southeast_plateau",
        slot: 28,
        name: "南東の岩山高原",
        category: "landmark",
        u: 0.9,
        v: 0.78,
        description1: "§7南東にそびえる広大な岩山",
        description2: "§7南端には砂漠と海岸線が続く",
    },
];
function clampNormalized(value, min = 0.04, max = 0.96) {
    if (!Number.isFinite(value)) {
        return 0.5;
    }
    return Math.max(min, Math.min(max, value));
}
function toMapPixel(u, v, size) {
    const cx = MAP_IMG_X + clampNormalized(u, 0.02, 0.98) * MAP_IMG_W;
    const cy = MAP_IMG_Y + clampNormalized(v, 0.02, 0.98) * MAP_IMG_H;
    return {
        x: Math.round(cx - size / 2),
        y: Math.round(cy - size / 2),
    };
}
function worldToMapUv(x, z) {
    const spanX = MAP_WORLD_BOUNDS.maxX - MAP_WORLD_BOUNDS.minX;
    const spanZ = MAP_WORLD_BOUNDS.maxZ - MAP_WORLD_BOUNDS.minZ;
    const rawU = spanX > 0 ? (x - MAP_WORLD_BOUNDS.minX) / spanX : 0.5;
    const rawV = spanZ > 0 ? (z - MAP_WORLD_BOUNDS.minZ) / spanZ : 0.5;
    return {
        u: clampNormalized(rawU),
        v: clampNormalized(rawV),
    };
}
function mapUvToWorld(u, v) {
    return {
        x: Math.round(MAP_WORLD_BOUNDS.minX + u * (MAP_WORLD_BOUNDS.maxX - MAP_WORLD_BOUNDS.minX)),
        z: Math.round(MAP_WORLD_BOUNDS.minZ + v * (MAP_WORLD_BOUNDS.maxZ - MAP_WORLD_BOUNDS.minZ)),
    };
}
export function openMapDemo(player) {
    const ui = new JucfContainer({
        size: 54,
        preset: "map",
    });
    let selectedId;
    const getWaypointById = (id) => {
        if (!id) {
            return undefined;
        }
        return MAP_WAYPOINTS.find((wp) => wp.id === id);
    };
    const renderDetails = (wp) => {
        if (!wp) {
            ui.setImageElement(8, {
                x: 306,
                y: 44,
                width: 18,
                height: 18,
                texturePath: CATEGORY_META.town.texture,
                disableClick: true,
                hideHover: true,
            });
            ui.setTextElement(9, {
                x: 328,
                y: 46,
                width: 118,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§fピンを選択",
            });
            ui.setTextElement(10, {
                x: 306,
                y: 66,
                width: 138,
                height: 12,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§7種別: -",
            });
            ui.setTextElement(11, {
                x: 306,
                y: 84,
                width: 138,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§7左の地図にあるピンを",
            });
            ui.setTextElement(12, {
                x: 306,
                y: 100,
                width: 138,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§7選ぶと詳細を表示します",
            });
            ui.setTextElement(13, {
                x: 306,
                y: 122,
                width: 138,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§7座標: -",
            });
            ui.setTextElement(14, {
                x: 298,
                y: 150,
                width: 153,
                height: 20,
                frameStyle: "dark_dim",
                hideHover: false,
                touchSingleTap: true,
                labelText: "§8地点を選択してください",
                hoverText: "§7地点確認",
                lore: ["§7マップ上のピンをクリックしてください"],
                onClick: ({ player: p }) => {
                    p.sendMessage("§7[map] 先にマップ上のピンを選択してください。");
                },
            });
            return;
        }
        const meta = CATEGORY_META[wp.category];
        const coord = mapUvToWorld(wp.u, wp.v);
        ui.setImageElement(8, {
            x: 306,
            y: 44,
            width: 18,
            height: 18,
            texturePath: meta.texture,
            disableClick: true,
            hideHover: true,
        });
        ui.setTextElement(9, {
            x: 328,
            y: 46,
            width: 118,
            height: 14,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `${meta.color}${wp.name}`,
        });
        ui.setTextElement(10, {
            x: 306,
            y: 66,
            width: 138,
            height: 12,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `§7種別: ${meta.color}${meta.label}`,
        });
        ui.setTextElement(11, {
            x: 306,
            y: 84,
            width: 138,
            height: 14,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: wp.description1,
        });
        ui.setTextElement(12, {
            x: 306,
            y: 100,
            width: 138,
            height: 14,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: wp.description2,
        });
        ui.setTextElement(13, {
            x: 306,
            y: 122,
            width: 138,
            height: 14,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `§7座標: X=${coord.x}, Z=${coord.z}`,
        });
        ui.setTextElement(14, {
            x: 298,
            y: 150,
            width: 153,
            height: 20,
            frameStyle: "green",
            hideHover: false,
            touchSingleTap: true,
            labelText: `§a${wp.name}へテレポート`,
            hoverText: `${meta.color}${wp.name}へテレポート`,
            lore: ["§7クリックで画面を閉じて移動"],
            onClick: ({ player: p, ui: target }) => {
                p.sendMessage(`§a[map] ${wp.name} へテレポートしました §7(X=${coord.x}, Z=${coord.z})`);
                target.close(p);
            },
        });
    };
    const selectWaypoint = (wp) => {
        const prev = getWaypointById(selectedId);
        if (prev && prev.id !== wp.id) {
            ui.updateElement(prev.slot, {
                texturePath: CATEGORY_META[prev.category].texture,
            });
        }
        selectedId = wp.id;
        ui.updateElement(wp.slot, {
            texturePath: SELECTED_PIN_TEXTURE,
        });
        renderDetails(wp);
    };
    // --- 背景・枠 (Slots 0..5: 最背面) ---
    ui.setImageElement(0, {
        x: 8,
        y: 6,
        width: 276,
        height: 250,
        texturePath: "textures/ui/dialog_background_opaque",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(1, {
        x: MAP_IMG_X,
        y: MAP_IMG_Y,
        width: MAP_IMG_W,
        height: MAP_IMG_H,
        texturePath: "textures/vc_ui/world_map",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(2, {
        x: 292,
        y: 6,
        width: 165,
        height: 250,
        texturePath: "textures/ui/dialog_background_opaque",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(3, {
        x: 298,
        y: 12,
        width: 153,
        height: 18,
        texturePath: "textures/ui/cell_image_darkgrey",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(4, {
        x: 298,
        y: 36,
        width: 153,
        height: 108,
        texturePath: "textures/ui/cell_image_darkgrey",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setImageElement(5, {
        x: 298,
        y: 176,
        width: 153,
        height: 48,
        texturePath: "textures/ui/cell_image_darkgrey",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    // --- 右パネル見出し・閉じるボタン (Slots 6..7) ---
    ui.setTextElement(6, {
        x: 304,
        y: 15,
        width: 124,
        height: 12,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: "§eワールドマップ",
    });
    ui.setTextElement(7, {
        x: 434,
        y: 13,
        width: 16,
        height: 16,
        hideFrame: false,
        touchSingleTap: true,
        labelText: "§c×",
        hoverText: "§c閉じる",
        lore: ["§7マップ画面を閉じます"],
        onClick: ({ player: p, ui: target }) => {
            target.close(p);
        },
    });
    // --- 詳細エリア初期表示 (Slots 8..14) ---
    renderDetails(undefined);
    // --- 凡例・現在地座標・下部閉じるボタン (Slots 15..18) ---
    const locX = Math.round(player.location.x);
    const locY = Math.round(player.location.y);
    const locZ = Math.round(player.location.z);
    ui.setTextElement(15, {
        x: 304,
        y: 182,
        width: 142,
        height: 12,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: "§6拠点  §b海・水辺  §c施設・自然",
    });
    ui.setTextElement(16, {
        x: 304,
        y: 196,
        width: 142,
        height: 12,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: "§a現在地  §e選択中",
    });
    ui.setTextElement(17, {
        x: 304,
        y: 210,
        width: 142,
        height: 12,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        labelText: `§7現在地: X=${locX} Z=${locZ}`,
    });
    ui.setTextElement(18, {
        x: 298,
        y: 230,
        width: 153,
        height: 20,
        hideFrame: false,
        hideHover: true,
        touchSingleTap: true,
        labelText: "§cマップを閉じる",
        onClick: ({ player: p, ui: target }) => {
            target.close(p);
        },
    });
    // --- 地点ピン (Slots 20..28: マップ画像より前面) ---
    for (const wp of MAP_WAYPOINTS) {
        const meta = CATEGORY_META[wp.category];
        const pos = toMapPixel(wp.u, wp.v, PIN_SIZE);
        ui.setImageElement(wp.slot, {
            x: pos.x,
            y: pos.y,
            width: PIN_SIZE,
            height: PIN_SIZE,
            texturePath: meta.texture,
            frameStyle: "none",
            hideFrame: true,
            hideHover: false,
            hoverText: `${meta.color}${wp.name}`,
            lore: [
                `§7種別: ${meta.color}${meta.label}`,
                wp.description1,
                wp.description2,
                "§8クリックで詳細を表示",
            ],
            onClick: () => {
                selectWaypoint(wp);
            },
        });
    }
    // --- 現在地マーカー (Slot 30: 最前面) ---
    const playerUv = worldToMapUv(player.location.x, player.location.z);
    const playerPos = toMapPixel(playerUv.u, playerUv.v, PLAYER_MARKER_SIZE);
    ui.setImageElement(PLAYER_MARKER_SLOT, {
        x: playerPos.x,
        y: playerPos.y,
        width: PLAYER_MARKER_SIZE,
        height: PLAYER_MARKER_SIZE,
        texturePath: PLAYER_MARKER_TEXTURE,
        frameStyle: "none",
        hideFrame: true,
        disableClick: true,
        hideHover: false,
        hoverText: "§a現在地",
        lore: [
            `§f${player.name}`,
            `§7X: ${locX} / Y: ${locY} / Z: ${locZ}`,
        ],
    });
    ui.open(player);
}
