/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { getMessageChannel } from "@freelensapp/messaging";

import type { NavigateClusterForTabPayload, TabActionPayload } from "./types";

export const navigateClusterForTabToMainChannel = getMessageChannel<NavigateClusterForTabPayload>(
  "tabs:navigate-in-cluster:to-main",
);

export const navigateClusterForTabToRendererChannel = getMessageChannel<NavigateClusterForTabPayload>(
  "tabs:navigate-in-cluster:to-renderer",
);

export const tabActionToMainChannel = getMessageChannel<TabActionPayload>("tabs:action:to-main");

export const tabActionToRendererChannel = getMessageChannel<TabActionPayload>("tabs:action:to-renderer");
