import PortfolioClient from "./PortfolioClient";

export const metadata = {
  title: "Portfolio",
  description: "Browse our completed and ongoing flooring and renovation projects in Abbotsford and the Lower Mainland, BC. Hardwood, LVP, tile, concrete polishing, and full-scale renovations.",
  alternates: {
    canonical: "https://sahig.ca/portfolio",
  },
  openGraph: {
    title: "Project Portfolio | Sahig Floors and More",
    description: "Explore our work — hardwood, LVP, tile, epoxy, and full-scale renovations across the Lower Mainland.",
    url: "https://sahig.ca/portfolio",
    type: "website",
  },
};

export default function PortfolioPage() {
  return <PortfolioClient />;
}
