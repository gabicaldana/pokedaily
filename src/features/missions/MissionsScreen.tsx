import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import {
  DAY_MISSION_HOURS,
  DAY_MISSIONS_PER_DAY,
  MISSION_PLACES,
  fitsPlace,
  isBack,
  missionBlock,
  missionPlace,
  missionsOn,
  openMission,
  type MissionPlace,
} from '@/domain/missions';
import type { CollectionEntry, Mission, PokemonType } from '@/domain/models';
import { getIndexEntry, speciesName } from '@/domain/speciesIndex';
import { useCollection, useMissions } from '@/features/collection/queries';
import { useCompanionState } from '@/features/companion/queries';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import { TypeBadge } from '@/features/pokemon/badges';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { MissionConflict } from '@/services/storage/storage';
import { useSkin } from '@/theme/useSkin';
import { MissionError, type MissionClaim } from './missionService';
import { MissionStory } from './MissionStory';
import { clockLabel, timeLeftLabel, useClaimMission, useNow, useSendMission } from './queries';
import { SendConfirm } from './SendConfirm';
import { useMissionStyles } from './useMissionStyles';

const typesOf = (id: number) => (getIndexEntry(id)?.types ?? []) as PokemonType[];

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof MissionError || error instanceof MissionConflict ? error.message : fallback;

/**
 * Day missions (Stage 11.4): the mission out (or back), or else the places, then who can
 * go to the chosen one (kept in the address, ?lugar=, so "back" returns to the places).
 */
export function MissionsScreen() {
  const styles = useMissionStyles();
  const missions = useMissions();
  const collection = useCollection();
  const companion = useCompanionState();
  const todayKey = useTodayKey();
  const now = useNow();
  const send = useSendMission();
  const claim = useClaimMission();
  const [params, setParams] = useSearchParams();
  const place = missionPlace(params.get('lugar') ?? '');
  const [chosen, setChosen] = useState<number | null>(null);
  const [story, setStory] = useState<MissionClaim | null>(null);

  const captured = useMemo(
    () =>
      Object.values(collection.data ?? {})
        .filter((c) => c.captured)
        .sort((a, b) => a.pokemonId - b.pokemonId),
    [collection.data],
  );

  if (missions.isError || collection.isError || companion.isError) {
    return (
      <EmptyState icon="cloud" title="Não deu para abrir as missões">
        <p>Os dados salvos neste aparelho não puderam ser lidos. Tente recarregar o app.</p>
        <Button variant="soft" className={styles.action} onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </EmptyState>
    );
  }

  if (!missions.data || !collection.data || !companion.data) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton height={48} />
        <Skeleton height={140} />
        <Skeleton height={140} />
      </div>
    );
  }

  const open = openMission(missions.data);
  const sentToday = missionsOn(missions.data, todayKey).length;
  const block = missionBlock(missions.data, todayKey);
  const companionId = companion.data.pokemonId;
  const choosePlace = (id: string | null) => {
    setParams(id ? { lugar: id } : {}, { replace: !id });
  };

  return (
    <div className={styles.page}>
      <p className={styles.counter}>
        <Icon name="flag" size={32} />
        <span>
          Hoje: {sentToday} de {DAY_MISSIONS_PER_DAY} missões
        </span>
      </p>

      {story && <MissionStory claim={story} onClose={() => setStory(null)} />}

      {open ? (
        <>
          <MissionCard
            mission={open}
            now={now}
            busy={claim.isPending}
            error={
              claim.error ? errorMessage(claim.error, 'Não deu para abrir. Tente de novo.') : null
            }
            onOpen={() =>
              claim.mutate(open, {
                onSuccess: (result) => setStory(result),
              })
            }
          />
          {!isBack(open, now) && (
            <p className={styles.hint}>Quando a missão acabar, você pode mandar outra.</p>
          )}
        </>
      ) : captured.length === 0 ? (
        <EmptyState icon="ball" title="Ninguém para mandar ainda">
          <p>Só Pokémon capturados vão em missão. Capture o Pokémon do dia para começar.</p>
        </EmptyState>
      ) : place ? (
        <MemberPicker
          place={place}
          captured={captured}
          companionId={companionId}
          onBack={() => choosePlace(null)}
          onChoose={(id) => {
            send.reset();
            setChosen(id);
          }}
        />
      ) : (
        <PlaceGrid captured={captured} companionId={companionId} onChoose={choosePlace} />
      )}

      {chosen !== null && place && (
        <SendConfirm
          name={speciesName(chosen)}
          place={place}
          tired={block === 'tired'}
          returnsAt={clockLabel(new Date(Date.now() + DAY_MISSION_HOURS * 3_600_000).toISOString())}
          busy={send.isPending}
          error={
            send.error ? errorMessage(send.error, 'Não deu para enviar. Tente de novo.') : null
          }
          onCancel={() => setChosen(null)}
          onConfirm={() =>
            send.mutate(
              { place: place.id, pokemonId: chosen },
              {
                onSuccess: () => {
                  setChosen(null);
                  choosePlace(null);
                },
              },
            )
          }
        />
      )}
    </div>
  );
}

