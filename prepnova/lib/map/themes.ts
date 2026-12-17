import type { MapTheme } from "./types";

export const themes: Record<string, MapTheme> = {
  ruralHubs: {
    id: "ruralHubs",
    displayName: "Rural Study Hubs",
    tagline: "Kendriya Vidyalayas & offline AI community learning centers",
    accentColor: "#2563eb",
    routeColor: "#3b82f6",
    routeWidth: 4,
    markerTypes: {
      kv: {
        color: "#2563eb",
        icon: "🏫",
        label: "Kendriya Vidyalaya",
        size: 40,
      },
      hub: {
        color: "#16a34a",
        icon: "💻",
        label: "Offline AI Hub",
      },
      iit: {
        color: "#7c3aed",
        icon: "🏛️",
        label: "National Innovation Hub",
      },
      rural: {
        color: "#d97706",
        icon: "🌾",
        label: "Rural Study Center",
      },
    },
  },

  examCenters: {
    id: "examCenters",
    displayName: "Exam Centers",
    tagline: "Major JEE, NEET & CLAT test centers with route optimization",
    accentColor: "#7c3aed",
    routeColor: "#8b5cf6",
    routeWidth: 4,
    markerTypes: {
      center: {
        color: "#7c3aed",
        icon: "📝",
        label: "NTA / Exam Center",
        size: 40,
      },
      transit: {
        color: "#0284c7",
        icon: "🚌",
        label: "Transit Junction",
      },
      hostel: {
        color: "#16a34a",
        icon: "🏠",
        label: "Student Stay / Dharamshala",
      },
    },
  },

  libraries: {
    id: "libraries",
    displayName: "Libraries & Labs",
    tagline: "Free public libraries, DST INSPIRE labs & STEM centers",
    accentColor: "#16a34a",
    routeColor: "#10b981",
    routeWidth: 4,
    markerTypes: {
      library: {
        color: "#16a34a",
        icon: "📚",
        label: "Free Public Library",
        size: 40,
      },
      lab: {
        color: "#db2777",
        icon: "🔬",
        label: "Science / INSPIRE Lab",
      },
      landmark: {
        color: "#d97706",
        icon: "⭐",
        label: "STEM Landmark",
      },
    },
  },
};
