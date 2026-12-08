/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { runInAction, toJS } from "mobx";

import type { TabsState } from "./state.injectable";
import type { AppTab, ClosedTabEntry, OpenTabInput, TabsStoreModel } from "./types";

const MAX_CLOSED_TABS = 25;

export function normalizeTabPath(path: string | undefined): string {
  if (!path) {
    return "/";
  }

  const trimmed = path.trim();

  if (!trimmed) {
    return "/";
  }

  const [pathname, search] = trimmed.split("?");
  const normalizedPathname = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;

  return search ? `${normalizedPathname}?${search}` : normalizedPathname;
}

function createTabId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isSameTabTarget(tab: AppTab, input: OpenTabInput): boolean {
  if (tab.kind !== input.kind) {
    return false;
  }

  if (tab.kind === "cluster") {
    return (
      tab.clusterId === input.clusterId && normalizeTabPath(tab.clusterPath) === normalizeTabPath(input.clusterPath)
    );
  }

  return normalizeTabPath(tab.rootUrl) === normalizeTabPath(input.rootUrl);
}

export class TabsStore {
  private idCollisionCounter = 1;

  constructor(
    private readonly state: TabsState,
    private readonly getRandomId: () => string = createTabId,
  ) {}

  private generateUniqueTabId(): string {
    const baseId = this.getRandomId();

    if (!this.state.tabs.some((tab) => tab.id === baseId)) {
      return baseId;
    }

    let candidate: string;

    do {
      this.idCollisionCounter++;
      candidate = `${baseId}-${this.idCollisionCounter}`;
    } while (this.state.tabs.some((tab) => tab.id === candidate));

    return candidate;
  }

  get tabs(): AppTab[] {
    return this.state.tabs;
  }

  get activeTabId(): string | null {
    return this.state.activeTabId.get();
  }

  get activeTab(): AppTab | undefined {
    const id = this.state.activeTabId.get();

    if (!id) {
      return undefined;
    }

    return this.state.tabs.find((tab) => tab.id === id);
  }

  get closedTabs(): ClosedTabEntry[] {
    return this.state.closedTabs;
  }

  get canReopenClosedTab(): boolean {
    return this.state.closedTabs.length > 0;
  }

  getTabById(tabId: string): AppTab | undefined {
    return this.state.tabs.find((tab) => tab.id === tabId);
  }

  getTabIndex(tabId: string): number {
    return this.state.tabs.findIndex((tab) => tab.id === tabId);
  }

  getVisibleTabs(contextualFiltering: boolean, activeClusterId: string | undefined): AppTab[] {
    if (!contextualFiltering) {
      return this.state.tabs.slice();
    }

    if (activeClusterId) {
      return this.state.tabs.filter((tab) => tab.isPinned || tab.clusterId === activeClusterId);
    }

    return this.state.tabs.filter((tab) => tab.isPinned || tab.kind === "page");
  }

  getHiddenTabCount(contextualFiltering: boolean, activeClusterId: string | undefined): number {
    if (!contextualFiltering) {
      return 0;
    }

    return Math.max(0, this.state.tabs.length - this.getVisibleTabs(contextualFiltering, activeClusterId).length);
  }

  findTabForCluster(clusterId: string): AppTab | undefined {
    const lastId = this.state.lastActiveTabByCluster.get(clusterId);

    if (lastId) {
      const remembered = this.state.tabs.find((tab) => tab.id === lastId && tab.clusterId === clusterId);

      if (remembered) {
        return remembered;
      }
    }

    return this.state.tabs.find((tab) => tab.clusterId === clusterId);
  }

  rememberClusterActiveTab(clusterId: string, tabId: string): void {
    runInAction(() => {
      this.state.lastActiveTabByCluster.set(clusterId, tabId);
    });
  }

  private getPinnedCount(): number {
    let count = 0;

    for (const tab of this.state.tabs) {
      if (tab.isPinned) {
        count++;
      } else {
        break;
      }
    }

    return count;
  }

