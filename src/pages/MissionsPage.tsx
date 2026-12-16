import { PageHeader } from '@/components/ui/PageHeader';
import { MissionsScreen } from '@/features/missions/MissionsScreen';

/** /missoes: send a captured Pokémon on a day mission and open what it brings back. */
export function MissionsPage() {
  return (
    <>
      <PageHeader title="Missões" />
      <MissionsScreen />
    </>
  );
}
