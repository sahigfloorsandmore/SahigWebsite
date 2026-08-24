import BlogClient from "./BlogClient";

export const metadata = {
  title: "Contractor Guides & Renovation Journal",
  description: "Expert contractor guides on flooring, home renovation, remodelling, design & build, mechanical, and landscaping across Metro Vancouver and the Fraser Valley by Sahig.",
  alternates: {
    canonical: "https://sahig.ca/blog",
  },
  openGraph: {
    title: "Contractor Guides & Renovation Journal | Sahig Floors and More",
    description: "Flooring guides, full home renovation tips, subfloor leveling, bathroom remodels, and landscaping insights by Sahig.",
    url: "https://sahig.ca/blog",
    type: "website",
  },
};

export default function BlogPage() {
  return <BlogClient />;
}
