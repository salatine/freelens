/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import type { SidebarItemDeclaration } from "@freelensapp/cluster-sidebar";

import type { CatalogEntityRegistry } from "../../../renderer/api/catalog/entity/registry";

export interface ResolvedPageMeta {
  title: string;
  icon: string;
}

function formatSlug(segment: string): string {
  return decodeURIComponent(segment)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function resolveRootPageMeta(pathname: string, entityRegistry: CatalogEntityRegistry): ResolvedPageMeta {
  const cleanPath = pathname.split("?")[0] || "/";

  if (cleanPath === "/" || cleanPath === "/welcome" || cleanPath.startsWith("/welcome/")) {
    return { title: "Welcome", icon: "home" };
  }

  if (cleanPath === "/catalog" || cleanPath.startsWith("/catalog/")) {
    return { title: "Catalog", icon: "view_list" };
  }

  if (cleanPath === "/preferences" || cleanPath.startsWith("/preferences/")) {
    return { title: "Preferences", icon: "settings" };
  }

  if (cleanPath === "/extensions" || cleanPath.startsWith("/extensions/")) {
    return { title: "Extensions", icon: "extension" };
  }

  if (cleanPath === "/add-cluster" || cleanPath.startsWith("/add-cluster/")) {
    return { title: "Add Cluster", icon: "add_circle_outline" };
  }

  if (cleanPath === "/terminal" || cleanPath.startsWith("/terminal/")) {
    return { title: "Terminal", icon: "terminal" };
  }

  const entitySettingsMatch = /^\/entity\/([^/]+)\/settings/.exec(cleanPath);

  if (entitySettingsMatch) {
    const entityId = decodeURIComponent(entitySettingsMatch[1]);
    const entity = entityRegistry.getById(entityId);
    const title = entity ? `${entity.getName()} Settings` : "Entity Settings";

    return { title, icon: "tune" };
  }

  const segments = cleanPath.split("/").filter(Boolean);

  if (segments[0] === "extension" && segments.length >= 2) {
    const last = segments[segments.length - 1];

    return { title: formatSlug(last), icon: "extension" };
  }

  if (segments.length > 0) {
    return { title: formatSlug(segments[segments.length - 1]), icon: "article" };
  }

  return { title: "Home", icon: "home" };
}

const clusterSectionIcons: Record<string, string> = {
  "cluster-overview": "dashboard",
  nodes: "memory",
  workloads: "layers",
  config: "tune",
  network: "device_hub",
  storage: "storage",
  namespaces: "workspaces",
  events: "event_note",
  helm: "widgets",
  "user-management": "security",
  "custom-resources": "extension",
  favorites: "star",
};

function findActiveSidebarItem(
  items: SidebarItemDeclaration[],
  parentId?: string,
): { item: SidebarItemDeclaration; rootId: string } | undefined {
  for (const item of items) {
    const rootId = parentId ?? item.id;

    if (item.children.length > 0) {
      const activeChild = findActiveSidebarItem(item.children, rootId);

      if (activeChild) {
        return activeChild;
      }
    }

    if (item.isActive.get()) {
      return { item, rootId };
    }
  }

  return undefined;
}

export function resolveClusterPageMeta(pathname: string, sidebarItems: SidebarItemDeclaration[]): ResolvedPageMeta {
  const cleanPath = pathname.split("?")[0] || "/";
  const activeMatch = findActiveSidebarItem(sidebarItems);

  if (activeMatch) {
    const title =
      typeof activeMatch.item.title === "string" && activeMatch.item.title.trim()
        ? activeMatch.item.title.trim()
        : undefined;
    const icon = clusterSectionIcons[activeMatch.item.id] ?? clusterSectionIcons[activeMatch.rootId] ?? "dns";

    if (title) {
      return { title, icon };
    }
  }

  if (cleanPath === "/" || cleanPath === "/overview") {
    return { title: "Overview", icon: "dashboard" };
  }

  const segments = cleanPath.split("/").filter(Boolean);

  if (segments.length > 0) {
    return { title: formatSlug(segments[segments.length - 1]), icon: "dns" };
  }

  return { title: "Overview", icon: "dashboard" };
}
