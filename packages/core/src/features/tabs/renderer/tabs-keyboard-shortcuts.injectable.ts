/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { sendMessageToChannelInjectionToken } from "@freelensapp/messaging";
import { getInjectable } from "@ogre-tools/injectable";
import isMacInjectable from "../../../common/vars/is-mac.injectable";
import currentlyInClusterFrameInjectable from "../../../renderer/routes/currently-in-cluster-frame.injectable";
import windowAddEventListenerInjectable from "../../../renderer/window/event-listener.injectable";
import userPreferencesStateInjectable from "../../user-preferences/common/state.injectable";
import { tabActionToMainChannel } from "../common/channels";
import tabNavigationControllerInjectable from "./tab-navigation-controller.injectable";

import type { Disposer } from "@freelensapp/utilities";

import type { TabActionPayload } from "../common/types";

export type RegisterTabsKeyboardShortcuts = () => Disposer;

const registerTabsKeyboardShortcutsInjectable = getInjectable({
  id: "register-tabs-keyboard-shortcuts",
  instantiate: (di): RegisterTabsKeyboardShortcuts => {
    const addWindowEventListener = di.inject(windowAddEventListenerInjectable);
    const isMac = di.inject(isMacInjectable);
    const currentlyInClusterFrame = di.inject(currentlyInClusterFrameInjectable);
    const userPreferencesState = di.inject(userPreferencesStateInjectable);
    const sendMessageToChannel = di.inject(sendMessageToChannelInjectionToken);
    const controller = di.inject(tabNavigationControllerInjectable);

    const dispatchAction = (payload: TabActionPayload) => {
      if (currentlyInClusterFrame) {
        sendMessageToChannel(tabActionToMainChannel, payload);

        return;
      }

      switch (payload.action) {
        case "close-active":
          controller.closeActiveTab();
          break;
        case "new-tab":
          controller.openNewTab();
          break;
        case "reopen-closed":
          controller.reopenLastClosedTab();
          break;
        case "next-tab":
          controller.switchRelativeTab(1);
          break;
        case "prev-tab":
          controller.switchRelativeTab(-1);
          break;
        case "select-index":
          controller.selectTabByIndex(payload.index);
          break;
      }
    };

    return () =>
      addWindowEventListener("keydown", (event: KeyboardEvent) => {
        if (userPreferencesState.tabsEnabled === false) {
          return;
        }

        const primaryModifier = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
        const activeElement = document.activeElement;
        const isInDock = Boolean(activeElement?.closest(".Dock"));
        const isInTerminal = Boolean(activeElement?.closest(".xterm"));

        // Ctrl+Tab / Ctrl+Shift+Tab works on all platforms
        if (event.ctrlKey && !event.metaKey && !event.altKey && event.code === "Tab") {
          event.preventDefault();
          dispatchAction({ action: event.shiftKey ? "prev-tab" : "next-tab" });

          return;
        }

        // macOS: Cmd+Shift+] / Cmd+Shift+[
        if (isMac && event.metaKey && event.shiftKey && !event.ctrlKey && !event.altKey) {
          if (event.code === "BracketRight") {
            event.preventDefault();
            dispatchAction({ action: "next-tab" });

            return;
          }

          if (event.code === "BracketLeft") {
            event.preventDefault();
            dispatchAction({ action: "prev-tab" });

            return;
          }
        }

        // Windows/Linux: Ctrl+PageDown / Ctrl+PageUp
        if (!isMac && event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          if (event.code === "PageDown") {
            event.preventDefault();
            dispatchAction({ action: "next-tab" });

            return;
          }

          if (event.code === "PageUp") {
            event.preventDefault();
            dispatchAction({ action: "prev-tab" });

            return;
          }
        }

        if (!primaryModifier || event.altKey) {
          return;
        }

        // Reopen closed tab: Cmd/Ctrl+Shift+T
        if (event.shiftKey && event.code === "KeyT") {
          event.preventDefault();
          dispatchAction({ action: "reopen-closed" });

          return;
        }

        if (event.shiftKey) {
          return;
        }

        // Close active tab: Cmd/Ctrl+W (defer to Dock if focused inside Dock, and to xterm on non-Mac)
        if (event.code === "KeyW") {
          if (isInDock || (!isMac && isInTerminal)) {
            return;
          }

          event.preventDefault();
          dispatchAction({ action: "close-active" });

          return;
        }

        // Open new tab: Cmd/Ctrl+T (defer to xterm on non-Mac where Ctrl+T transposes characters)
        if (event.code === "KeyT") {
          if (!isMac && isInTerminal) {
            return;
          }

          event.preventDefault();
          dispatchAction({ action: "new-tab" });

          return;
        }

        // Switch to tab 1..9: Cmd/Ctrl+1..9 (9 selects last tab)
        const digitMatch = /^Digit([1-9])$/.exec(event.code);

        if (digitMatch) {
          const digit = Number(digitMatch[1]);

          event.preventDefault();
          dispatchAction({ action: "select-index", index: digit === 9 ? -1 : digit - 1 });
        }
      });
  },
});

export default registerTabsKeyboardShortcutsInjectable;
