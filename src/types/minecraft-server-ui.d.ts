/**
 * @file minecraft-server-ui.d.ts
 * @description
 * `@minecraft/server-ui` (v2.0.0) の最小アンビエント型宣言。
 * 追加の npm パッケージインストールなしで TypeScript コンパイルを行うための定義。
 */

declare module "@minecraft/server-ui" {
  import type { Player } from "@minecraft/server";

  export enum FormCancelationReason {
    UserBusy = "UserBusy",
    UserClosed = "UserClosed",
  }

  export interface ModalFormDataTextFieldOptions {
    defaultValue?: string;
    tooltip?: string;
  }

  export class ModalFormResponse {
    readonly canceled: boolean;
    readonly cancelationReason?: FormCancelationReason;
    readonly formValues?: (boolean | number | string | undefined)[];
  }

  export class ModalFormData {
    title(titleText: string): ModalFormData;
    textField(
      label: string,
      placeholderText: string,
      options?: ModalFormDataTextFieldOptions,
    ): ModalFormData;
    submitButton(submitButtonText: string): ModalFormData;
    show(player: Player): Promise<ModalFormResponse>;
  }
}
