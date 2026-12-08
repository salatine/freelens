/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { act, fireEvent, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { beforeEach, describe, expect, it } from "vitest";
import navigateToCatalogInjectable from "../../common/front-end-routing/routes/catalog/navigate-to-catalog.injectable";
import navigateToExtensionsInjectable from "../../common/front-end-routing/routes/extensions/navigate-to-extensions.injectable";
import platformInjectable from "../../common/vars/platform.injectable";
import { getApplicationBuilder } from "../../renderer/components/test-utils/get-application-builder";
import userPreferencesStateInjectable from "../user-preferences/common/state.injectable";
import tabsStoreInjectable from "./common/tabs-store.injectable";

import type { RenderResult } from "@testing-library/react";

import type { ApplicationBuilder } from "../../renderer/components/test-utils/get-application-builder";

describe("Tabs feature", () => {
  let builder: ApplicationBuilder;
  let rendered: RenderResult;

  beforeEach(async () => {
    builder = getApplicationBuilder();
    builder.beforeWindowStart(({ windowDi }) => {
      windowDi.override(platformInjectable, () => "darwin");
    });

    rendered = await builder.render();
  });

  it("renders the tab bar with an initial ephemeral Welcome tab", () => {
    const tabBar = rendered.getByTestId("app-tab-bar");

    expect(tabBar).toBeInTheDocument();

    const tabs = rendered.getAllByRole("tab");

    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toHaveTextContent("Welcome");
    expect(tabs[0]).toHaveAttribute("data-tab-active", "true");
    expect(tabs[0]).toHaveAttribute("data-tab-ephemeral", "true");
  });

  it("replaces an ephemeral tab on single navigation, and opens a new tab once persistent", () => {
    const navigateToCatalog = builder.applicationWindow.only.di.inject(navigateToCatalogInjectable);
    const navigateToExtensions = builder.applicationWindow.only.di.inject(navigateToExtensionsInjectable);

    const getAppTabs = () => within(rendered.getByTestId("app-tab-bar")).getAllByRole("tab");

    // Navigating while Welcome is ephemeral replaces Welcome in place
    act(() => {
      navigateToCatalog();
    });

    let tabs = getAppTabs();

    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toHaveTextContent("Catalog");
    expect(tabs[0]).toHaveAttribute("data-tab-ephemeral", "true");

    // Double-clicking the tab makes it persistent
    fireEvent.doubleClick(tabs[0]);
    expect(tabs[0]).toHaveAttribute("data-tab-ephemeral", "false");

    // Now navigating to Extensions opens a second tab instead of replacing Catalog
    act(() => {
      navigateToExtensions();
    });

    tabs = getAppTabs();
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveTextContent("Catalog");
    expect(tabs[1]).toHaveTextContent("Extensions");
    expect(tabs[1]).toHaveAttribute("data-tab-active", "true");
    expect(tabs[1]).toHaveAttribute("data-tab-ephemeral", "true");
  });

  it("opens a new persistent Catalog tab when clicking the New Tab button", () => {
    const newTabButton = rendered.getByTestId("tab-bar-new-tab");

    fireEvent.click(newTabButton);

    const tabs = rendered.getAllByRole("tab");

    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveTextContent("Welcome");
    expect(tabs[1]).toHaveTextContent("Catalog");
    expect(tabs[1]).toHaveAttribute("data-tab-ephemeral", "false");
    expect(tabs[1]).toHaveAttribute("data-tab-active", "true");
  });

  it("supports keyboard shortcuts for new tab, close tab, reopen closed tab, and switching tabs", () => {
    const tabsStore = builder.applicationWindow.only.di.inject(tabsStoreInjectable);

    // Cmd+T opens a new Catalog tab
    fireEvent.keyDown(window, { code: "KeyT", metaKey: true });
    expect(tabsStore.tabs).toHaveLength(2);
    expect(tabsStore.activeTab?.title).toBe("Catalog");

    // Ctrl+Tab cycles to Welcome
    fireEvent.keyDown(window, { code: "Tab", ctrlKey: true });
    expect(tabsStore.activeTab?.title).toBe("Welcome");

    // Cmd+2 selects the 2nd tab (Catalog)
    fireEvent.keyDown(window, { code: "Digit2", metaKey: true });
    expect(tabsStore.activeTab?.title).toBe("Catalog");

    // Cmd+W closes Catalog
    fireEvent.keyDown(window, { code: "KeyW", metaKey: true });
    expect(tabsStore.tabs).toHaveLength(1);
    expect(tabsStore.activeTab?.title).toBe("Welcome");

    // Cmd+Shift+T reopens Catalog
    fireEvent.keyDown(window, { code: "KeyT", metaKey: true, shiftKey: true });
    expect(tabsStore.tabs).toHaveLength(2);
    expect(tabsStore.activeTab?.title).toBe("Catalog");
  });

  it("toggles contextual tab filtering and displays hidden tab count badge", () => {
    const tabsStore = builder.applicationWindow.only.di.inject(tabsStoreInjectable);

    act(() => {
      tabsStore.openTab({
        kind: "cluster",
        rootUrl: "/cluster/c1",
        clusterId: "c1",
        clusterPath: "/pods",
        title: "Pods",
        clusterName: "prod",
        mode: "persistent",
      });

      // Activate Welcome (global page) so activeClusterId is undefined
      const welcomeTab = tabsStore.tabs.find((t) => t.title === "Welcome");

      expect(welcomeTab).toBeDefined();
      if (welcomeTab) {
        tabsStore.activateTab(welcomeTab.id);
      }
    });

    expect(rendered.getAllByRole("tab")).toHaveLength(2);

    const filterButton = rendered.getByTestId("tab-bar-contextual-filter");

    fireEvent.click(filterButton);

    expect(rendered.getAllByRole("tab")).toHaveLength(1);
    expect(rendered.getByTestId("tab-bar-hidden-count")).toHaveTextContent("1");
  });

  it("hides the tab bar when tabsEnabled preference is disabled", () => {
    const preferences = builder.applicationWindow.only.di.inject(userPreferencesStateInjectable);

    expect(rendered.queryByTestId("app-tab-bar")).toBeInTheDocument();

    act(() => {
      runInAction(() => {
        preferences.tabsEnabled = false;
      });
    });

    expect(rendered.queryByTestId("app-tab-bar")).not.toBeInTheDocument();
  });
});
