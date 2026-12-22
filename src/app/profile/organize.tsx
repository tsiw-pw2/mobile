import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { ApiError } from '@/api/client';
import { useCreateOrganizerRequest, useMyOrganizerRequest } from '@/api/queries';
import { FormError, FormField } from '@/components/form';
import { goBack, Screen } from '@/components/Screen';
import { Button, EmptyState, ErrorState, Loading, Notice } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { organizerRequestForm, showServerError } from '@/lib/forms';

const TITLE = 'Quero organizar limpezas';

export default function OrganizeScreen() {
  const { refreshProfile } = useAuth();
  const { data: request, error, isPending, refetch } = useMyOrganizerRequest();
  const create = useCreateOrganizerRequest();
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(organizerRequestForm),
    defaultValues: { groupName: '', municipality: '', reason: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await create.mutateAsync(values);
    } catch (e) {
      // Já há um pedido ou já foi aprovado noutro telemóvel: mostra o estado certo.
      if (e instanceof ApiError && e.code === 'request_pending') return void refetch();
      if (e instanceof ApiError && e.code === 'already_organizer') {
        await refreshProfile().catch(() => {});
        return goBack();
      }
      showServerError(e, values, setError);
    }
  });

  if (request === undefined) return <Screen title={TITLE}>{isPending ? <Loading /> : <ErrorState error={error} onRetry={() => void refetch()} />}</Screen>;
  if (request?.status === 'pending') {
    return (
      <Screen title={TITLE} footer={<Button title="Voltar ao perfil" onPress={goBack} />}>
        <EmptyState mood="happy" title="O teu pedido está a ser visto" message={`Pediste para organizar limpezas com ${request.groupName}, em ${request.municipality}. A resposta aparece aqui.`} />
      </Screen>
    );
  }
  if (request?.status === 'approved') {
    return (
      <Screen title={TITLE} footer={<Button title="Atualizar a conta" onPress={() => void refreshProfile().then(goBack, goBack)} />}>
        <EmptyState mood="happy" title="Já podes organizar" message="O teu pedido foi aprovado. Se ainda não vês as opções, termina a sessão e volta a entrar." />
      </Screen>
    );
  }

  return (
    <Screen title={TITLE} subtitle="Conta-nos quem és. A resposta aparece aqui." form footer={<Button title="Enviar pedido" onPress={() => void submit()} loading={formState.isSubmitting} />}>
      {request?.status === 'refused' ? (
        <Notice tone="sun" style={{ marginBottom: 24 }}>
          O pedido anterior não foi aprovado. Podes enviar outro.
        </Notice>
      ) : null}
      <FormField control={control} name="groupName" label="Grupo ou entidade" placeholder="Grupo Onda Nova" />
      <FormField control={control} name="municipality" label="Concelho" placeholder="Onde costumam limpar" />
      <FormField control={control} name="reason" label="Porque queres organizar?" placeholder="Uma ou duas frases" multiline maxLength={1000} />
      <FormError>{formState.errors.root?.message}</FormError>
    </Screen>
  );
}
