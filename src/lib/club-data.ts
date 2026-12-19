export type Project = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  stack: string[];
  status: "Active" | "Shipped" | "Seeking contributors";
  category: "Web" | "AI/ML" | "Hardware" | "Security";
  github: string;
  contributors: string[];
};

export const projects: Project[] = [
  {
    slug: "campus-mesh",
    title: "CampusMesh",
    summary: "Offline-first mesh messaging for campus events.",
    description:
      "A peer-to-peer messaging layer that keeps working when campus Wi-Fi collapses during fests. Built on WebRTC data channels with a tiny relay fallback.",
    stack: ["TypeScript", "WebRTC", "React"],
    status: "Active",
    category: "Web",
    github: "https://github.com/",
    contributors: ["Aarav Mehta", "Isha Rao", "Kabir Singh"],
  },
  {
    slug: "vision-attend",
    title: "VisionAttend",
    summary: "Privacy-preserving attendance using on-device face embeddings.",
    description:
      "Attendance that never uploads a face. Embeddings are computed and matched locally on a Raspberry Pi with a quantised model.",
    stack: ["Python", "PyTorch", "ONNX"],
    status: "Shipped",
    category: "AI/ML",
    github: "https://github.com/",
    contributors: ["Neha Gupta", "Rohan Das"],
  },
  {
    slug: "ctf-forge",
    title: "CTF Forge",
    summary: "Self-hosted capture-the-flag platform for club training.",
    description:
      "Spin up containerised challenges, score teams live and replay solutions. Used for every internal security drill.",
    stack: ["Go", "Docker", "Postgres"],
    status: "Active",
    category: "Security",
    github: "https://github.com/",
    contributors: ["Kabir Singh", "Ananya Iyer"],
  },
  {
    slug: "solar-sense",
    title: "SolarSense",
    summary: "Low-cost IoT monitor for rooftop solar panels.",
    description:
      "ESP32 nodes stream panel output and dust levels so maintenance crews know which panels to clean first.",
    stack: ["C++", "ESP32", "MQTT"],
    status: "Seeking contributors",
    category: "Hardware",
    github: "https://github.com/",
    contributors: ["Rohan Das"],
  },
  {
    slug: "doc-sage",
    title: "DocSage",
    summary: "Ask questions across every lecture PDF in a course.",
    description:
      "Retrieval-augmented search over course material with citations back to the exact slide.",
    stack: ["Python", "LangChain", "Next.js"],
    status: "Seeking contributors",
    category: "AI/ML",
    github: "https://github.com/",
    contributors: ["Isha Rao", "Neha Gupta"],
  },
  {
    slug: "hackboard",
    title: "HackBoard",
    summary: "Live leaderboard and judging tool for hackathons.",
    description: "Judges score on their phones, results stream to a projector screen in real time.",
    stack: ["React", "Node.js", "Redis"],
    status: "Shipped",
    category: "Web",
    github: "https://github.com/",
    contributors: ["Aarav Mehta", "Ananya Iyer"],
  },
];

export type Problem = {
  id: string;
  title: string;
  brief: string;
  difficulty: "Easy" | "Medium" | "Hard";
  tags: string[];
  points: number;
  status: "Open" | "In Progress" | "Solved";
};

export const problems: Problem[] = [
  {
    id: "P-101",
    title: "Canteen queue predictor",
    brief: "Predict wait time at the canteen from swipe-card data for the next 30 minutes.",
    difficulty: "Medium",
    tags: ["ML", "Time series"],
    points: 150,
    status: "Open",
  },
  {
    id: "P-102",
    title: "Lab equipment booking bot",
    brief: "A chat bot that books lab slots and resolves clashes automatically.",
    difficulty: "Easy",
    tags: ["Bots", "Web"],
    points: 80,
    status: "In Progress",
  },
  {
    id: "P-103",
    title: "Secure exam paper distribution",
    brief: "Design a scheme that releases exam papers to centres only at the exact start time.",
    difficulty: "Hard",
    tags: ["Crypto", "Security"],
    points: 300,
    status: "Open",
  },
  {
    id: "P-104",
    title: "Hostel energy dashboard",
    brief: "Visualise per-floor power use and flag anomalies overnight.",
    difficulty: "Easy",
    tags: ["Data viz", "IoT"],
    points: 70,
    status: "Solved",
  },
  {
    id: "P-105",
    title: "Handwritten notes to LaTeX",
    brief: "Convert photos of handwritten maths notes into compilable LaTeX.",
    difficulty: "Hard",
    tags: ["Vision", "ML"],
    points: 280,
    status: "Open",
  },
  {
    id: "P-106",
    title: "Bus tracker without GPS hardware",
    brief: "Estimate college bus location from riders' phones, with privacy in mind.",
    difficulty: "Medium",
    tags: ["Mobile", "Privacy"],
    points: 160,
    status: "In Progress",
  },
];

