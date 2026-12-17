import { version } from "../package.json";

export const APP_VERSION: string =
  process.env.NEXT_PUBLIC_APP_VERSION ?? version;

export const APP_VERSION_LABEL = `v${APP_VERSION}`;

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://prepnova-sigma.vercel.app";

export const AUTHOR = {
  name: "Aadeesh Jain",
  github: "https://github.com/aadeesh-dev",
  email: "aadeesh.jain.dev@gmail.com",
  twitter: "@aadeesh_dev",
  school: "PM SHRI Kendriya Vidyalaya Barwani, Bhopal Region",
} as const;

export const GITHUB_URL = "https://github.com/aadeesh-dev/PrepNova";
export const HACKBOILER_URL = "https://github.com/aadeesh-dev/HackBoiler";
