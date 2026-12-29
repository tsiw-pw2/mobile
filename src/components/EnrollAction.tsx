import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ApiError } from '@/api/client';
import { useEnroll } from '@/api/queries';
import type { PublicCampaign } from '@/api/types';
import { Button, Notice } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { campaignHasStarted, ENROLLABLE_STATUSES, enrollmentBlockMessage, errorMessage, freePlaces } from '@/lib/domain';
import { spacing } from '@/lib/theme';

type Props = {
  campaign: PublicCampaign;
  registered: boolean;
  // Vem do registo: a conta ficou criada mas a inscrição falhou.
  failedAfterSignUp?: boolean;
  onEnrollFailed?: () => void;
};

const seeOthers = () => router.dismissTo({ pathname: '/', params: { view: 'list' } });

// Porque é que esta campanha não aceita inscrições; null se aceitar.
function closedReason(c: PublicCampaign): string | null {
  if (campaignHasStarted(c)) return 'Esta limpeza já começou.';
  if (freePlaces(c) === 0) return 'Esta limpeza está lotada.';
  if (!ENROLLABLE_STATUSES.has(c.editStatus)) return 'As inscrições estão fechadas.';
  return null;
}

// O botão principal de uma campanha, conforme quem está a ver e o estado das inscrições.
export function EnrollAction({ campaign, registered, failedAfterSignUp, onEnrollFailed }: Props) {
  const { profile } = useAuth();
  const enroll = useEnroll();
  const [failure, setFailure] = useState<string | null>(failedAfterSignUp ? 'Não foi possível inscrever-te. A tua conta já está criada.' : null);

  if (registered) {
    return <Button title="O meu QR" icon="qr-code" onPress={() => router.push({ pathname: '/presence', params: { campaign: campaign.id, mode: 'show' } })} />;
  }

  const closed = closedReason(campaign);
  if (closed) {
    return (
      <View style={{ gap: spacing.sm }}>
        <Notice icon="clock" tone="neutral">
          {closed}
        </Notice>
        <Button title="Ver outras limpezas" onPress={seeOthers} />
      </View>
    );
  }

  if (!profile) {
    return <Button title="Inscrever-me" onPress={() => router.push({ pathname: '/register', params: { campaign: campaign.id } })} />;
  }

  const blocked = enrollmentBlockMessage(profile);
  if (blocked) {
    return (
      <View style={{ gap: spacing.sm }}>
        <Notice>{blocked}</Notice>
        {profile.birthDate ? null : <Button title="Completar perfil" onPress={() => router.push('/profile/edit')} />}
      </View>
    );
  }

  async function submit() {
    setFailure(null);
    try {
      await enroll.mutateAsync(campaign.id);
      router.push({ pathname: '/presence', params: { campaign: campaign.id, mode: 'show', fresh: '1' } });
    } catch (e) {
      setFailure(e instanceof ApiError && e.status === 0 ? 'Não foi possível inscrever-te. Verifica a ligação.' : errorMessage(e));
      // A última vaga pode ter sido ocupada entretanto.
      onEnrollFailed?.();
    }
  }

  return (
    <View style={{ gap: spacing.sm }}>
      {failure ? <Notice tone="neutral">{failure}</Notice> : null}
      <Button title={failure ? 'Tentar outra vez' : 'Inscrever-me'} onPress={() => void submit()} loading={enroll.isPending} />
    </View>
  );
}