export type ClubEvent = {
  title: string;
  date: string;
  kind: "Hackathon" | "Workshop" | "CTF" | "Talk";
  location: string;
  upcoming: boolean;
  result?: string;
};

export const events: ClubEvent[] = [
  {
    title: "Tantal Internal Hack Night",
    date: "2027-01-16",
    kind: "Hackathon",
    location: "Main auditorium",
    upcoming: true,
  },
  {
    title: "Rust for Systems Workshop",
    date: "2027-01-24",
    kind: "Workshop",
    location: "Lab 3",
    upcoming: true,
  },
  {
    title: "Smart India Hackathon prep sprint",
    date: "2027-02-07",
    kind: "Hackathon",
    location: "Innovation hub",
    upcoming: true,
  },
  {
    title: "Winter CTF 2026",
    date: "2026-11-20",
    kind: "CTF",
    location: "Online",
    upcoming: false,
    result: "1st place, team NullPointer",
  },
  {
    title: "HackOverflow 2026",
    date: "2026-09-12",
    kind: "Hackathon",
    location: "IIT campus",
    upcoming: false,
    result: "Winner, best AI hack",
  },
  {
    title: "DevFest regional",
    date: "2026-08-02",
    kind: "Hackathon",
    location: "City convention centre",
    upcoming: false,
    result: "2nd runner-up",
  },
];

export type Member = { name: string; role: string; skills: string[]; points: number };

export const members: Member[] = [
  {
    name: "Kabir Singh",
    role: "Core · Security lead",
    skills: ["Go", "Pwn", "Linux"],
    points: 1840,
  },
  { name: "Isha Rao", role: "Team lead · AI", skills: ["PyTorch", "NLP"], points: 1715 },
  {
    name: "Aarav Mehta",
    role: "Admin · President",
    skills: ["React", "System design"],
    points: 1650,
  },
  { name: "Neha Gupta", role: "Member · ML", skills: ["Vision", "Python"], points: 1320 },
  { name: "Ananya Iyer", role: "Team lead · Web", skills: ["Node.js", "UI"], points: 1190 },
  { name: "Rohan Das", role: "Member · Hardware", skills: ["ESP32", "C++"], points: 980 },
];

export const stats = [
  { label: "Members", value: 120 },
  { label: "Projects shipped", value: 34 },
  { label: "Hackathons won", value: 17 },
  { label: "Problems solved", value: 210 },
];

export type SocialLink = {
  id: "instagram" | "youtube" | "github" | "linkedin" | "x" | "discord";
  label: string;
  href: string;
};

export const contactEmail = "savibhash9342@gmail.com";

// Update each `href` below with your Tantal Club social media URL.
// Leave `href: ""` empty until you are ready to link that handle.
export const socialLinks: SocialLink[] = [
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/saku_001__/" },
  { id: "youtube", label: "YouTube", href: "https://www.youtube.com/@savibhash" },
  { id: "github", label: "GitHub", href: "https://github.com/Tan-Tal" },
  { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/tantal-club-b2836b454/" },
  { id: "x", label: "X", href: "https://x.com/TanTal" },
  {
    id: "discord",
    label: "Discord",
    href: "https://discord.com/channels/1578489440966287443/1578489625037504522",
  },
];
