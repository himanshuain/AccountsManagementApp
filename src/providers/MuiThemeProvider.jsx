"use client";

import { ThemeProvider as MuiThemeProvider, createTheme } from "@mui/material/styles";
import { useTheme } from "next-themes";
import { useEffect, useState, useMemo } from "react";

export function MuiProvider({ children }) {
  const { theme: nextTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const theme = useMemo(() => {
    const isDark = mounted && (nextTheme === "dark" || resolvedTheme === "dark");

    return createTheme({
      palette: {
        mode: isDark ? "dark" : "light",
        primary: {
          main: isDark ? "#6d9cff" : "#1453df",
          contrastText: isDark ? "#101a2c" : "#ffffff",
        },
        secondary: {
          main: isDark ? "#263650" : "#e7eef9",
          contrastText: isDark ? "#e5edfa" : "#263b5b",
        },
        success: {
          main: isDark ? "#45b880" : "#1f8755",
        },
        warning: {
          main: isDark ? "#e8a948" : "#a95a08",
        },
        background: {
          default: isDark ? "#101522" : "#f7f9fc",
          paper: isDark ? "#171f30" : "#ffffff",
        },
        text: {
          primary: isDark ? "#edf2fb" : "#141c29",
          secondary: isDark ? "#aab7cc" : "#56657a",
        },
      },
      typography: {
        fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
      },
      shape: {
        borderRadius: 12,
      },
      zIndex: {
        mobileStepper: 20,
        fab: 20,
        speedDial: 20,
        appBar: 30,
        drawer: 40,
        modal: 50,
        tooltip: 60,
        snackbar: 70,
      },
      components: {
        MuiPaper: {
          styleOverrides: {
            root: {
              backgroundImage: "none",
            },
          },
        },
      },
    });
  }, [nextTheme, resolvedTheme, mounted]);

  return <MuiThemeProvider theme={theme}>{children}</MuiThemeProvider>;
}
