import type { MarkdownStyle } from "react-native-enriched-markdown";

import type { AppTheme } from "@/constants/theme";

export function withMarkdownTheme(theme: AppTheme, style: MarkdownStyle): MarkdownStyle {
  const heading = { color: theme.text };
  const syntax = theme.isDark
    ? {
        keyword: "#FF9B94",
        string: "#A5D6FF",
        number: "#8DCAFF",
        comment: "#B0B7C0",
        function: "#DFB9FF",
        type: "#FFBD87",
        tag: "#8BE99F",
      }
    : {
        keyword: "#A01222",
        string: "#16446E",
        number: "#0056A8",
        comment: "#535D69",
        function: "#6338A1",
        type: "#874000",
        tag: "#0A5D23",
      };

  return {
    ...style,
    h1: { ...heading, ...style.h1 },
    h2: { ...heading, ...style.h2 },
    h3: { ...heading, ...style.h3 },
    h4: { ...heading, ...style.h4 },
    h5: { ...heading, ...style.h5 },
    h6: { ...heading, ...style.h6 },
    blockquote: {
      backgroundColor: theme.subtle,
      ...style.blockquote,
      borderColor: theme.link,
      color: theme.text,
    },
    code: {
      ...style.code,
      backgroundColor: theme.subtle,
      borderColor: theme.border,
      color: theme.text,
    },
    codeBlock: {
      ...style.codeBlock,
      backgroundColor: theme.backgroundSelected,
      borderColor: theme.border,
      color: theme.text,
      syntaxColors: {
        ...syntax,
        constant: syntax.number,
        property: syntax.number,
        attribute: syntax.number,
      },
    },
    inlineMath: { ...style.inlineMath, color: theme.text },
    link: { ...style.link, color: theme.link },
    list: {
      ...style.list,
      bulletColor: theme.textSecondary,
      color: theme.text,
      markerColor: theme.textSecondary,
    },
    math: { backgroundColor: theme.subtle, ...style.math, color: theme.text },
    strikethrough: { ...style.strikethrough, color: theme.textSecondaryStrong },
    table: {
      ...style.table,
      borderColor: theme.border,
      color: theme.text,
      headerBackgroundColor: theme.backgroundElement,
      headerTextColor: theme.text,
      rowEvenBackgroundColor: theme.background,
      rowOddBackgroundColor: theme.isDark ? theme.surface : theme.sidebar,
    },
    taskList: {
      ...style.taskList,
      borderColor: theme.textSecondaryStrong,
      checkedColor: theme.link,
      checkedTextColor: theme.textSecondaryStrong,
      checkmarkColor: theme.background,
    },
    thematicBreak: { ...style.thematicBreak, color: theme.border },
    underline: { ...style.underline, color: theme.text },
  };
}
