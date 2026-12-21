import type { Metadata } from 'next';
import { CompareView } from '@/features/catalog/views/compare-view';

export const metadata: Metadata = {
  title: 'Compare Products',
  description: 'Compare up to four marketplace products side by side.',
};

export default function ComparePage() {
  return <CompareView />;
}
