/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { sendMessageToChannelInjectionToken } from "@freelensapp/messaging";
import { observableHistoryInjectionToken } from "@freelensapp/routing";
import { buildURL } from "@freelensapp/utilities";
import { getInjectable } from "@ogre-tools/injectable";
import catalogRouteInjectable from "../../../common/front-end-routing/routes/catalog/catalog-route.injectable";
import welcomeRouteInjectable from "../../../common/front-end-routing/routes/welcome/welcome-route.injectable";
import matchedClusterIdInjectable from "../../../renderer/navigation/matched-cluster-id.injectable";
import getClusterByIdInjectable from "../../cluster/storage/common/get-by-id.injectable";
import userPreferencesStateInjectable from "../../user-preferences/common/state.injectable";
import { navigateClusterForTabToMainChannel } from "../common/channels";
import { normalizeTabPath } from "../common/tabs-store";
import tabsStoreInjectable from "../common/tabs-store.injectable";

import type { AppTab } from "../common/types";

export interface TabNavigationController {
  isSuppressingRootRouteSync: () => boolean;
  activateTab: (tabId: string) => void;
  openNewTab: () => void;
  duplicateTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  closeActiveTab: () => void;
  closeOtherTabs: (tabId: string) => void;
  closeTabsToTheRight: (tabId: string) => void;
  closeTabsToTheLeft: (tabId: string) => void;
  closeAllTabs: () => void;
  reopenLastClosedTab: () => void;
  switchRelativeTab: (direction: 1 | -1) => void;
  selectTabByIndex: (index: number) => void;
  makePersistent: (tabId: string) => void;
  togglePin: (tabId: string) => void;
  reorderTabs: (fromId: string, toId: string) => void;
  navigateToTab: (tab: AppTab) => void;
  getVisibleTabs: () => AppTab[];
  getHiddenTabCount: () => number;
}