  private getInsertIndex(): number {
    const pinnedCount = this.getPinnedCount();
    const activeIndex = this.activeTabId ? this.getTabIndex(this.activeTabId) : -1;

    if (activeIndex < 0) {
      return this.state.tabs.length;
    }

    if (activeIndex < pinnedCount) {
      return pinnedCount;
    }

    return activeIndex + 1;
  }

  private pushClosedTab(tab: AppTab, index: number): void {
    const { id: _id, ...tabSnapshot } = toJS(tab);

    this.state.closedTabs.push({
      tab: tabSnapshot,
      index,
    });

    while (this.state.closedTabs.length > MAX_CLOSED_TABS) {
      this.state.closedTabs.shift();
    }
  }

  openTab(input: OpenTabInput): AppTab {
    return runInAction(() => {
      const normalizedInput: OpenTabInput = {
        ...input,
        rootUrl: normalizeTabPath(input.rootUrl),
        clusterPath: input.kind === "cluster" ? normalizeTabPath(input.clusterPath) : undefined,
      };

      if (!normalizedInput.allowDuplicate) {
        const existing = this.state.tabs.find((tab) => isSameTabTarget(tab, normalizedInput));

        if (existing) {
          existing.title = normalizedInput.title || existing.title;

          if (normalizedInput.clusterName) {
            existing.clusterName = normalizedInput.clusterName;
          }

          if (normalizedInput.icon) {
            existing.icon = normalizedInput.icon;
          }

          if (normalizedInput.mode === "persistent") {
            existing.isEphemeral = false;
          }

          this.state.activeTabId.set(existing.id);

          if (existing.kind === "cluster" && existing.clusterId) {
            this.state.lastActiveTabByCluster.set(existing.clusterId, existing.id);
          }

          return existing;
        }
      }

      if (normalizedInput.mode !== "persistent" && !normalizedInput.allowDuplicate) {
        const activeTab = this.activeTab;
        const ephemeralTab =
          activeTab && activeTab.isEphemeral && !activeTab.isPinned
            ? activeTab
            : this.state.tabs.find((tab) => tab.isEphemeral && !tab.isPinned);

        if (ephemeralTab) {
          ephemeralTab.kind = normalizedInput.kind;
          ephemeralTab.rootUrl = normalizedInput.rootUrl;
          ephemeralTab.clusterId = normalizedInput.clusterId;
          ephemeralTab.clusterPath = normalizedInput.clusterPath;
          ephemeralTab.title = normalizedInput.title;
          ephemeralTab.clusterName = normalizedInput.clusterName;
          ephemeralTab.icon = normalizedInput.icon;
          this.state.activeTabId.set(ephemeralTab.id);

          if (ephemeralTab.kind === "cluster" && ephemeralTab.clusterId) {
            this.state.lastActiveTabByCluster.set(ephemeralTab.clusterId, ephemeralTab.id);
          }

          return ephemeralTab;
        }
      }

      const newTab: AppTab = {
        id: this.generateUniqueTabId(),
        kind: normalizedInput.kind,
        rootUrl: normalizedInput.rootUrl,
        clusterId: normalizedInput.clusterId,
        clusterPath: normalizedInput.clusterPath,
        title: normalizedInput.title,
        clusterName: normalizedInput.clusterName,
        icon: normalizedInput.icon,
        isEphemeral: normalizedInput.mode !== "persistent",
        isPinned: false,
      };

      const insertIndex = this.getInsertIndex();

      this.state.tabs.splice(insertIndex, 0, newTab);
      const inserted = this.state.tabs[insertIndex];

      this.state.activeTabId.set(inserted.id);

      if (inserted.kind === "cluster" && inserted.clusterId) {
        this.state.lastActiveTabByCluster.set(inserted.clusterId, inserted.id);
      }

      return inserted;
    });
  }

