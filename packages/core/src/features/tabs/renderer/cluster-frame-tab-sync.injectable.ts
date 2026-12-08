/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { sidebarItemsInjectable } from "@freelensapp/cluster-sidebar";
import { enlistMessageChannelListenerInjectionToken, sendMessageToChannelInjectionToken } from "@freelensapp/messaging";
import { observableHistoryInjectionToken } from "@freelensapp/routing";
import { disposer } from "@freelensapp/utilities";
import { getInjectable } from "@ogre-tools/injectable";
import { reaction } from "mobx";
import hostedClusterInjectable from "../../../renderer/cluster-frame-context/hosted-cluster.injectable";
import hostedClusterIdInjectable from "../../../renderer/cluster-frame-context/hosted-cluster-id.injectable";
import userPreferencesStateInjectable from "../../user-preferences/common/state.injectable";
import { navigateClusterForTabToRendererChannel, tabActionToMainChannel } from "../common/channels";
import { normalizeTabPath } from "../common/tabs-store";
import tabsStoreInjectable from "../common/tabs-store.injectable";
import pendingTabOpenModeInjectable from "./pending-tab-open-mode.injectable";
import { resolveClusterPageMeta } from "./resolve-page-meta";

import type { Disposer } from "@freelensapp/utilities";

export type WatchClusterFrameTabs = () => Disposer;

const watchClusterFrameTabsInjectable = getInjectable({
  id: "watch-cluster-frame-tabs",
  instantiate: (di): WatchClusterFrameTabs => {
    const observableHistory = di.inject(observableHistoryInjectionToken);
    const hostedClusterId = di.inject(hostedClusterIdInjectable);
    const hostedCluster = di.inject(hostedClusterInjectable);
    const sidebarItems = di.inject(sidebarItemsInjectable);
    const tabsStore = di.inject(tabsStoreInjectable);
    const userPreferencesState = di.inject(userPreferencesStateInjectable);
    const pendingTabOpenMode = di.inject(pendingTabOpenModeInjectable);
    const sendMessageToChannel = di.inject(sendMessageToChannelInjectionToken);
    const enlistMessageChannelListener = di.inject(enlistMessageChannelListenerInjectionToken);

    return () => {
      if (!hostedClusterId) {
        return () => {};
      }

      const dispose = disposer();
      let suppressedTargetPath: string | null = null;

      const getCurrentPath = () =>
        normalizeTabPath(`${observableHistory.location.pathname}${observableHistory.location.search}`);

      const applyClusterNavigation = (targetUrl: string) => {
        const normalizedTarget = normalizeTabPath(targetUrl);

        if (getCurrentPath() === normalizedTarget) {
          return;
        }

        suppressedTargetPath = normalizedTarget;
        observableHistory.push(normalizedTarget);
      };

      // If this cluster frame was opened for a specific persisted/selected tab path, navigate to it immediately
      const activeTab = tabsStore.activeTab;

      if (
        userPreferencesState.tabsEnabled !== false &&
        activeTab?.kind === "cluster" &&
        activeTab.clusterId === hostedClusterId &&
        activeTab.clusterPath
      ) {
        applyClusterNavigation(activeTab.clusterPath);
      }

      // Listen for tab-switch navigation commands from the root frame
      dispose.push(
        enlistMessageChannelListener({
          id: `cluster-frame-tab-navigation-${hostedClusterId}`,
          channel: navigateClusterForTabToRendererChannel,
          handler: (payload) => {
            if (payload.clusterId !== hostedClusterId) {
              return;
            }

            applyClusterNavigation(payload.url);
          },
        }),
      );

      // Report internal route changes in this cluster frame to the root frame's tab bar
      dispose.push(
        reaction(
          () => ({
            path: getCurrentPath(),
            meta: resolveClusterPageMeta(observableHistory.location.pathname, sidebarItems.get()),
            clusterName: hostedCluster?.name.get(),
          }),
          ({ path, meta, clusterName }) => {
            if (userPreferencesState.tabsEnabled === false) {
              return;
            }

            if (suppressedTargetPath !== null) {
              if (path === suppressedTargetPath) {
                suppressedTargetPath = null;

                return;
              }

              suppressedTargetPath = null;
            }

            const mode = pendingTabOpenMode.consume();

            sendMessageToChannel(tabActionToMainChannel, {
              action: "open-cluster-route",
              clusterId: hostedClusterId,
              clusterPath: path,
              title: meta.title,
              clusterName,
              icon: meta.icon,
              mode,
            });
          },
        ),
      );

      return dispose;
    };
  },
});

export default watchClusterFrameTabsInjectable;
