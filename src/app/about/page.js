import AboutClient from "./AboutClient";

export const metadata = {
  title: "About Us",
  description: "Learn about Sahig Floors and More — our team, craftsman values, and mission to deliver premium flooring, renovation, remodelling, design & build, mechanical, and landscaping services across Metro Vancouver and the Fraser Valley.",
  alternates: {
    canonical: "https://sahig.ca/about",
  },
  openGraph: {
    title: "About Us | Sahig Floors and More",
    description: "Meet the team behind Sahig Floors and More — premium renovation and flooring experts serving Metro Vancouver and the Fraser Valley.",
    url: "https://sahig.ca/about",
    type: "website",
  },
};

export default function AboutPage() {
  return <AboutClient />;
}
