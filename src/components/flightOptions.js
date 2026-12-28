export const suits = [
  { name: "Lunar white", shell: "#f5f6fc", trim: "#da3943", glass: "#bc7529" },
  { name: "Solar orange", shell: "#ff782d", trim: "#23334a", glass: "#6ac5eb" },
  { name: "Midnight", shell: "#344564", trim: "#66e4ff", glass: "#66dffd" },
  { name: "Glacier", shell: "#71c8ef", trim: "#ffffff", glass: "#5d65bc" },
];

// Maximum simulated cruise speed in millions of km per second.
export const fleet = [
  { name: "Spacewalk", speed: 60, color: "#edf2ff" },
  {
    name: "Tesla Roadster",
    speed: 90,
    color: "#ff4055",
    handling: {
      thrust: 8,
      gain: 0.86,
      brake: 3.8,
      turn: 5.6,
      bank: 0.62,
      docking: 1.5,
      approach: 0.54,
    },
  },
  {
    name: "Orbital shuttle",
    speed: 150,
    color: "#91aece",
    handling: { thrust: 5, gain: 0.74, brake: 5, turn: 3.8, bank: 0.4, docking: 1, approach: 0.42 },
  },
  {
    name: "Rocket",
    speed: 240,
    color: "#ff9952",
    handling: {
      thrust: 12,
      gain: 1.1,
      brake: 2.6,
      turn: 1.95,
      bank: 0.16,
      docking: 1.8,
      approach: 0.61,
    },
  },
  {
    name: "Deep-space cruiser",
    speed: 360,
    color: "#65e3ff",
    handling: {
      thrust: 3.8,
      gain: 0.92,
      brake: 1.85,
      turn: 1.45,
      bank: 0.27,
      docking: 1.2,
      approach: 0.36,
    },
  },
];
