/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getInjectable } from "@ogre-tools/injectable";
import { compareStructural } from "mobx";
import storeMigrationVersionInjectable from "../../../common/vars/store-migration-version.injectable";
import createPersistentStorageInjectable from "../../persistent-storage/common/create.injectable";
import tabsStoreInjectable from "./tabs-store.injectable";

import type { TabsStoreModel } from "./types";

const tabsPersistentStorageInjectable = getInjectable({
  id: "tabs-persistent-storage",
  instantiate: (di) => {
    const createPersistentStorage = di.inject(createPersistentStorageInjectable);
    const tabsStore = di.inject(tabsStoreInjectable);

    return createPersistentStorage<TabsStoreModel>({
      configName: "freelens-tabs-store",
      accessPropertiesByDotNotation: false,
      syncOptions: {
        equals: compareStructural,
      },
      projectVersion: di.inject(storeMigrationVersionInjectable),
      fromStore: (data) => {
        tabsStore.loadFromModel(data);
      },
      toJSON: () => tabsStore.toJSON(),
    });
  },
});

export default tabsPersistentStorageInjectable;