/** Who can go to `place`: captured, of one of its types, and not the companion. */
const membersOf = (place: MissionPlace, captured: readonly CollectionEntry[]) =>
  captured.filter((c) => fitsPlace(place, typesOf(c.pokemonId)));

function PlaceGrid({
  captured,
  companionId,
  onChoose,
}: {
  captured: readonly CollectionEntry[];
  companionId: number | null;
  onChoose: (id: string) => void;
}) {
  const styles = useMissionStyles();
  return (
    <section className={styles.section} aria-labelledby="mission-places">
      <h2 id="mission-places" className={styles.sectionTitle}>
        Escolha um lugar
      </h2>
      <ul className={styles.places}>
        {MISSION_PLACES.map((place) => {
          const members = membersOf(place, captured).filter((c) => c.pokemonId !== companionId);
          const none = members.length === 0;
          return (
            <li key={place.id}>
              <button
                type="button"
                className={styles.place}
                disabled={none}
                onClick={() => onChoose(place.id)}
              >
                <span className={styles.placeScene}>
                  <HabitatScene biome={place.id} />
                </span>
                <span className={styles.placeInfo}>
                  <span className={styles.placeName}>{place.name}</span>
                  <span className={styles.placeTypes}>
                    {place.types.map((t) => (
                      <TypeBadge key={t} type={t as PokemonType} size="sm" />
                    ))}
                  </span>
                  <span className={styles.placeCount}>
                    {none
                      ? 'Nenhum dos seus Pokémon combina com este lugar.'
                      : members.length === 1
                        ? '1 dos seus Pokémon pode ir.'
                        : `${members.length} dos seus Pokémon podem ir.`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MemberPicker({
  place,
  captured,
  companionId,
  onBack,
  onChoose,
}: {
  place: MissionPlace;
  captured: readonly CollectionEntry[];
  companionId: number | null;
  onBack: () => void;
  onChoose: (id: number) => void;
}) {
  const styles = useMissionStyles();
  const { skin } = useSkin();
  const members = membersOf(place, captured);
  return (
    <section className={styles.section} aria-labelledby="mission-members">
      <div className={styles.pickerHead}>
        <Button variant="soft" className={styles.backButton} onClick={onBack}>
          <Icon name="arrow-left" size={16} pastelSize={18} />
          Lugares
        </Button>
        <h2 id="mission-members" className={styles.sectionTitle}>
          Quem vai {place.to}?
        </h2>
      </div>
      <div className={styles.banner}>
        <HabitatScene biome={place.id} />
      </div>
      {members.length === 0 ? (
        <p className={styles.hint}>Nenhum dos seus Pokémon combina com este lugar.</p>
      ) : (
        <ul className={styles.members}>
          {members.map((c) => {
            const isCompanion = c.pokemonId === companionId;
            const name = speciesName(c.pokemonId);
            return (
              <li key={c.pokemonId}>
                <button
                  type="button"
                  className={styles.member}
                  disabled={isCompanion}
                  onClick={() => onChoose(c.pokemonId)}
                >
                  <span className={styles.memberThumb}>
                    <PokemonThumb id={c.pokemonId} size={skin === 'pixel' ? 56 : 60} maxScale={2} />
                  </span>
                  <span className={styles.memberInfo}>
                    <span className={styles.memberName}>{name}</span>
                    <span className={styles.placeTypes}>
                      {typesOf(c.pokemonId).map((t) => (
                        <TypeBadge key={t} type={t} size="sm" />
                      ))}
                    </span>
                    {isCompanion && <span className={styles.memberNote}>Fica com você.</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function MissionCard({
  mission,
  now,
  busy,
  error,
  onOpen,
}: {
  mission: Mission;
  now: Date;
  busy: boolean;
  error: string | null;
  onOpen: () => void;
}) {
  const styles = useMissionStyles();
  const { skin } = useSkin();
  const place = missionPlace(mission.place);
  const name = speciesName(mission.pokemonId);
  const back = isBack(mission, now);
  const start = Date.parse(mission.startedAt);
  const total = Date.parse(mission.endsAt) - start;
  const progress = back
    ? 100
    : Math.max(0, Math.min(100, Math.round(((now.getTime() - start) / total) * 100)));

  return (
    <Card className={styles.mission} aria-labelledby="mission-out">
      <div className={styles.missionScene}>
        {place && <HabitatScene biome={place.id} />}
        <span className={styles.missionThumb}>
          <PokemonThumb id={mission.pokemonId} size={skin === 'pixel' ? 72 : 80} maxScale={3} />
        </span>
      </div>
      <div className={styles.missionBody}>
        <h2 id="mission-out" className={styles.missionTitle}>
          {back ? `${name} voltou!` : `${name} está ${place?.at ?? 'em missão'}`}
        </h2>
        {back ? (
          <p className={styles.missionText}>Veja o que trouxe da missão {place?.at}.</p>
        ) : (
          <p className={styles.missionText}>
            Volta às {clockLabel(mission.endsAt)}. Faltam {timeLeftLabel(mission.endsAt, now)}.
          </p>
        )}
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Andamento da missão"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
        {back && (
          <Button className={styles.openButton} disabled={busy} onClick={onOpen}>
            <Icon name="sparkles" size={16} pastelSize={18} />
            Ver o que trouxe
          </Button>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </Card>
  );
}
