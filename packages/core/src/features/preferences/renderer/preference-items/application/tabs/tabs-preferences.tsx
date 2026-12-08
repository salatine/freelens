/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { withInjectables } from "@ogre-tools/injectable-react";
import { observer } from "mobx-react";
import { SubTitle } from "../../../../../../renderer/components/layout/sub-title";
import { Switch } from "../../../../../../renderer/components/switch";
import userPreferencesStateInjectable from "../../../../../user-preferences/common/state.injectable";

import type { UserPreferencesState } from "../../../../../user-preferences/common/state.injectable";

interface Dependencies {
  state: UserPreferencesState;
}

const NonInjectedTabsPreferences = observer(({ state }: Dependencies) => {
  const tabsEnabled = state.tabsEnabled !== false;

  return (
    <section id="tabs">
      <SubTitle title="Tabs" />
      <div className="flex flex-col gap-3">
        <Switch
          checked={tabsEnabled}
          onChange={() => {
            state.tabsEnabled = !tabsEnabled;
          }}
        >
          Show tab bar for switching between cluster views and pages
        </Switch>
        <Switch
          checked={Boolean(state.contextualTabFiltering)}
          disabled={!tabsEnabled}
          onChange={() => {
            state.contextualTabFiltering = !state.contextualTabFiltering;
          }}
        >
          Contextual tab filtering (show only tabs for the active cluster or context)
        </Switch>
      </div>
    </section>
  );
});

export const TabsPreferences = withInjectables<Dependencies>(NonInjectedTabsPreferences, {
  getProps: (di) => ({
    state: di.inject(userPreferencesStateInjectable),
  }),
});
