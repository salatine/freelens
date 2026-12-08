/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getGlobalOverride } from "@freelensapp/test-utils";
import getRandomTabIdInjectable from "./get-random-tab-id.injectable";

export default getGlobalOverride(getRandomTabIdInjectable, () => () => "some-irrelevant-random-id");
