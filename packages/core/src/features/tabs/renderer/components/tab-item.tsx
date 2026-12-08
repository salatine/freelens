/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon } from "@freelensapp/icon";
import { Tooltip, TooltipPosition } from "@freelensapp/tooltip";
import { cssNames, isMiddleClick, prevDefault } from "@freelensapp/utilities";
import { observer } from "mobx-react";
import { useState } from "react";
import { Menu, MenuItem } from "../../../../renderer/components/menu";
import styles from "./tab-item.module.scss";

import type { CSSProperties } from "react";

import type { AppTab } from "../../common/types";

export interface AppTabItemProps {
  tab: AppTab;
  isActive: boolean;
  showClusterBadge: boolean;
  hasOtherUnpinnedTabs: boolean;
  hasUnpinnedTabsToLeft: boolean;
  hasUnpinnedTabsToRight: boolean;
  hasAnyUnpinnedTabs: boolean;
  canReopenClosedTab: boolean;
  isMac: boolean;
  onActivate: (tabId: string) => void;
  onClose: (tabId: string) => void;
  onMakePersistent: (tabId: string) => void;
  onTogglePin: (tabId: string) => void;
  onDuplicate: (tabId: string) => void;
  onCloseOthers: (tabId: string) => void;
  onCloseToLeft: (tabId: string) => void;
  onCloseToRight: (tabId: string) => void;
  onCloseAll: () => void;
  onReopenClosed: () => void;
}

export const AppTabItem = observer(
  ({
    tab,
    isActive,
    showClusterBadge,
    hasOtherUnpinnedTabs,
    hasUnpinnedTabsToLeft,
    hasUnpinnedTabsToRight,
    hasAnyUnpinnedTabs,
    canReopenClosedTab,
    isMac,
    onActivate,
    onClose,
    onMakePersistent,
    onTogglePin,
    onDuplicate,
    onCloseOthers,
    onCloseToLeft,
    onCloseToRight,
    onCloseAll,
    onReopenClosed,
  }: AppTabItemProps) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
      id: tab.id,
    });

    const elementId = `app-tab-${tab.id}`;
    const style: CSSProperties = {
      transform: CSS.Transform.toString(transform),
      transition,
    };

    const tooltipLabel = tab.kind === "cluster" && tab.clusterName ? `${tab.clusterName} / ${tab.title}` : tab.title;

    const handleClose = prevDefault(() => {
      onClose(tab.id);
    });

    const handleMiddleClick = isMiddleClick((event) => {
      event.preventDefault();
      event.stopPropagation();

      if (!tab.isPinned) {
        onClose(tab.id);
      }
    });

    return (
      <>
        <div
          ref={setNodeRef}
          id={elementId}
          style={style}
          {...attributes}
          {...listeners}
          role="tab"
          aria-selected={isActive}
          className={cssNames(styles.tabItem, {
            [styles.active]: isActive,
            [styles.pinned]: tab.isPinned,
            [styles.dragging]: isDragging,
          })}
          data-testid={`app-tab-${tab.id}`}
          data-tab-active={isActive}
          data-tab-ephemeral={tab.isEphemeral}
          data-tab-pinned={tab.isPinned}
          onClick={() => onActivate(tab.id)}
          onDoubleClick={() => {
            if (tab.isEphemeral) {
              onMakePersistent(tab.id);
            }
          }}
          onAuxClick={handleMiddleClick}
          onContextMenu={() => setMenuOpen(true)}
        >
          {tab.isPinned && <Icon material="push_pin" size={12} className={styles.pinIcon} />}
          {tab.icon && <Icon material={tab.icon} size={14} className={styles.tabIcon} />}
          {showClusterBadge && tab.kind === "cluster" && tab.clusterName && (
            <span className={styles.clusterBadge} data-testid={`app-tab-cluster-badge-${tab.id}`}>
              {tab.clusterName}
            </span>
          )}
          <span
            className={cssNames(styles.title, {
              [styles.ephemeral]: tab.isEphemeral,
            })}
          >
            {tab.title}
          </span>
          {!tab.isPinned && (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Close ${tab.title}`}
              className={styles.closeButton}
              data-testid={`app-tab-close-${tab.id}`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={handleClose}
            >
              <Icon material="close" size={13} tooltip={`Close (${isMac ? "⌘W" : "Ctrl+W"})`} />
            </span>
          )}
          <Tooltip
            targetId={elementId}
            preferredPositions={[TooltipPosition.BOTTOM, TooltipPosition.BOTTOM_LEFT]}
            style={{ transitionDelay: "700ms" }}
          >
            <div>{tooltipLabel}</div>
            {tab.isEphemeral && <div>Double-click to keep open</div>}
          </Tooltip>
        </div>

        <Menu
          usePortal
          htmlFor={elementId}
          isOpen={menuOpen}
          open={() => setMenuOpen(true)}
          close={() => setMenuOpen(false)}
          toggleEvent="contextmenu"
          data-testid={`app-tab-context-menu-${tab.id}`}
        >
          {tab.isEphemeral && (
            <MenuItem onClick={() => onMakePersistent(tab.id)}>
              <Icon material="tab" size={16} />
              Keep Open
            </MenuItem>
          )}
          <MenuItem onClick={() => onTogglePin(tab.id)}>
            <Icon material="push_pin" size={16} />
            {tab.isPinned ? "Unpin Tab" : "Pin Tab"}
          </MenuItem>
          <MenuItem onClick={() => onDuplicate(tab.id)}>
            <Icon material="content_copy" size={16} />
            Duplicate Tab
          </MenuItem>
          <div className={styles.menuDivider} />
          <MenuItem onClick={() => onClose(tab.id)}>Close</MenuItem>
          <MenuItem onClick={() => onCloseOthers(tab.id)} disabled={!hasOtherUnpinnedTabs}>
            Close Other Tabs
          </MenuItem>
          <MenuItem onClick={() => onCloseToLeft(tab.id)} disabled={!hasUnpinnedTabsToLeft}>
            Close Tabs to the Left
          </MenuItem>
          <MenuItem onClick={() => onCloseToRight(tab.id)} disabled={!hasUnpinnedTabsToRight}>
            Close Tabs to the Right
          </MenuItem>
          <MenuItem onClick={() => onCloseAll()} disabled={!hasAnyUnpinnedTabs}>
            Close All Tabs
          </MenuItem>
          <div className={styles.menuDivider} />
          <MenuItem onClick={() => onReopenClosed()} disabled={!canReopenClosedTab}>
            Reopen Closed Tab
          </MenuItem>
        </Menu>
      </>
    );
  },
);