  duplicateTab(tabId: string): AppTab | undefined {
    const source = this.getTabById(tabId);

    if (!source) {
      return undefined;
    }

    return runInAction(() => {
      const sourceIndex = this.getTabIndex(tabId);
      const pinnedCount = this.getPinnedCount();
      const insertIndex = sourceIndex < pinnedCount ? pinnedCount : sourceIndex + 1;
      const duplicated: AppTab = {
        ...toJS(source),
        id: this.generateUniqueTabId(),
        isEphemeral: false,
        isPinned: false,
      };

      this.state.tabs.splice(insertIndex, 0, duplicated);
      const inserted = this.state.tabs[insertIndex];

      this.state.activeTabId.set(inserted.id);

      if (inserted.kind === "cluster" && inserted.clusterId) {
        this.state.lastActiveTabByCluster.set(inserted.clusterId, inserted.id);
      }

      return inserted;
    });
  }

  activateTab(tabId: string): AppTab | undefined {
    return runInAction(() => {
      const tab = this.getTabById(tabId);

      if (!tab) {
        return undefined;
      }

      this.state.activeTabId.set(tab.id);

      if (tab.kind === "cluster" && tab.clusterId) {
        this.state.lastActiveTabByCluster.set(tab.clusterId, tab.id);
      }

      return tab;
    });
  }

  makePersistent(tabId: string): void {
    runInAction(() => {
      const tab = this.getTabById(tabId);

      if (tab && tab.isEphemeral) {
        tab.isEphemeral = false;
      }
    });
  }

  togglePin(tabId: string): void {
    runInAction(() => {
      const index = this.getTabIndex(tabId);

      if (index < 0) {
        return;
      }

      const [tab] = this.state.tabs.splice(index, 1);

      if (tab.isPinned) {
        tab.isPinned = false;
        const insertIndex = this.getPinnedCount();

        this.state.tabs.splice(insertIndex, 0, tab);
      } else {
        tab.isPinned = true;
        tab.isEphemeral = false;
        const insertIndex = this.getPinnedCount();

        this.state.tabs.splice(insertIndex, 0, tab);
      }
    });
  }

  updateClusterName(clusterId: string, clusterName: string): void {
    runInAction(() => {
      for (const tab of this.state.tabs) {
        if (tab.kind === "cluster" && tab.clusterId === clusterId && tab.clusterName !== clusterName) {
          tab.clusterName = clusterName;
        }
      }
    });
  }

  closeTab(tabId: string, visibleTabIds?: string[]): AppTab | undefined {
    return runInAction(() => {
      const index = this.getTabIndex(tabId);

      if (index < 0) {
        return this.activeTab;
      }

      const wasActive = this.activeTabId === tabId;
      const [removed] = this.state.tabs.splice(index, 1);

      this.pushClosedTab(removed, index);

      if (removed.clusterId && this.state.lastActiveTabByCluster.get(removed.clusterId) === removed.id) {
        this.state.lastActiveTabByCluster.delete(removed.clusterId);
      }

      if (!wasActive) {
        return this.activeTab;
      }

      if (this.state.tabs.length === 0) {
        this.state.activeTabId.set(null);

        return undefined;
      }

      let nextTab: AppTab | undefined;

      if (visibleTabIds && visibleTabIds.length > 0) {
        const visibleIndex = visibleTabIds.indexOf(tabId);
        const remainingVisibleIds = visibleTabIds.filter((id) => id !== tabId);

        if (remainingVisibleIds.length > 0 && visibleIndex >= 0) {
          const candidateId = remainingVisibleIds[Math.min(visibleIndex, remainingVisibleIds.length - 1)];

          nextTab = this.getTabById(candidateId);
        }
      }

      if (!nextTab) {
        nextTab = this.state.tabs[Math.min(index, this.state.tabs.length - 1)];
      }

      this.state.activeTabId.set(nextTab.id);

      if (nextTab.kind === "cluster" && nextTab.clusterId) {
        this.state.lastActiveTabByCluster.set(nextTab.clusterId, nextTab.id);
      }

      return nextTab;
    });
  }

