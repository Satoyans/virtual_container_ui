import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, ItemStack, Player, VirtualContainerOpenError, system, world, } from "@minecraft/server";
const VC_TITLE_PREFIX = "vc_ui:";
const DEFAULT_CONTAINER_SIZE = 27;
const MIN_CONTAINER_SIZE = 1;
const MAX_CONTAINER_SIZE = 54;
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
    const title = `${VC_TITLE_PREFIX}Virtual Container (${size})`;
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
    const filledCount = event.items.filter((item) => item !== undefined).length;
    const message = `[vc_ui] closed (${event.reason}) / items: ${filledCount}/${event.items.length}`;
    console.warn(message);
    if (event.player.isValid) {
        event.player.sendMessage(`§7${message}`);
    }
});
