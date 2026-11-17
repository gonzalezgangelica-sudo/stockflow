import { createContext, useContext, useMemo, useState } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { CssBaseline } from "@mui/material";

const KEY = "stockflow_theme";
const ThemeModeContext = createContext(null);

export function makeTheme(mode) {
  const dark = mode === "dark";
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? "#8ab4f8" : "#1E3A8C" },
      secondary: { main: "#E10600" },
      background: dark
        ? { default: "#0f1724", paper: "#1a2433" }
        : { default: "#F4F6FA", paper: "#ffffff" },
      error: { main: "#c00000" },
      warning: { main: "#ed7d31" },
      info: { main: "#ffc000" },
      success: { main: "#548235" },
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: 'Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      h5: { fontWeight: 700 },
      h6: { fontWeight: 700 },
    },
    components: {
      MuiTable: {
        styleOverrides: {
          root: { width: "100%" },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            textAlign: "center",
            fontVariantNumeric: "tabular-nums",
          },
          sizeSmall: {
            padding: "9px 12px",
          },
          head: {
            fontWeight: 700,
            textAlign: "center",
            color: "#fff",
            backgroundColor: dark ? "#243044" : "#0B2158",
            borderBottom: "none",
          },
          stickyHeader: {
            color: "#fff",
            backgroundColor: dark ? "#243044" : "#0B2158",
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            "&:nth-of-type(even) .MuiTableCell-body": {
              backgroundColor: dark ? "rgba(255,255,255,0.045)" : "#F4F6FA",
            },
            "&.Mui-selected .MuiTableCell-body": {
              backgroundColor: dark ? "rgba(138,180,248,0.18)" : "rgba(30,58,140,0.12)",
            },
            "&.sf-filter .MuiTableCell-stickyHeader": {
              backgroundColor: dark ? "#1a2433" : "#ffffff",
              color: dark ? "#e8eef7" : "#1a1a1a",
              fontWeight: 400,
              borderBottom: dark ? "1px solid #2c3a4d" : "1px solid #e0e0e0",
            },
          },
        },
      },
    },
  });
}

export function ThemeModeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem(KEY) || "light");
  const value = useMemo(() => {
    const setTheme = (next) => {
      localStorage.setItem(KEY, next);
      setMode(next);
    };
    return { mode, setTheme };
  }, [mode]);
  const theme = useMemo(() => makeTheme(mode), [mode]);
  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode() {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) throw new Error("useThemeMode must be used within ThemeModeProvider");
  return ctx;
}
