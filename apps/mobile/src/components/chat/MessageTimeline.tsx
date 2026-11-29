import { useTheme } from "@/hooks/use-theme";
import { t } from "../../i18n";
import type { ChatMessage } from "codex-relay/api-schema";
import {
  type LegendListRef,
  type LegendListMetrics,
  type LegendListRenderItemProps,
  type MaintainScrollAtEndOptions,
  type MaintainVisibleContentPositionConfig,
} from "@legendapp/list/react-native";
import { KeyboardAwareLegendList } from "@legendapp/list/keyboard";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Icon } from "@/components/ui/icon";
import { Spacing } from "@/constants/theme";
import { hapticSelection } from "@/lib/haptics";

import { MessageBubble } from "./MessageBubble";
import { messageItemType, messageKeyExtractor } from "./timeline-message-items";
import { TurnActivityRow } from "./TurnActivityRow";
import { buildTimelineRows, type TimelineRow } from "./turn-activity";
import type { WorkspaceMarkdownPreviewTarget } from "./workspace-preview/markdown-target";
import { RunningFooter } from "./RunningFooter";

export { implementablePlanId } from "./plan-progress";

const MESSAGE_ESTIMATED_ITEM_SIZE = 48;
const MAINTAIN_SCROLL_AT_END: MaintainScrollAtEndOptions = {
  animated: false,
  on: {
    dataChange: true,
    layout: true,
  },
};
const MAINTAIN_SCROLL_AT_END_WHILE_RUNNING: MaintainScrollAtEndOptions = {
  ...MAINTAIN_SCROLL_AT_END,
  on: { ...MAINTAIN_SCROLL_AT_END.on, itemLayout: true },
};
const MAINTAIN_VISIBLE_CONTENT_POSITION: MaintainVisibleContentPositionConfig<TimelineRow> = {
  data: false,
  size: true,
};
const MAINTAIN_SCROLL_AT_END_THRESHOLD = 0.1;
const TIMELINE_LOADING_ENTER = FadeIn.duration(140).easing(Easing.out(Easing.cubic));
const TIMELINE_LOADING_EXIT = FadeOut.duration(120).easing(Easing.out(Easing.cubic));
const SCROLL_TO_END_ENTER = FadeIn.duration(140).easing(Easing.out(Easing.cubic));
const SCROLL_TO_END_EXIT = FadeOut.duration(120).easing(Easing.out(Easing.cubic));
const TIMELINE_CONTENT_SETTLE_OFFSET = 10;

type ActivityViewport = {
  timelineKey: string;
  lastPromptId?: string;
  topPadding: number;
  minHeight?: number;
  holdScrollPosition: boolean;
};

