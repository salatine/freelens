/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

export type TabKind = "cluster" | "page";

export type TabOpenMode = "ephemeral" | "persistent";

export interface AppTab {
  id: string;
  kind: TabKind;
  rootUrl: string;
  clusterId?: string;
  clusterPath?: string;
  title: string;
  clusterName?: string;
  icon?: string;
  isEphemeral: boolean;
  isPinned: boolean;
}

export interface OpenTabInput {
  kind: TabKind;
  rootUrl: string;
  clusterId?: string;
  clusterPath?: string;
  title: string;
  clusterName?: string;
  icon?: string;
  mode?: TabOpenMode;
  allowDuplicate?: boolean;
}

export interface TabsStoreModel {
  tabs: AppTab[];
  activeTabId: string | null;
}

export interface ClosedTabEntry {
  tab: Omit<AppTab, "id">;
  index: number;
}

export interface NavigateClusterForTabPayload {
  clusterId: string;
  url: string;
  tabId: string;
}

export type TabActionPayload =
  | { action: "close-active" }
  | { action: "new-tab" }
  | { action: "reopen-closed" }
  | { action: "next-tab" }
  | { action: "prev-tab" }
  | { action: "select-index"; index: number }
  | { action: "promote-active" }
  | {
      action: "open-cluster-route";
      clusterId: string;
      clusterPath: string;
      title: string;
      clusterName?: string;
      icon?: string;
      mode?: TabOpenMode;
    };