const tabNavigationControllerInjectable = getInjectable({
  id: "tab-navigation-controller",
  instantiate: (di): TabNavigationController => {
    const tabsStore = di.inject(tabsStoreInjectable);
    const observableHistory = di.inject(observableHistoryInjectionToken);
    const sendMessageToChannel = di.inject(sendMessageToChannelInjectionToken);
    const getClusterById = di.inject(getClusterByIdInjectable);
    const userPreferencesState = di.inject(userPreferencesStateInjectable);
    const matchedClusterId = di.inject(matchedClusterIdInjectable);
    const welcomeUrl = buildURL(di.inject(welcomeRouteInjectable).path);
    const catalogUrl = buildURL(di.inject(catalogRouteInjectable).path);

    let suppressDepth = 0;

    const runSuppressed = (fn: () => void) => {
      suppressDepth++;

      try {
        fn();
      } finally {
        suppressDepth--;
      }
    };

    const getCurrentRootUrl = () =>
      normalizeTabPath(`${observableHistory.location.pathname}${observableHistory.location.search}`);

    const getVisibleTabs = (): AppTab[] =>
      tabsStore.getVisibleTabs(Boolean(userPreferencesState.contextualTabFiltering), matchedClusterId.get());

    const getHiddenTabCount = (): number =>
      tabsStore.getHiddenTabCount(Boolean(userPreferencesState.contextualTabFiltering), matchedClusterId.get());

    const navigateToTab = (tab: AppTab) => {
      runSuppressed(() => {
        const targetRootUrl = normalizeTabPath(tab.rootUrl);

        if (getCurrentRootUrl() !== targetRootUrl) {
          observableHistory.push(targetRootUrl);
        }

        if (tab.kind === "cluster" && tab.clusterId) {
          sendMessageToChannel(navigateClusterForTabToMainChannel, {
            clusterId: tab.clusterId,
            url: tab.clusterPath || "/overview",
            tabId: tab.id,
          });
        }
      });
    };

    const navigateAfterClose = (nextTab: AppTab | undefined) => {
      if (nextTab) {
        navigateToTab(nextTab);

        return;
      }

      // All tabs were closed — navigate to Welcome and create a fresh ephemeral tab
      const welcomeTab = tabsStore.openTab({
        kind: "page",
        rootUrl: welcomeUrl,
        title: "Welcome",
        icon: "home",
        mode: "ephemeral",
      });

      navigateToTab(welcomeTab);
    };

    return {
      isSuppressingRootRouteSync: () => suppressDepth > 0,

      activateTab: (tabId) => {
        const tab = tabsStore.activateTab(tabId);

        if (tab) {
          navigateToTab(tab);
        }
      },

      openNewTab: () => {
        const tab = tabsStore.openTab({
          kind: "page",
          rootUrl: catalogUrl,
          title: "Catalog",
          icon: "view_list",
          mode: "persistent",
        });

        navigateToTab(tab);
      },

      duplicateTab: (tabId) => {
        const duplicated = tabsStore.duplicateTab(tabId);

        if (duplicated) {
          navigateToTab(duplicated);
        }
      },

      closeTab: (tabId) => {
        const wasActive = tabsStore.activeTabId === tabId;
        const visibleIds = getVisibleTabs().map((t) => t.id);
        const nextTab = tabsStore.closeTab(tabId, visibleIds);

        if (wasActive) {
          navigateAfterClose(nextTab);
        }
      },

      closeActiveTab: () => {
        const activeId = tabsStore.activeTabId;

        if (!activeId) {
          return;
        }

        const visibleIds = getVisibleTabs().map((t) => t.id);
        const nextTab = tabsStore.closeTab(activeId, visibleIds);

        navigateAfterClose(nextTab);
      },

      closeOtherTabs: (tabId) => {
        const nextTab = tabsStore.closeOtherTabs(tabId);

        if (nextTab) {
          navigateToTab(nextTab);
        }
      },

      closeTabsToTheRight: (tabId) => {
        const prevActive = tabsStore.activeTabId;
        const nextTab = tabsStore.closeTabsToTheRight(tabId);

        if (nextTab && nextTab.id !== prevActive) {
          navigateToTab(nextTab);
        }
      },

      closeTabsToTheLeft: (tabId) => {
        const prevActive = tabsStore.activeTabId;
        const nextTab = tabsStore.closeTabsToTheLeft(tabId);

        if (nextTab && nextTab.id !== prevActive) {
          navigateToTab(nextTab);
        }
      },

      closeAllTabs: () => {
        const nextTab = tabsStore.closeAllTabs();

        navigateAfterClose(nextTab);
      },

      reopenLastClosedTab: () => {
        const restored = tabsStore.reopenLastClosedTab((clusterId) => Boolean(getClusterById(clusterId)));

        if (restored) {
          navigateToTab(restored);
        }
      },

      switchRelativeTab: (direction) => {
        const visible = getVisibleTabs();
        const target = tabsStore.getRelativeTab(direction, visible);

        if (target && target.id !== tabsStore.activeTabId) {
          tabsStore.activateTab(target.id);
          navigateToTab(target);
        }
      },

      selectTabByIndex: (index) => {
        const visible = getVisibleTabs();

        if (visible.length === 0) {
          return;
        }

        const resolvedIndex = index < 0 ? visible.length - 1 : index;
        const target = visible[resolvedIndex];

        if (target && target.id !== tabsStore.activeTabId) {
          tabsStore.activateTab(target.id);
          navigateToTab(target);
        }
      },

      makePersistent: (tabId) => {
        tabsStore.makePersistent(tabId);
      },

      togglePin: (tabId) => {
        tabsStore.togglePin(tabId);
      },

      reorderTabs: (fromId, toId) => {
        tabsStore.reorderTabs(fromId, toId);
      },

      navigateToTab,
      getVisibleTabs,
      getHiddenTabCount,
    };
  },
});

export default tabNavigationControllerInjectable;
