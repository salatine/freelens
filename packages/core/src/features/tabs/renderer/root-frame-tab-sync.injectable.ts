/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { enlistMessageChannelListenerInjectionToken } from "@freelensapp/messaging";
import { observableHistoryInjectionToken } from "@freelensapp/routing";
import { disposer } from "@freelensapp/utilities";
import { getInjectable } from "@ogre-tools/injectable";
import { reaction } from "mobx";
import catalogEntityRegistryInjectable from "../../../renderer/api/catalog/entity/registry.injectable";
import matchedClusterIdInjectable from "../../../renderer/navigation/matched-cluster-id.injectable";
import clustersInjectable from "../../cluster/storage/common/clusters.injectable";
import getClusterByIdInjectable from "../../cluster/storage/common/get-by-id.injectable";
import userPreferencesStateInjectable from "../../user-preferences/common/state.injectable";
import { tabActionToRendererChannel } from "../common/channels";
import { normalizeTabPath } from "../common/tabs-store";
import tabsStoreInjectable from "../common/tabs-store.injectable";
import pendingTabOpenModeInjectable from "./pending-tab-open-mode.injectable";
import { resolveRootPageMeta } from "./resolve-page-meta";
import tabNavigationControllerInjectable from "./tab-navigation-controller.injectable";

import type { Disposer } from "@freelensapp/utilities";

export type WatchRootFrameTabs = () => Disposer;

const watchRootFrameTabsInjectable = getInjectable({
  id: "watch-root-frame-tabs",
  instantiate: (di): WatchRootFrameTabs => {
    const observableHistory = di.inject(observableHistoryInjectionToken);
    const tabsStore = di.inject(tabsStoreInjectable);
    const controller = di.inject(tabNavigationControllerInjectable);
    const entityRegistry = di.inject(catalogEntityRegistryInjectable);
    const matchedClusterId = di.inject(matchedClusterIdInjectable);
    const clusters = di.inject(clustersInjectable);
    const getClusterById = di.inject(getClusterByIdInjectable);
    const userPreferencesState = di.inject(userPreferencesStateInjectable);
    const pendingTabOpenMode = di.inject(pendingTabOpenModeInjectable);
    const enlistMessageChannelListener = di.inject(enlistMessageChannelListenerInjectionToken);

    const syncCurrentRootLocation = () => {
      if (userPreferencesState.tabsEnabled === false) {
        return;
      }

      if (controller.isSuppressingRootRouteSync()) {
        return;
      }

      const mode = pendingTabOpenMode.consume();
      const clusterId = matchedClusterId.get();

      if (clusterId) {
        const existingTab = tabsStore.findTabForCluster(clusterId);

        if (existingTab) {
          tabsStore.activateTab(existingTab.id);

          if (mode === "persistent") {
            tabsStore.makePersistent(existingTab.id);
          }

          return;
        }

        const cluster = getClusterById(clusterId);

        tabsStore.openTab({
          kind: "cluster",
          rootUrl: `/cluster/${clusterId}`,
          clusterId,
          clusterPath: "/overview",
          title: "Overview",
          clusterName: cluster?.name.get(),
          icon: "dashboard",
          mode: mode ?? "ephemeral",
        });

        return;
      }

      const fullUrl = normalizeTabPath(`${observableHistory.location.pathname}${observableHistory.location.search}`);
      const meta = resolveRootPageMeta(fullUrl, entityRegistry);

      tabsStore.openTab({
        kind: "page",
        rootUrl: fullUrl,
        title: meta.title,
        icon: meta.icon,
        mode: mode ?? "ephemeral",
      });
    };

    return () => {
      const dispose = disposer();

      // Restore persisted active tab if valid, otherwise initialize tab from current location
      if (userPreferencesState.tabsEnabled !== false) {
        const restoredActiveTab = tabsStore.activeTab;

        if (restoredActiveTab) {
          const isValidClusterTab =
            restoredActiveTab.kind === "cluster" &&
            Boolean(restoredActiveTab.clusterId && getClusterById(restoredActiveTab.clusterId));

          if (restoredActiveTab.kind === "page" || isValidClusterTab) {
            controller.navigateToTab(restoredActiveTab);
          } else {
            syncCurrentRootLocation();
          }
        } else {
          syncCurrentRootLocation();
        }
      }

      dispose.push(
        reaction(
          () => `${observableHistory.location.pathname}${observableHistory.location.search}`,
          () => {
            syncCurrentRootLocation();
          },
        ),
      );

      // Listen for tab actions forwarded from cluster frames
      dispose.push(
        enlistMessageChannelListener({
          id: "root-frame-tab-actions",
          channel: tabActionToRendererChannel,
          handler: (payload) => {
            if (userPreferencesState.tabsEnabled === false) {
              return;
            }

            switch (payload.action) {
              case "open-cluster-route": {
                const cluster = getClusterById(payload.clusterId);

                tabsStore.openTab({
                  kind: "cluster",
                  rootUrl: `/cluster/${payload.clusterId}`,
                  clusterId: payload.clusterId,
                  clusterPath: payload.clusterPath,
                  title: payload.title,
                  clusterName: payload.clusterName ?? cluster?.name.get(),
                  icon: payload.icon,
                  mode: payload.mode ?? "ephemeral",
                });
                break;
              }
              case "promote-active": {
                if (tabsStore.activeTabId) {
                  tabsStore.makePersistent(tabsStore.activeTabId);
                }
                break;
              }
              case "close-active": {
                controller.closeActiveTab();
                break;
              }
              case "new-tab": {
                controller.openNewTab();
                break;
              }
              case "reopen-closed": {
                controller.reopenLastClosedTab();
                break;
              }
              case "next-tab": {
                controller.switchRelativeTab(1);
                break;
              }
              case "prev-tab": {
                controller.switchRelativeTab(-1);
                break;
              }
              case "select-index": {
                controller.selectTabByIndex(payload.index);
                break;
              }
            }
          },
        }),
      );

      // Track known clusters so we can update renamed cluster titles and prune tabs only for explicitly deleted clusters
      let knownClusterIds = new Set(clusters.get().map((cluster) => cluster.id));

      dispose.push(
        reaction(
          () => clusters.get().map((cluster) => ({ id: cluster.id, name: cluster.name.get() })),
          (currentClusters) => {
            const currentIds = new Set(currentClusters.map((c) => c.id));

            for (const cluster of currentClusters) {
              tabsStore.updateClusterName(cluster.id, cluster.name);
            }

            for (const prevId of knownClusterIds) {
              if (!currentIds.has(prevId)) {
                const prevActive = tabsStore.activeTabId;
                const nextTab = tabsStore.removeTabsForCluster(prevId);

                if (prevActive !== tabsStore.activeTabId && nextTab) {
                  controller.navigateToTab(nextTab);
                }
              }
            }

            knownClusterIds = currentIds;
          },
          { fireImmediately: true },
        ),
      );

      // When tabs are toggled back on in Preferences, ensure current view has an active tab
      dispose.push(
        reaction(
          () => userPreferencesState.tabsEnabled,
          (enabled) => {
            if (enabled !== false && tabsStore.tabs.length === 0) {
              syncCurrentRootLocation();
            }
          },
        ),
      );

      return dispose;
    };
  },
});

export default watchRootFrameTabsInjectable;
