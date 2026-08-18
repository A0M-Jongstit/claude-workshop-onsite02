import ParkingApp from '@/components/ParkingApp';
import { getAvailability } from '@/lib/availability';
import { bangkokToday } from '@/lib/time';

// Availability must be read per request. Without this the page would be
// prerendered at build time and every visitor would see whatever was free the
// moment we deployed.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const initialAvailability = await getAvailability(bangkokToday());
  return <ParkingApp initialAvailability={initialAvailability} />;
}
