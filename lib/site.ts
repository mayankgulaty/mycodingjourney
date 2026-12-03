export const siteConfig = {
  name: "mycodingjourney",
  title: "Mayank Gulaty | Data & Software Engineer in Dublin",
  description: "Mayank Gulaty, data and software engineer in Dublin. Data platforms at Citi, a live Dublin bus pipeline on this site, and apps on the App Store.",
  url: "https://www.mycodingjourney.com",
  ogImage: "https://www.mycodingjourney.com/og-image.png",
  links: {
    twitter: "https://x.com/mayankgulaty",
    github: "https://github.com/mayankgulaty",
    linkedin: "https://linkedin.com/in/mayankgulaty",
  },
  author: {
    name: "Mayank Gulaty",
    email: "mayankgulaty@gmail.com",
    bio: "Data and software engineer in Dublin. AVP, Data Engineer at Citi, where I have worked since 2017, and I ship my own apps on the side.",
    avatar: "/avatar.jpg",
    location: "Dublin, Ireland",
    availability: "Open to new roles",
    resume: "/resume.pdf",
  },
} as const

export type SiteConfig = typeof siteConfig
