import React from "react";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";

/** The icon a branch shows on cards, from the `icon` name stored with the branch. */
export function BranchIcon({ icon, color, size = 22 }: { icon: string; color: string; size?: number }) {
  switch (icon) {
    case "monitor":
    case "laptop":
      return <Feather name="monitor" size={size} color={color} />;
    case "cpu":
      return <Feather name="cpu" size={size} color={color} />;
    case "settings":
      return <Feather name="settings" size={size} color={color} />;
    case "zap":
      return <Feather name="zap" size={size} color={color} />;
    case "home":
      return <MaterialCommunityIcons name="bridge" size={size} color={color} />;
    case "globe":
      return <Feather name="globe" size={size} color={color} />;
    case "activity":
      return <Feather name="activity" size={size} color={color} />;
    case "droplet":
      return <Feather name="droplet" size={size} color={color} />;
    default:
      return <Feather name="book" size={size} color={color} />;
  }
}
