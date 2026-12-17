import "@fontsource-variable/space-grotesk";
import { SolarStory } from "./solar-story";
import "./solar.css";

export const metadata = {
  title: "SUN® — Inspired by the sun",
  description: "Explore a twelve-petal solar flower that follows the sun and powers a home.",
  icons: { icon: "/sun-mark.svg", apple: "/sun-mark.svg" },
};

export default function Home() {
  return <SolarStory />;
}
