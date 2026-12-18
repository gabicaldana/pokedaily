import { useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import {
  MISSION_PLACES,
  NIGHT_MISSION_HOURS,
  NIGHT_PLACE,
  fitsPlace,
  isBack,
  isNightPlace,
  missionAway,
  missionPlace,
  missionsOn,
  nightBlock,
  nightKeyAt,
  openMission,
  openNightMission,
  sameMission,
  type MissionPlace,
  type NightBlock,
} from '@/domain/missions';
import type { CollectionEntry, Mission, PokemonType } from '@/domain/models';
import { getIndexEntry, speciesName } from '@/domain/speciesIndex';
import { useCollection, useMissions } from '@/features/collection/queries';
import { useCompanionState } from '@/features/companion/queries';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import { PushInvite } from '@/features/notifications/PushInvite';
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
 * Missions (Stages 11.4 and 11.5): the night mission card (on top from 20h to 4h, or while
 * one is out), then the day mission out (or back), or else the places. Choosing a place
 * (the night walk too) lists who can go there, kept in the address (?lugar=), so "back"
 * returns here.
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
  const asked = missionPlace(params.get('lugar') ?? '');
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

  const list = missions.data;
  const open = openMission(list);
  const openNight = openNightMission(list);
  const nightKey = nightKeyAt(now);
  const night = nightBlock(list, nightKey);
  const companionId = companion.data.pokemonId;
  const choosePlace = (id: string | null) => {
    setParams(id ? { lugar: id } : {}, { replace: !id });
  };
  // A place can be chosen only while a mission can go there.
  const place =
    asked && (isNightPlace(asked) ? night === null : !open && captured.length > 0)
      ? asked
      : undefined;
  const placeKey = place && isNightPlace(place) ? (nightKey ?? todayKey) : todayKey;
  const tired =
    chosen !== null &&
    !!place &&
    !isNightPlace(place) &&
    missionsOn(list, todayKey).some((m) => m.pokemonId === chosen);

  const claimError = (mission: Mission) =>
    claim.error && claim.variables && sameMission(claim.variables, mission)
      ? errorMessage(claim.error, 'Não deu para abrir. Tente de novo.')
      : null;
  const missionCard = (mission: Mission) => (
    <MissionCard
      mission={mission}
      now={now}
      busy={claim.isPending}
      error={claimError(mission)}
      onOpen={() => claim.mutate(mission, { onSuccess: (result) => setStory(result) })}
    />
  );

  const nightCard = openNight ? (
    missionCard(openNight)
  ) : (
    <NightCard
      block={night}
      members={awayFree(NIGHT_PLACE, captured, companionId, list).length}
      onChoose={() => choosePlace(NIGHT_PLACE.id)}
    />
  );
  const nightFirst = nightKey !== null || !!openNight;

  return (
    <div className={styles.page}>
      {story && <MissionStory claim={story} onClose={() => setStory(null)} />}
      {!place && (open || openNight) && <PushInvite on="missions" />}

      {place ? (
        <MemberPicker
          place={place}
          captured={captured}
          companionId={companionId}
          missions={list}
          dateKey={placeKey}
          onBack={() => choosePlace(null)}
          onChoose={(id) => {
            send.reset();
            setChosen(id);
          }}
        />
      ) : (
        <>
          {nightFirst && nightCard}
          <section className={styles.section} aria-labelledby="day-missions">
            <h2 id="day-missions" className={styles.sectionTitle}>
              Missões do dia
            </h2>
            {open ? (
              <>
                {missionCard(open)}
                {!isBack(open, now) && (
                  <p className={styles.hint}>Quando a missão acabar, você pode mandar outra.</p>
                )}
              </>
            ) : captured.length === 0 ? (
              <EmptyState icon="ball" title="Ninguém para mandar ainda">
                <p>Só Pokémon capturados vão em missão. Capture o Pokémon do dia para começar.</p>
              </EmptyState>
            ) : (
              <PlaceGrid
                captured={captured}
                companionId={companionId}
                missions={list}
                onChoose={choosePlace}
              />
            )}
          </section>
          {!nightFirst && nightCard}
        </>
      )}

      {chosen !== null && place && (
        <SendConfirm
          name={speciesName(chosen)}
          place={place}
          tired={tired}
          returnsAt={clockLabel(new Date(Date.now() + place.hours * 3_600_000).toISOString())}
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

/** Who suits `place` among the captured: one of its types, or a species it lists. */
const membersOf = (place: MissionPlace, captured: readonly CollectionEntry[]) =>
  captured.filter((c) => fitsPlace(place, typesOf(c.pokemonId), c.pokemonId));

/** Those who suit `place` and can leave now: not the companion, not away on a mission. */
const awayFree = (
  place: MissionPlace,
  captured: readonly CollectionEntry[],
  companionId: number | null,
  missions: readonly Mission[],
) =>
  membersOf(place, captured).filter(
    (c) => c.pokemonId !== companionId && !missionAway(missions, c.pokemonId),
  );

const NIGHT_TEXT: Record<NightBlock, string> = {
  closed: `Das 20h às 4h, um Pokémon Fantasma, Sombrio ou que gosta da noite pode sair num passeio noturno de ${NIGHT_MISSION_HOURS} horas.`,
  busy: 'Já tem um Pokémon no passeio noturno.',
  done: 'Esta noite já teve uma missão. Amanhã à noite tem mais.',
};

/** The night mission when none is out: closed, already done tonight, or ready to send. */
function NightCard({
  block,
  members,
  onChoose,
}: {
  block: NightBlock | null;
  members: number;
  onChoose: () => void;
}) {
  const styles = useMissionStyles();
  const titleId = useId();
  const text =
    block !== null
      ? NIGHT_TEXT[block]
      : members === 0
        ? 'Nenhum dos seus Pokémon pode ir hoje: vão os Fantasma, os Sombrio e alguns que gostam da noite, como Hoothoot e Zubat.'
        : `Volta em ${NIGHT_MISSION_HOURS} horas. ${
            members === 1 ? '1 dos seus Pokémon pode ir.' : `${members} dos seus Pokémon podem ir.`
          }`;
  return (
    <Card className={styles.mission} aria-labelledby={titleId}>
      <div className={styles.missionScene}>
        <HabitatScene biome={NIGHT_PLACE.id} />
      </div>
      <div className={styles.missionBody}>
        <h2 id={titleId} className={styles.missionTitle}>
          Missão da noite
        </h2>
        <p className={styles.missionText}>{text}</p>
        {block === null && (
          <Button className={styles.openButton} disabled={members === 0} onClick={onChoose}>
            <Icon name="flag" size={16} pastelSize={18} />
            Escolher quem vai
          </Button>
        )}
      </div>
    </Card>
  );
}

function PlaceGrid({
  captured,
  companionId,
  missions,
  onChoose,
}: {
  captured: readonly CollectionEntry[];
  companionId: number | null;
  missions: readonly Mission[];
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
          const members = awayFree(place, captured, companionId, missions);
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
  missions,
  dateKey,
  onBack,
  onChoose,
}: {
  place: MissionPlace;
  captured: readonly CollectionEntry[];
  companionId: number | null;
  missions: readonly Mission[];
  /** Today, or the night now for the night walk. */
  dateKey: string;
  onBack: () => void;
  onChoose: (id: number) => void;
}) {
  const styles = useMissionStyles();
  const { skin } = useSkin();
  const members = membersOf(place, captured);
  const night = isNightPlace(place);
  // Day missions: who already went today can still be tapped, to hear it needs to rest.
  const wentToday = new Set(night ? [] : missionsOn(missions, dateKey).map((m) => m.pokemonId));
  return (
    <section className={styles.section} aria-labelledby="mission-members">
      <div className={styles.pickerHead}>
        <Button variant="soft" className={styles.backButton} onClick={onBack}>
          <Icon name="arrow-left" size={16} pastelSize={18} />
          {night ? 'Missões' : 'Lugares'}
        </Button>
        <h2 id="mission-members" className={styles.sectionTitle}>
          Quem vai {place.to}?
        </h2>
      </div>
      <div className={styles.banner}>
        <HabitatScene biome={place.id} />
      </div>
      {members.length === 0 ? (
        <p className={styles.hint}>
          {night
            ? 'Nenhum dos seus Pokémon gosta da noite ainda.'
            : 'Nenhum dos seus Pokémon combina com este lugar.'}
        </p>
      ) : (
        <ul className={styles.members}>
          {members.map((c) => {
            const isCompanion = c.pokemonId === companionId;
            const away = !!missionAway(missions, c.pokemonId);
            const rested = !wentToday.has(c.pokemonId);
            const name = speciesName(c.pokemonId);
            return (
              <li key={c.pokemonId}>
                <button
                  type="button"
                  className={styles.member}
                  disabled={isCompanion || away}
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
                    {isCompanion ? (
                      <span className={styles.memberNote}>Fica com você.</span>
                    ) : away ? (
                      <span className={styles.memberNote}>Está em missão.</span>
                    ) : (
                      !rested && <span className={styles.memberNote}>Já foi em missão hoje.</span>
                    )}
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
  const titleId = useId();

  return (
    <Card className={styles.mission} aria-labelledby={titleId}>
      <div className={styles.missionScene}>
        {place && <HabitatScene biome={place.id} />}
        <span className={styles.missionThumb}>
          <PokemonThumb id={mission.pokemonId} size={skin === 'pixel' ? 72 : 80} maxScale={3} />
        </span>
      </div>
      <div className={styles.missionBody}>
        <h2 id={titleId} className={styles.missionTitle}>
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
