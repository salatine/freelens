/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { closestCenter, DndContext, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { Icon } from "@freelensapp/icon";
import { cssNames } from "@freelensapp/utilities";
import { withInjectables } from "@ogre-tools/injectable-react";
import { observer } from "mobx-react";
import React, { useEffect, useRef, useState } from "react";
import isMacInjectable from "../../../../common/vars/is-mac.injectable";
import { Menu, MenuItem } from "../../../../renderer/components/menu";
import matchedClusterIdInjectable from "../../../../renderer/navigation/matched-cluster-id.injectable";
import userPreferencesStateInjectable from "../../../user-preferences/common/state.injectable";
import tabsStoreInjectable from "../../common/tabs-store.injectable";
import tabNavigationControllerInjectable from "../tab-navigation-controller.injectable";
import styles from "./tab-bar.module.scss";
import { AppTabItem } from "./tab-item";

import type { DragEndEvent } from "@dnd-kit/core";
import type { IComputedValue } from "mobx";

import type { UserPreferencesState } from "../../../user-preferences/common/state.injectable";
import type { TabsStore } from "../../common/tabs-store";
import type { TabNavigationController } from "../tab-navigation-controller.injectable";

interface Dependencies {
  tabsStore: TabsStore;
  controller: TabNavigationController;
  userPreferencesState: UserPreferencesState;
  matchedClusterId: IComputedValue<string | undefined>;
  isMac: boolean;
}

const NonInjectedTabBar = observer(
  ({ tabsStore, controller, userPreferencesState, matchedClusterId, isMac }: Dependencies) => {
    const tabListRef = useRef<HTMLDivElement | null>(null);
    const [allTabsMenuOpen, setAllTabsMenuOpen] = useState(false);

    const sensors = useSensors(
      useSensor(PointerSensor, {
        activationConstraint: { distance: 5 },
      }),
    );

    const tabsEnabled = userPreferencesState.tabsEnabled !== false;
    const contextualFiltering = Boolean(userPreferencesState.contextualTabFiltering);
    const activeClusterId = matchedClusterId.get();
    const activeTabId = tabsStore.activeTabId;

    useEffect(() => {
      if (!tabsEnabled || !activeTabId || !tabListRef.current) {
        return;
      }

      const activeElement = tabListRef.current.querySelector(`[data-testid="app-tab-${activeTabId}"]`);

      if (activeElement && typeof activeElement.scrollIntoView === "function") {
        activeElement.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }, [tabsEnabled, activeTabId]);

    if (!tabsEnabled) {
      return null;
    }

    const visibleTabs = tabsStore.getVisibleTabs(contextualFiltering, activeClusterId);
    const hiddenTabCount = tabsStore.getHiddenTabCount(contextualFiltering, activeClusterId);
    const allTabs = tabsStore.tabs;

    const handleDragEnd = (event: DragEndEvent) => {
      const { active, over } = event;

      if (!over || active.id === over.id) {
        return;
      }

      controller.reorderTabs(String(active.id), String(over.id));
    };

    const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
      if (tabListRef.current && event.deltaY !== 0) {
        tabListRef.current.scrollLeft += event.deltaY;
      }
    };

    const hasAnyUnpinnedTabs = allTabs.some((tab) => !tab.isPinned);

    return (
      <div className={styles.tabBar} data-testid="app-tab-bar">
        <div ref={tabListRef} className={styles.tabList} role="tablist" aria-label="Open tabs" onWheel={handleWheel}>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleTabs.map((tab) => tab.id)} strategy={horizontalListSortingStrategy}>
              {visibleTabs.map((tab) => {
                const indexInAll = tabsStore.getTabIndex(tab.id);
                const hasOtherUnpinnedTabs = allTabs.some((other) => other.id !== tab.id && !other.isPinned);
                const hasUnpinnedTabsToLeft = allTabs.slice(0, indexInAll).some((other) => !other.isPinned);
                const hasUnpinnedTabsToRight = allTabs.slice(indexInAll + 1).some((other) => !other.isPinned);
                const showClusterBadge =
                  tab.kind === "cluster" &&
                  Boolean(tab.clusterName) &&
                  (!contextualFiltering || !activeClusterId || tab.clusterId !== activeClusterId);

                return (
                  <AppTabItem
                    key={tab.id}
                    tab={tab}
                    isActive={tab.id === activeTabId}
                    showClusterBadge={showClusterBadge}
                    hasOtherUnpinnedTabs={hasOtherUnpinnedTabs}
                    hasUnpinnedTabsToLeft={hasUnpinnedTabsToLeft}
                    hasUnpinnedTabsToRight={hasUnpinnedTabsToRight}
                    hasAnyUnpinnedTabs={hasAnyUnpinnedTabs}
                    canReopenClosedTab={tabsStore.canReopenClosedTab}
                    isMac={isMac}
                    onActivate={controller.activateTab}
                    onClose={controller.closeTab}
                    onMakePersistent={controller.makePersistent}
                    onTogglePin={controller.togglePin}
                    onDuplicate={controller.duplicateTab}
                    onCloseOthers={controller.closeOtherTabs}
                    onCloseToLeft={controller.closeTabsToTheLeft}
                    onCloseToRight={controller.closeTabsToTheRight}
                    onCloseAll={controller.closeAllTabs}
                    onReopenClosed={controller.reopenLastClosedTab}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.actionButton}
            data-testid="tab-bar-new-tab"
            aria-label="New Tab"
            onClick={() => controller.openNewTab()}
          >
            <Icon material="add" size={16} tooltip={`New Tab (${isMac ? "⌘T" : "Ctrl+T"})`} />
          </button>

          <button
            type="button"
            className={cssNames(styles.actionButton, {
              [styles.activeFilter]: contextualFiltering,
            })}
            data-testid="tab-bar-contextual-filter"
            aria-label="Toggle contextual tab filtering"
            aria-pressed={contextualFiltering}
            onClick={() => {
              userPreferencesState.contextualTabFiltering = !contextualFiltering;
            }}
          >
            <Icon
              material="filter_list"
              size={15}
              tooltip={
                contextualFiltering
                  ? hiddenTabCount > 0
                    ? `Contextual tab filtering active (${hiddenTabCount} hidden)`
                    : "Contextual tab filtering active"
                  : "Filter tabs by active context"
              }
            />
            {contextualFiltering && hiddenTabCount > 0 && (
              <span className={styles.hiddenCountBadge} data-testid="tab-bar-hidden-count">
                {hiddenTabCount}
              </span>
            )}
          </button>

          <button
            type="button"
            id="app-tab-bar-all-tabs-trigger"
            className={styles.actionButton}
            data-testid="tab-bar-all-tabs-menu"
            aria-label="All open tabs"
            onClick={() => setAllTabsMenuOpen((prev) => !prev)}
          >
            <Icon material="expand_more" size={16} tooltip="All open tabs" />
          </button>

          <Menu
            usePortal
            htmlFor="app-tab-bar-all-tabs-trigger"
            isOpen={allTabsMenuOpen}
            open={() => setAllTabsMenuOpen(true)}
            close={() => setAllTabsMenuOpen(false)}
            data-testid="tab-bar-all-tabs-dropdown"
          >
            {allTabs.map((tab) => (
              <MenuItem key={tab.id} active={tab.id === activeTabId} onClick={() => controller.activateTab(tab.id)}>
                <div className={styles.allTabsMenuItem}>
                  {tab.isPinned && <Icon material="push_pin" size={13} />}
                  {tab.icon && <Icon material={tab.icon} size={14} />}
                  <span
                    className={cssNames(styles.allTabsMenuTitle, {
                      [styles.ephemeral]: tab.isEphemeral,
                    })}
                  >
                    {tab.title}
                  </span>
                  {tab.kind === "cluster" && tab.clusterName && (
                    <span className={styles.allTabsMenuCluster}>{tab.clusterName}</span>
                  )}
                </div>
              </MenuItem>
            ))}
            {allTabs.length > 0 && <div className={styles.menuDivider} />}
            <MenuItem onClick={() => controller.reopenLastClosedTab()} disabled={!tabsStore.canReopenClosedTab}>
              <Icon material="undo" size={15} />
              Reopen Closed Tab
            </MenuItem>
            <MenuItem onClick={() => controller.closeAllTabs()} disabled={!hasAnyUnpinnedTabs}>
              <Icon material="clear_all" size={15} />
              Close All Tabs
            </MenuItem>
          </Menu>
        </div>
      </div>
    );
  },
);

export const TabBar = withInjectables<Dependencies>(NonInjectedTabBar, {
  getProps: (di) => ({
    tabsStore: di.inject(tabsStoreInjectable),
    controller: di.inject(tabNavigationControllerInjectable),
    userPreferencesState: di.inject(userPreferencesStateInjectable),
    matchedClusterId: di.inject(matchedClusterIdInjectable),
    isMac: di.inject(isMacInjectable),
  }),
});
