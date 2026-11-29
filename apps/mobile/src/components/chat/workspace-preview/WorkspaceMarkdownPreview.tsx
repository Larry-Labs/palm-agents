import { useMemo } from "react";
import { openBrowserAsync, WebBrowserPresentationStyle } from "expo-web-browser";
import {
  EnrichedMarkdownText,
  type LinkPressEvent,
  type MarkdownStyle,
  type TextSelectionMenuConfig,
} from "react-native-enriched-markdown";

import { Fonts } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

import { withMarkdownTheme } from "../markdown-theme";

const MARKDOWN_SELECTION_MENU_CONFIG = {
  copyAsMarkdown: { enabled: true },
  copyImageUrl: { enabled: true },
} satisfies TextSelectionMenuConfig;

export function WorkspaceMarkdownPreview({ markdown }: { markdown: string }) {
  const theme = useTheme();
  const markdownStyle = useMemo(() => workspaceMarkdownStyle(theme), [theme]);

  return (
    <EnrichedMarkdownText
      allowFontScaling={false}
      allowTrailingMargin={false}
      enableLinkPreview
      flavor="github"
      markdown={markdown || " "}
      markdownStyle={markdownStyle}
      maxFontSizeMultiplier={1}
      md4cFlags={{ latexMath: true, underline: false }}
      onLinkPress={handleMarkdownLinkPress}
      selectable
      selectionColor="rgba(95, 167, 255, 0.32)"
      selectionHandleColor="#5fa7ff"
      selectionMenuConfig={MARKDOWN_SELECTION_MENU_CONFIG}
      spoilerOverlay="solid"
    />
  );
}

export function isMarkdownLanguage(language: string) {
  return language === "markdown" || language === "mdx";
}

function handleMarkdownLinkPress(event: LinkPressEvent) {
  const url = event.url.trim();
  if (!/^https?:\/\//i.test(url)) {
    return;
  }

  void openBrowserAsync(url, {
    presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
  });
}

function workspaceMarkdownStyle(theme: ReturnType<typeof useTheme>): MarkdownStyle {
  return withMarkdownTheme(theme, {
    blockquote: {
      backgroundColor: "rgba(95, 167, 255, 0.08)",
      borderWidth: 2,
      fontFamily: Fonts.sans,
      fontSize: 14,
      gapWidth: 8,
      lineHeight: 21,
      marginBottom: 10,
      marginTop: 0,
    },
    code: {
      fontFamily: Fonts.monoMedium,
      fontSize: 13,
    },
    codeBlock: {
      borderRadius: 8,
      borderWidth: 1,
      fontFamily: Fonts.mono,
      fontSize: 13,
      lineHeight: 19,
      marginBottom: 10,
      padding: 10,
    },
    h1: {
      color: theme.text,
      fontFamily: Fonts.sansSemiBold,
      fontSize: 20,
      lineHeight: 26,
      marginBottom: 10,
      marginTop: 0,
    },
    h2: {
      color: theme.text,
      fontFamily: Fonts.sansSemiBold,
      fontSize: 17,
      lineHeight: 23,
      marginBottom: 8,
      marginTop: 12,
    },
    h3: {
      color: theme.text,
      fontFamily: Fonts.sansSemiBold,
      fontSize: 15,
      lineHeight: 21,
      marginBottom: 6,
      marginTop: 10,
    },
    h4: {
      color: theme.text,
      fontFamily: Fonts.sansSemiBold,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: 5,
      marginTop: 8,
    },
    h5: {
      color: theme.text,
      fontFamily: Fonts.sansSemiBold,
      fontSize: 13,
      lineHeight: 19,
      marginBottom: 4,
      marginTop: 8,
    },
    h6: {
      color: theme.textSecondary,
      fontFamily: Fonts.sansSemiBold,
      fontSize: 12,
      lineHeight: 18,
      marginBottom: 4,
      marginTop: 8,
    },
    em: {
      color: theme.text,
      fontFamily: Fonts.sans,
      fontStyle: "italic",
    },
    image: {
      borderRadius: 8,
      height: 220,
      marginBottom: 10,
      marginTop: 4,
    },
    inlineImage: {
      size: 18,
    },
    link: {
      fontFamily: Fonts.sans,
      underline: false,
    },
    list: {
      fontFamily: Fonts.sans,
      fontSize: 14,
      gapWidth: 8,
      lineHeight: 21,
      markerMinWidth: 14,
      marginBottom: 8,
      marginLeft: 16,
      marginTop: 0,
    },
    math: {
      fontSize: 14,
      marginBottom: 10,
      marginTop: 4,
      padding: 10,
      textAlign: "left",
    },
    paragraph: {
      color: theme.text,
      fontFamily: Fonts.sans,
      fontSize: 14,
      lineHeight: 21,
      marginBottom: 8,
      marginTop: 0,
    },
    strong: {
      color: theme.text,
      fontFamily: Fonts.sansSemiBold,
      fontWeight: "normal",
    },
    table: {
      borderRadius: 8,
      borderWidth: 1,
      cellPaddingHorizontal: 10,
      cellPaddingVertical: 8,
      fontFamily: Fonts.sans,
      fontSize: 13,
      headerFontFamily: Fonts.sansSemiBold,
      lineHeight: 19,
      marginBottom: 10,
      marginTop: 2,
    },
    taskList: {
      checkboxBorderRadius: 4,
      checkboxSize: 18,
      checkedStrikethrough: true,
    },
    thematicBreak: {
      height: 1,
      marginBottom: 12,
      marginTop: 8,
    },
  });
}
