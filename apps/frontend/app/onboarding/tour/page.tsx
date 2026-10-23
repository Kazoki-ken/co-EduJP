import { redirect } from 'next/navigation';

// Keep old links useful, but run the guide over the real dashboard.
export default function ProductTourPage() {
  redirect('/?tour=1');
}