  closeOtherTabs(tabId: string): AppTab | undefined {
    return runInAction(() => {
      const target = this.getTabById(tabId);

      if (!target) {
        return this.activeTab;
      }

      for (let i = this.state.tabs.length - 1; i >= 0; i--) {
        const tab = this.state.tabs[i];

        if (tab.id !== tabId && !tab.isPinned) {
          this.state.tabs.splice(i, 1);
          this.pushClosedTab(tab, i);
        }
      }

      this.state.activeTabId.set(target.id);

      if (target.kind === "cluster" && target.clusterId) {
        this.state.lastActiveTabByCluster.set(target.clusterId, target.id);
      }

      return target;
    });
  }

  closeTabsToTheRight(tabId: string): AppTab | undefined {
    return runInAction(() => {
      const index = this.getTabIndex(tabId);

      if (index < 0) {
        return this.activeTab;
      }

      for (let i = this.state.tabs.length - 1; i > index; i--) {
        const tab = this.state.tabs[i];

        if (!tab.isPinned) {
          this.state.tabs.splice(i, 1);
          this.pushClosedTab(tab, i);
        }
      }

      if (!this.activeTab && this.state.tabs.length > 0) {
        const fallback = this.getTabById(tabId) ?? this.state.tabs[this.state.tabs.length - 1];

        this.state.activeTabId.set(fallback.id);
      }

      return this.activeTab;
    });
  }

  closeTabsToTheLeft(tabId: string): AppTab | undefined {
    return runInAction(() => {
      const index = this.getTabIndex(tabId);

      if (index <= 0) {
        return this.activeTab;
      }

      for (let i = index - 1; i >= 0; i--) {
        const tab = this.state.tabs[i];

        if (!tab.isPinned) {
          this.state.tabs.splice(i, 1);
          this.pushClosedTab(tab, i);
        }
      }

      if (!this.activeTab && this.state.tabs.length > 0) {
        const fallback = this.getTabById(tabId) ?? this.state.tabs[0];

        this.state.activeTabId.set(fallback.id);
      }

      return this.activeTab;
    });
  }

  closeAllTabs(): AppTab | undefined {
    return runInAction(() => {
      for (let i = this.state.tabs.length - 1; i >= 0; i--) {
        const tab = this.state.tabs[i];

        if (!tab.isPinned) {
          this.state.tabs.splice(i, 1);
          this.pushClosedTab(tab, i);
        }
      }

      if (this.state.tabs.length === 0) {
        this.state.activeTabId.set(null);

        return undefined;
      }

      if (!this.activeTab) {
        this.state.activeTabId.set(this.state.tabs[0].id);
      }

      return this.activeTab;
    });
  }

  reopenLastClosedTab(isClusterValid?: (clusterId: string) => boolean): AppTab | undefined {
    return runInAction(() => {
      while (this.state.closedTabs.length > 0) {
        const entry = this.state.closedTabs.pop();

        if (!entry) {
          return undefined;
        }

        if (
          entry.tab.kind === "cluster" &&
          entry.tab.clusterId &&
          isClusterValid &&
          !isClusterValid(entry.tab.clusterId)
        ) {
          continue;
        }

        const pinnedCount = this.getPinnedCount();
        const isPinned = entry.tab.isPinned;
        const clampedIndex = isPinned
          ? Math.min(Math.max(0, entry.index), pinnedCount)
          : Math.min(Math.max(pinnedCount, entry.index), this.state.tabs.length);

        const restored: AppTab = {
          ...entry.tab,
          id: this.generateUniqueTabId(),
          isEphemeral: false,
        };

        this.state.tabs.splice(clampedIndex, 0, restored);
        const inserted = this.state.tabs[clampedIndex];

        this.state.activeTabId.set(inserted.id);

        if (inserted.kind === "cluster" && inserted.clusterId) {
          this.state.lastActiveTabByCluster.set(inserted.clusterId, inserted.id);
        }

        return inserted;
      }

      return undefined;
    });
  }

