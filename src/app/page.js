import HomeClient from "./HomeClient";

export const metadata = {
  title: "Sahig Floors and More | Premium Flooring & Renovation in Metro Vancouver & Fraser Valley",
  description: "Professional flooring installation, renovation, remodelling, design & build, mechanical, and landscaping services across Metro Vancouver and the Fraser Valley by Sahig.",
  alternates: {
    canonical: "https://sahig.ca",
  },
};

export default function HomePage() {
  return <HomeClient />;
}
