import { colors } from "../theme/colors";

export const THEME_CONFIG = {
  appName: "House Boy",
  brandColors: {
    primary: colors.primary.DEFAULT,
    secondary: colors.secondary.DEFAULT,
    charcoal: colors.charcoal.DEFAULT,
    white: colors.white,
  },
  layout: {
    borderRadius: {
      sm: 6,
      md: 10,
      lg: 16,
      xl: 24,
      full: 9999,
    },
    padding: {
      horizontal: 20,
      vertical: 16,
    },
  },
} as const;
