/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { observable } from "mobx";
import { beforeEach, describe, expect, it } from "vitest";
import { TabsStore } from "./tabs-store";

import type { TabsState } from "./state.injectable";

function createTestStore(): TabsStore {
  const state: TabsState = {
    tabs: observable.array(),
    activeTabId: observable.box<string | null>(null),
    closedTabs: observable.array(),
    lastActiveTabByCluster: observable.map(),
  };

  let counter = 0;

  return new TabsStore(state, () => `tab-${++counter}`);
}

describe("TabsStore", () => {
  let store: TabsStore;

  beforeEach(() => {
    store = createTestStore();
  });

  describe("ephemeral and persistent tabs", () => {
    it("opens the first tab as ephemeral by default", () => {
      const tab = store.openTab({
        kind: "page",
        rootUrl: "/welcome",
        title: "Welcome",
        icon: "home",
      });

      expect(tab.isEphemeral).toBe(true);
      expect(tab.isPinned).toBe(false);
      expect(store.tabs).toHaveLength(1);
      expect(store.activeTabId).toBe(tab.id);
    });

    it("replaces an existing ephemeral tab on subsequent single-click navigation", () => {
      const first = store.openTab({
        kind: "page",
        rootUrl: "/welcome",
        title: "Welcome",
      });
      const second = store.openTab({
        kind: "page",
        rootUrl: "/catalog",
        title: "Catalog",
      });

      expect(store.tabs).toHaveLength(1);
      expect(second.id).toBe(first.id);
      expect(second.rootUrl).toBe("/catalog");
      expect(second.title).toBe("Catalog");
      expect(second.isEphemeral).toBe(true);
    });

    it("opens a new ephemeral tab instead of replacing a persistent tab", () => {
      const first = store.openTab({
        kind: "page",
        rootUrl: "/welcome",
        title: "Welcome",
      });

      store.makePersistent(first.id);

      const second = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        clusterName: "prod",
      });

      expect(store.tabs).toHaveLength(2);
      expect(first.isEphemeral).toBe(false);
      expect(second.isEphemeral).toBe(true);
      expect(store.activeTabId).toBe(second.id);
    });

    it("activates an already-open tab without duplicating or downgrading it to ephemeral", () => {
      const pods = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        clusterName: "prod",
        mode: "persistent",
      });

      store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/deployments",
        title: "Deployments",
        clusterName: "prod",
      });

      const reopened = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods/",
        title: "Pods",
        clusterName: "prod",
        mode: "ephemeral",
      });

      expect(store.tabs).toHaveLength(2);
      expect(reopened.id).toBe(pods.id);
      expect(reopened.isEphemeral).toBe(false);
      expect(store.activeTabId).toBe(pods.id);
    });

    it("promotes an existing ephemeral tab to persistent when reopened in persistent mode", () => {
      const pods = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        mode: "ephemeral",
      });

      expect(pods.isEphemeral).toBe(true);

      store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        mode: "persistent",
      });

      expect(pods.isEphemeral).toBe(false);
      expect(store.tabs).toHaveLength(1);
    });
  });

  describe("pinning, duplicating, and reordering", () => {
    it("pins a tab to the left group and marks it persistent", () => {
      const first = store.openTab({ kind: "page", rootUrl: "/welcome", title: "Welcome", mode: "persistent" });
      const second = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "ephemeral" });

      store.togglePin(second.id);

      expect(store.tabs.map((t) => t.id)).toEqual([second.id, first.id]);
      expect(second.isPinned).toBe(true);
      expect(second.isEphemeral).toBe(false);

      store.togglePin(second.id);

      expect(second.isPinned).toBe(false);
      expect(store.tabs.map((t) => t.id)).toEqual([second.id, first.id]);
    });

    it("duplicates a tab as a new persistent unpinned tab next to the source", () => {
      const first = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        clusterName: "prod",
        mode: "ephemeral",
      });
      const dup = store.duplicateTab(first.id);

      expect(dup).toBeDefined();
      expect(dup?.id).not.toBe(first.id);
      expect(dup?.isEphemeral).toBe(false);
      expect(dup?.isPinned).toBe(false);
      expect(dup?.clusterPath).toBe("/pods");
      expect(store.tabs).toHaveLength(2);
      expect(store.activeTabId).toBe(dup?.id);
    });

    it("reorders unpinned tabs and promotes dragged ephemeral tabs to persistent", () => {
      const t1 = store.openTab({ kind: "page", rootUrl: "/welcome", title: "Welcome", mode: "persistent" });
      const t2 = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });
      const t3 = store.openTab({ kind: "page", rootUrl: "/extensions", title: "Extensions", mode: "ephemeral" });

      store.reorderTabs(t3.id, t1.id);

      expect(store.tabs.map((t) => t.id)).toEqual([t3.id, t1.id, t2.id]);
      expect(t3.isEphemeral).toBe(false);
    });

    it("prevents reordering across the pinned/unpinned boundary", () => {
      const t1 = store.openTab({ kind: "page", rootUrl: "/welcome", title: "Welcome", mode: "persistent" });
      const t2 = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });

      store.togglePin(t1.id);
      store.reorderTabs(t2.id, t1.id);

      expect(store.tabs.map((t) => t.id)).toEqual([t1.id, t2.id]);
    });
  });

  describe("closing and reopening tabs", () => {
    it("closes active tab, selects neighbor, and reopens it with reopenLastClosedTab", () => {
      const t1 = store.openTab({ kind: "page", rootUrl: "/welcome", title: "Welcome", mode: "persistent" });
      const t2 = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });
      const t3 = store.openTab({ kind: "page", rootUrl: "/extensions", title: "Extensions", mode: "persistent" });

      store.activateTab(t2.id);
      const next = store.closeTab(t2.id);

      expect(next?.id).toBe(t3.id);
      expect(store.tabs.map((t) => t.id)).toEqual([t1.id, t3.id]);
      expect(store.canReopenClosedTab).toBe(true);

      const restored = store.reopenLastClosedTab();

      expect(restored?.rootUrl).toBe("/catalog");
      expect(restored?.isEphemeral).toBe(false);
      expect(store.tabs.map((t) => t.rootUrl)).toEqual(["/welcome", "/catalog", "/extensions"]);
      expect(store.activeTabId).toBe(restored?.id);
    });

    it("skips deleted clusters when reopening closed tabs", () => {
      const t1 = store.openTab({ kind: "page", rootUrl: "/welcome", title: "Welcome", mode: "persistent" });
      const c1 = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/deleted",
        clusterId: "deleted",
        clusterPath: "/pods",
        title: "Pods",
        mode: "persistent",
      });

      store.closeTab(t1.id);
      store.closeTab(c1.id);

      const restored = store.reopenLastClosedTab((id) => id !== "deleted");

      expect(restored?.rootUrl).toBe("/welcome");
    });

    it("preserves pinned tabs on closeOtherTabs, closeTabsToTheRight, closeTabsToTheLeft, and closeAllTabs", () => {
      const pinned = store.openTab({ kind: "page", rootUrl: "/welcome", title: "Welcome", mode: "persistent" });
      const a = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });
      const b = store.openTab({ kind: "page", rootUrl: "/extensions", title: "Extensions", mode: "persistent" });
      store.openTab({ kind: "page", rootUrl: "/preferences", title: "Preferences", mode: "persistent" });

      store.togglePin(pinned.id);

      store.closeTabsToTheRight(b.id);
      expect(store.tabs.map((t) => t.id)).toEqual([pinned.id, a.id, b.id]);

      store.closeTabsToTheLeft(b.id);
      expect(store.tabs.map((t) => t.id)).toEqual([pinned.id, b.id]);

      store.openTab({ kind: "page", rootUrl: "/add-cluster", title: "Add Cluster", mode: "persistent" });
      store.closeOtherTabs(b.id);
      expect(store.tabs.map((t) => t.id)).toEqual([pinned.id, b.id]);

      store.closeAllTabs();
      expect(store.tabs.map((t) => t.id)).toEqual([pinned.id]);
      expect(store.activeTabId).toBe(pinned.id);
    });
  });

  describe("contextual tab filtering", () => {
    it("filters tabs by active cluster while keeping pinned tabs visible", () => {
      const catalog = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });
      const c1Pods = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        mode: "persistent",
      });
      const c2Nodes = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c2",
        clusterId: "c2",
        clusterPath: "/nodes",
        title: "Nodes",
        mode: "persistent",
      });

      expect(store.getVisibleTabs(false, "c1").map((t) => t.id)).toEqual([catalog.id, c1Pods.id, c2Nodes.id]);
      expect(store.getHiddenTabCount(false, "c1")).toBe(0);

      expect(store.getVisibleTabs(true, "c1").map((t) => t.id)).toEqual([c1Pods.id]);
      expect(store.getHiddenTabCount(true, "c1")).toBe(2);

      // Pinning catalog keeps it visible even when filtered to c1
      store.togglePin(catalog.id);
      expect(store.getVisibleTabs(true, "c1").map((t) => t.id)).toEqual([catalog.id, c1Pods.id]);
      expect(store.getHiddenTabCount(true, "c1")).toBe(1);

      // On a global page (activeClusterId = undefined), only page + pinned tabs are shown
      expect(store.getVisibleTabs(true, undefined).map((t) => t.id)).toEqual([catalog.id]);
      expect(store.getHiddenTabCount(true, undefined)).toBe(2);
    });
  });

  describe("cluster lifecycle and persistence", () => {
    it("updates cluster name and removes tabs when a cluster is deleted", () => {
      const page = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });
      const c1 = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        clusterName: "old-name",
        mode: "persistent",
      });

      store.updateClusterName("c1", "new-name");
      expect(c1.clusterName).toBe("new-name");

      const next = store.removeTabsForCluster("c1");

      expect(store.tabs.map((t) => t.id)).toEqual([page.id]);
      expect(next?.id).toBe(page.id);
    });

    it("serializes and restores tabs cleanly via toJSON and loadFromModel", () => {
      const t1 = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });
      const t2 = store.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        clusterName: "prod",
        mode: "persistent",
      });

      store.togglePin(t2.id);

      const serialized = store.toJSON();
      const restoredStore = createTestStore();

      restoredStore.loadFromModel(serialized);

      expect(restoredStore.tabs).toHaveLength(2);
      expect(restoredStore.tabs[0].id).toBe(t2.id);
      expect(restoredStore.tabs[0].isPinned).toBe(true);
      expect(restoredStore.tabs[1].id).toBe(t1.id);
      expect(restoredStore.activeTabId).toBe(t2.id);
    });

    it("cycles tabs with wrap-around via getRelativeTab", () => {
      const t1 = store.openTab({ kind: "page", rootUrl: "/welcome", title: "Welcome", mode: "persistent" });
      const t2 = store.openTab({ kind: "page", rootUrl: "/catalog", title: "Catalog", mode: "persistent" });
      const t3 = store.openTab({ kind: "page", rootUrl: "/extensions", title: "Extensions", mode: "persistent" });

      store.activateTab(t3.id);
      expect(store.getRelativeTab(1)?.id).toBe(t1.id);
      expect(store.getRelativeTab(-1)?.id).toBe(t2.id);

      store.activateTab(t1.id);
      expect(store.getRelativeTab(-1)?.id).toBe(t3.id);
    });
  });
});