  reorderTabs(fromId: string, toId: string): void {
    runInAction(() => {
      if (fromId === toId) {
        return;
      }

      const fromIndex = this.getTabIndex(fromId);
      const toIndex = this.getTabIndex(toId);

      if (fromIndex < 0 || toIndex < 0) {
        return;
      }

      const fromTab = this.state.tabs[fromIndex];
      const toTab = this.state.tabs[toIndex];

      // Keep pinned and unpinned sections separated
      if (fromTab.isPinned !== toTab.isPinned) {
        return;
      }

      const [moved] = this.state.tabs.splice(fromIndex, 1);

      // Dragging an ephemeral tab promotes it to persistent
      moved.isEphemeral = false;
      this.state.tabs.splice(toIndex, 0, moved);
    });
  }

  removeTabsForCluster(clusterId: string): AppTab | undefined {
    return runInAction(() => {
      const hadActive = this.activeTab?.clusterId === clusterId;

      for (let i = this.state.tabs.length - 1; i >= 0; i--) {
        if (this.state.tabs[i].clusterId === clusterId) {
          this.state.tabs.splice(i, 1);
        }
      }

      this.state.lastActiveTabByCluster.delete(clusterId);

      if (hadActive) {
        if (this.state.tabs.length > 0) {
          this.state.activeTabId.set(this.state.tabs[0].id);
        } else {
          this.state.activeTabId.set(null);
        }
      }

      return this.activeTab;
    });
  }

  getRelativeTab(direction: 1 | -1, visibleTabs?: AppTab[]): AppTab | undefined {
    const list = visibleTabs && visibleTabs.length > 0 ? visibleTabs : this.state.tabs;

    if (list.length <= 1) {
      return list[0];
    }

    const currentIndex = list.findIndex((tab) => tab.id === this.activeTabId);

    if (currentIndex < 0) {
      return direction === 1 ? list[0] : list[list.length - 1];
    }

    const nextIndex = (currentIndex + direction + list.length) % list.length;

    return list[nextIndex];
  }

  loadFromModel(model: Partial<TabsStoreModel>): void {
    runInAction(() => {
      const rawTabs = Array.isArray(model.tabs) ? model.tabs : [];
      const seenIds = new Set<string>();
      const validTabs: AppTab[] = [];

      for (const raw of rawTabs) {
        if (
          !raw ||
          typeof raw.id !== "string" ||
          !raw.id ||
          seenIds.has(raw.id) ||
          (raw.kind !== "cluster" && raw.kind !== "page") ||
          typeof raw.rootUrl !== "string" ||
          !raw.rootUrl ||
          typeof raw.title !== "string"
        ) {
          continue;
        }

        seenIds.add(raw.id);
        validTabs.push({
          id: raw.id,
          kind: raw.kind,
          rootUrl: normalizeTabPath(raw.rootUrl),
          clusterId: raw.kind === "cluster" && typeof raw.clusterId === "string" ? raw.clusterId : undefined,
          clusterPath:
            raw.kind === "cluster"
              ? normalizeTabPath(typeof raw.clusterPath === "string" ? raw.clusterPath : "/")
              : undefined,
          title: raw.title,
          clusterName: typeof raw.clusterName === "string" ? raw.clusterName : undefined,
          icon: typeof raw.icon === "string" ? raw.icon : undefined,
          isEphemeral: Boolean(raw.isEphemeral) && !raw.isPinned,
          isPinned: Boolean(raw.isPinned),
        });
      }

      // Ensure pinned tabs come first
      validTabs.sort((a, b) => Number(b.isPinned) - Number(a.isPinned));

      this.state.tabs.replace(validTabs);

      if (model.activeTabId && validTabs.some((tab) => tab.id === model.activeTabId)) {
        this.state.activeTabId.set(model.activeTabId);
      } else {
        this.state.activeTabId.set(validTabs[0]?.id ?? null);
      }
    });
  }

  toJSON(): TabsStoreModel {
    return {
      tabs: toJS(this.state.tabs),
      activeTabId: this.state.activeTabId.get(),
    };
  }
}
