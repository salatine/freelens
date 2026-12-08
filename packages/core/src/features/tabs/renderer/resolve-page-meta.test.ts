/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { computed } from "mobx";
import { describe, expect, it } from "vitest";
import { resolveClusterPageMeta, resolveRootPageMeta } from "./resolve-page-meta";

import type { SidebarItemDeclaration } from "@freelensapp/cluster-sidebar";

import type { CatalogEntityRegistry } from "../../../renderer/api/catalog/entity/registry";

describe("resolveRootPageMeta", () => {
  const emptyRegistry = {
    getById: () => undefined,
  } as unknown as CatalogEntityRegistry;

  it("resolves known root pages", () => {
    expect(resolveRootPageMeta("/welcome", emptyRegistry)).toEqual({ title: "Welcome", icon: "home" });
    expect(resolveRootPageMeta("/catalog", emptyRegistry)).toEqual({ title: "Catalog", icon: "view_list" });
    expect(resolveRootPageMeta("/preferences/application", emptyRegistry)).toEqual({
      title: "Preferences",
      icon: "settings",
    });
    expect(resolveRootPageMeta("/extensions", emptyRegistry)).toEqual({ title: "Extensions", icon: "extension" });
    expect(resolveRootPageMeta("/add-cluster", emptyRegistry)).toEqual({
      title: "Add Cluster",
      icon: "add_circle_outline",
    });
  });

  it("resolves entity settings with entity name when available", () => {
    const registry = {
      getById: (id: string) => (id === "c1" ? { getName: () => "prod-cluster" } : undefined),
    } as unknown as CatalogEntityRegistry;

    expect(resolveRootPageMeta("/entity/c1/settings", registry)).toEqual({
      title: "prod-cluster Settings",
      icon: "tune",
    });
    expect(resolveRootPageMeta("/entity/unknown/settings", registry)).toEqual({
      title: "Entity Settings",
      icon: "tune",
    });
  });
});

describe("resolveClusterPageMeta", () => {
  it("resolves title and icon from the active nested sidebar item", () => {
    const sidebarItems: SidebarItemDeclaration[] = [
      {
        id: "workloads",
        parentId: null,
        title: "Workloads",
        onClick: () => {},
        isActive: computed(() => true),
        isVisible: computed(() => true),
        isHiddenInTree: computed(() => false),
        children: [
          {
            id: "pods",
            parentId: "workloads",
            title: "Pods",
            onClick: () => {},
            isActive: computed(() => true),
            isVisible: computed(() => true),
            isHiddenInTree: computed(() => false),
            children: [],
          },
        ],
      },
    ];

    expect(resolveClusterPageMeta("/pods", sidebarItems)).toEqual({
      title: "Pods",
      icon: "layers",
    });
  });

  it("falls back to formatting the URL path when no sidebar item matches", () => {
    expect(resolveClusterPageMeta("/overview", [])).toEqual({
      title: "Overview",
      icon: "dashboard",
    });
    expect(resolveClusterPageMeta("/custom-resources/example.io/v1/my-widgets", [])).toEqual({
      title: "My Widgets",
      icon: "dns",
    });
  });
});
