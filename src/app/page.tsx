import { Dashboard } from "@/components/Dashboard";
import { getFeed } from "@/lib/data";

export default function Home() {
  const { data, isSample } = getFeed();
  return <Dashboard data={data} isSample={isSample} />;
}