export function MessageTimeline({
  bottomAccessoryHeight = 0,
  isLoading,
  isRunning,
  keyboardLayoutFrozen = false,
  messages,
  onKeyboardDismissRequest,
  onMessageCopied,
  onMessageRewind,
  onOpenMarkdownAttachment,
  threadId,
}: {
  bottomAccessoryHeight?: number;
  isLoading?: boolean;
  isRunning: boolean;
  keyboardLayoutFrozen?: boolean;
  messages: ChatMessage[];
  onKeyboardDismissRequest?: () => void;
  onMessageCopied?: () => void;
  onMessageRewind?: (message: ChatMessage) => void;
  onOpenMarkdownAttachment?: (target: WorkspaceMarkdownPreviewTarget) => void;
  threadId?: string;
}) {
  const theme = useTheme();
  const listRef = useRef<LegendListRef | null>(null);
  const removeAtEndListenerRef = useRef<(() => void) | null>(null);
  const contentHeightRef = useRef(0);
  const footerHeightRef = useRef(0);
  const { bottom } = useSafeAreaInsets();
  const rows = useMemo(() => buildTimelineRows(messages, isRunning), [messages, isRunning]);
  const timelineKey = threadId ?? "no-thread";
  const lastPromptId = messages.findLast((message) => message.role === "user")?.id;
  const [isAtEnd, setIsAtEnd] = useState(true);
  const [activityViewport, setActivityViewport] = useState<ActivityViewport>();
  const heldViewport =
    activityViewport?.timelineKey === timelineKey && activityViewport.lastPromptId === lastPromptId
      ? activityViewport
      : undefined;
  const [settledTimelineKey, setSettledTimelineKey] = useState<string | undefined>(undefined);
  const extraContentPadding = useSharedValue(0);
  const contentRevealProgress = useSharedValue(0);
  const hasRows = rows.length > 0;
  const isTimelineReady = !hasRows || settledTimelineKey === timelineKey;
  const showLoadingConversation = isLoading || (hasRows && !isTimelineReady);
  const timelineContentStyle = useAnimatedStyle(() => ({
    opacity: contentRevealProgress.value,
    transform: [{ translateY: TIMELINE_CONTENT_SETTLE_OFFSET * (1 - contentRevealProgress.value) }],
  }));

  useEffect(() => {
    extraContentPadding.value = withTiming(Math.max(0, bottomAccessoryHeight), {
      duration: 140,
      easing: Easing.out(Easing.cubic),
    });
  }, [bottomAccessoryHeight, extraContentPadding]);

  useEffect(() => {
    setIsAtEnd(true);
    setSettledTimelineKey(undefined);
    setActivityViewport(undefined);
  }, [timelineKey]);

  useEffect(
    () => () => {
      removeAtEndListenerRef.current?.();
    },
    [],
  );

  useEffect(() => {
    if (isLoading || !hasRows) {
      return;
    }
    let didCancel = false;
    let settleFrame: number | undefined;
    const layoutFrame = requestAnimationFrame(() => {
      settleFrame = requestAnimationFrame(() => {
        if (!didCancel) {
          setSettledTimelineKey(timelineKey);
        }
      });
    });
    return () => {
      didCancel = true;
      cancelAnimationFrame(layoutFrame);
      if (settleFrame !== undefined) {
        cancelAnimationFrame(settleFrame);
      }
    };
  }, [hasRows, isLoading, timelineKey]);

  useEffect(() => {
    contentRevealProgress.value = withTiming(showLoadingConversation ? 0 : 1, {
      duration: showLoadingConversation ? 120 : 260,
      easing: Easing.out(Easing.cubic),
    });
  }, [contentRevealProgress, showLoadingConversation]);

  const holdActivityViewport = useCallback(
    (activityId: string, opening: boolean) => {
      const list = listRef.current?.getState();
      if (!list) {
        return;
      }
      const contentHeight = contentHeightRef.current;
      const lastIndex = list.data.length - 1;
      const rowsHeight = list.positionAtIndex(lastIndex) + list.sizeAtIndex(lastIndex);
      const topPadding =
        contentHeight <= list.scrollLength + 1 && Number.isFinite(rowsHeight)
          ? Math.max(0, contentHeight - rowsHeight - footerHeightRef.current - Spacing.two * 2)
          : 0;
      const activityIndex = list.indexByKey(`activity:${activityId}`);
      const activityHeight = activityIndex === undefined ? 0 : list.sizeAtIndex(activityIndex);
      const viewportEnd = Math.max(0, list.scroll) + list.scrollLength;
      // Preserve the scroll range only when a collapse could clamp the offset.
      const minHeight =
        !opening && viewportEnd + activityHeight > contentHeight
          ? Math.min(contentHeight, viewportEnd)
          : undefined;
      if (!isRunning && topPadding === 0 && minHeight === undefined) {
        return;
      }
      setActivityViewport((current) => {
        const previous =
          current?.timelineKey === timelineKey && current.lastPromptId === lastPromptId
            ? current
            : undefined;
        return {
          timelineKey,
          lastPromptId,
          holdScrollPosition: true,
          // A short conversation has extra space above its first row. Keep it while reading.
          topPadding: previous?.topPadding ?? topPadding,
          minHeight: minHeight ?? previous?.minHeight,
        };
      });
    },
    [isRunning, lastPromptId, timelineKey],
  );
  const handleContentSizeChange = useCallback((_width: number, height: number) => {
    contentHeightRef.current = height;
  }, []);
  const handleListMetricsChange = useCallback(({ footerSize }: LegendListMetrics) => {
    footerHeightRef.current = footerSize;
  }, []);
  const renderMessage = useCallback(
    ({ item, index }: LegendListRenderItemProps<TimelineRow>) =>
      item.type === "activity" ? (
        <TurnActivityRow
          activity={item.activity}
          onToggle={(opening) => holdActivityViewport(item.activity.id, opening)}
          onMessageCopied={onMessageCopied}
          onOpenMarkdownAttachment={onOpenMarkdownAttachment}
        />
      ) : (
        <MessageBubble
          followsTurnActivity={
            item.message.role === "assistant" &&
            item.message.kind === "chat" &&
            item.message.details?.delivery !== "async" &&
            rows[index - 1]?.type === "activity"
          }
          message={item.message}
          isThreadRunning={isRunning && item.message.kind === "thinking"}
          onMessageCopied={onMessageCopied}
          onMessageRewind={onMessageRewind}
          onOpenMarkdownAttachment={onOpenMarkdownAttachment}
        />
      ),
    [
      holdActivityViewport,
      isRunning,
      onMessageCopied,
      onMessageRewind,
      onOpenMarkdownAttachment,
      rows,
    ],
  );
  const handleTimelineLoad = useCallback(() => {
    requestAnimationFrame(() => {
      setSettledTimelineKey(timelineKey);
    });
  }, [timelineKey]);
  const handleListRef = useCallback((list: LegendListRef | null) => {
    removeAtEndListenerRef.current?.();
    listRef.current = list;
    if (!list) {
      return;
    }

    const listState = list.getState();
    setIsAtEnd(listState.isAtEnd);
    removeAtEndListenerRef.current = listState.listen("isAtEnd", setIsAtEnd);
  }, []);
  const handleScrollToEnd = useCallback(() => {
    hapticSelection();
    setActivityViewport(undefined);
    const list = listRef.current;
    requestAnimationFrame(() => {
      if (list && listRef.current === list) {
        void list.scrollToEnd({ animated: true }).catch(() => undefined);
      }
    });
  }, []);
  const handleScrollBeginDrag = useCallback(() => {
    setActivityViewport((current) =>
      current?.holdScrollPosition ? { ...current, holdScrollPosition: false } : current,
    );
  }, []);

  return (
    <View onTouchStart={onKeyboardDismissRequest} style={styles.transitionHost}>
      {!isLoading ? (
        rows.length === 0 && !isRunning ? (
          <Animated.View style={[styles.transitionScene, timelineContentStyle]}>
            <View style={styles.empty}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                {t("Send a message to start the conversation.")}
              </ThemedText>
            </View>
          </Animated.View>
        ) : (
          <Animated.View style={[styles.transitionScene, timelineContentStyle]}>
            <KeyboardAwareLegendList
              key={timelineKey}
              ref={handleListRef}
              alignItemsAtEnd={!heldViewport?.topPadding && !heldViewport?.minHeight}
              automaticallyAdjustContentInsets={false}
              contentInsetAdjustmentBehavior="never"
              contentInsetEndAdjustment={extraContentPadding}
              data={rows}
              estimatedItemSize={MESSAGE_ESTIMATED_ITEM_SIZE}
              freeze={keyboardLayoutFrozen}
              getItemType={(row) =>
                row.type === "activity" ? "activity" : messageItemType(row.message)
              }
              initialScrollAtEnd
              keyExtractor={(row) =>
                row.type === "activity"
                  ? `activity:${row.activity.id}`
                  : messageKeyExtractor(row.message)
              }
              renderItem={renderMessage}
              contentContainerStyle={[
                styles.content,
                heldViewport?.topPadding || heldViewport?.minHeight
                  ? {
                      minHeight: heldViewport.minHeight,
                      paddingTop: Spacing.two + heldViewport.topPadding,
                    }
                  : undefined,
              ]}
              keyboardDismissMode="interactive"
              keyboardLiftBehavior="whenAtEnd"
              keyboardOffset={bottom - 24}
              keyboardShouldPersistTaps="handled"
              // A disclosure changes row height while the reader is looking at that row.
              maintainScrollAtEnd={
                !heldViewport?.holdScrollPosition &&
                (isRunning ? MAINTAIN_SCROLL_AT_END_WHILE_RUNNING : MAINTAIN_SCROLL_AT_END)
              }
              maintainScrollAtEndThreshold={MAINTAIN_SCROLL_AT_END_THRESHOLD}
              maintainVisibleContentPosition={
                !heldViewport?.topPadding && MAINTAIN_VISIBLE_CONTENT_POSITION
              }
              onContentSizeChange={handleContentSizeChange}
              onLoad={handleTimelineLoad}
              onMetricsChange={handleListMetricsChange}
              onScrollBeginDrag={handleScrollBeginDrag}
              recycleItems={false}
              scrollEventThrottle={48}
              showsVerticalScrollIndicator={false}
              style={styles.list}
              ListFooterComponent={
                isRunning ? <RunningFooter /> : <View style={styles.listEndPad} />
              }
            />
          </Animated.View>
        )
      ) : null}
      {!showLoadingConversation && hasRows && !isAtEnd ? (
        <Animated.View
          entering={SCROLL_TO_END_ENTER}
          exiting={SCROLL_TO_END_EXIT}
          pointerEvents="box-none"
          style={styles.scrollToEndContainer}
        >
          <Pressable
            accessibilityLabel={t("Scroll to latest message")}
            accessibilityRole="button"
            hitSlop={8}
            onPress={handleScrollToEnd}
            style={({ pressed }) => [styles.scrollToEndButton, pressed && styles.pressed]}
          >
            <Icon name="expand" size={18} tintColor={theme.text} />
          </Pressable>
        </Animated.View>
      ) : null}
      {showLoadingConversation ? (
        <Animated.View
          key={`loading-${timelineKey}`}
          entering={TIMELINE_LOADING_ENTER}
          exiting={TIMELINE_LOADING_EXIT}
          style={styles.transitionScene}
        >
          <LoadingConversation />
        </Animated.View>
      ) : null}
    </View>
  );
}

function LoadingConversation() {
  const theme = useTheme();
  return (
    <View style={styles.empty} accessibilityRole="progressbar">
      <ActivityIndicator color={theme.textSecondary} />
      <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
        {t("Loading conversation…")}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  content: {
    paddingBottom: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
  empty: {
    alignItems: "center",
    flex: 1,
    gap: Spacing.two,
    justifyContent: "center",
    padding: Spacing.four,
  },
  emptyText: {
    maxWidth: 260,
    textAlign: "center",
  },
  list: {
    flex: 1,
  },
  listEndPad: {
    height: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
  scrollToEndButton: {
    alignItems: "center",
    backgroundColor: theme.backgroundElement,
    borderColor: theme.border,
    borderCurve: "continuous",
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  scrollToEndContainer: {
    alignItems: "center",
    bottom: Spacing.three,
    left: 0,
    position: "absolute",
    right: 0,
    zIndex: 2,
  },
  transitionHost: {
    flex: 1,
    overflow: "hidden",
  },
  transitionScene: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
}));
