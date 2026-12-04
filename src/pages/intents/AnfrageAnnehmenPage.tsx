/**
 * Anfrage annehmen — 3-Schritt-Wizard.
 * Steps: 1) Offene Anfrage wählen → 2) Anfrage und Tier prüfen, interne Notizen lesen → 3) Annahme bestätigen.
 * Reads: adoptionsanfragen, tiere. Writes: adoptionsanfragen (anfragestatus = angenommen), tiere (vermittlungsstatus = reserviert).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IconPaw, IconUser, IconNotes } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup, fieldRef } from '@/lib/journey';
import { useAnfrageAnnehmenFlow } from '@/lib/journey/flows/AnfrageAnnehmen';
import { tx } from '@/i18n';

export default function AnfrageAnnehmenPage() {
  const [step, setStep] = useState(1);
  const flow = useAnfrageAnnehmenFlow({
    steps: { adoptionsanfragen: 1, tiere: 1 },
    items: {
      adoptionsanfragen: (r, ctx) => ({
        id: r.id,
        title: `${fieldText(r, 'vorname')} ${fieldText(r, 'nachname')}`.trim(),
        subtitle: [ctx.ref('tier'), fieldText(r, 'email')].filter(Boolean).join(' · '),
      }),
    },
    where: {
      adoptionsanfragen: r => {
        const s = fieldLookup(r, 'anfragestatus')?.key;
        return s !== 'angenommen' && s !== 'abgelehnt';
      },
    },
  });

  const anfragePick = flow.pick('adoptionsanfragen');
  const tierPick = flow.pick('tiere');
  const anfrageId = anfragePick.selectedId ?? undefined;
  const anfrage = anfrageId ? flow.picks.adoptionsanfragen.recordOf(anfrageId) : undefined;
  const tierId = anfrage ? fieldRef(anfrage, 'tier') : null;
  const tierName = tierId ? flow.picks.tiere.labelOf(tierId) : undefined;
  const notizen = anfrage ? fieldText(anfrage, 'interne_notizen') : '';

  const handleSelect = (id: string) => {
    anfragePick.onSelect(id);
    const rec = flow.picks.adoptionsanfragen.recordOf(id);
    const t = rec ? fieldRef(rec, 'tier') : null;
    if (t) tierPick.onSelect(t);
  };

  return (
    <IntentWizardShell
      title={tx('Anfrage annehmen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Adoptionsanfrage annehmen und das Tier reservieren.'),
        needs: [tx('Eine offene Adoptionsanfrage')],
      }}
    >
      <WizardStep label={tx('Anfrage')} description={tx('Welche offene Anfrage möchtest du annehmen?')}>
        <EntitySelectStep
          {...flow.picks.adoptionsanfragen.select}
          selectedId={anfrageId}
          onSelect={handleSelect}
          searchPlaceholder={tx('Name oder E-Mail …')}
          emptyText={tx('Es gibt keine offene Anfrage.')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Prüfen')}
        description={tx('Schau dir Interessent, Tier und interne Notizen noch einmal an.')}
        needs={['adoptionsanfragen']}
      >
        <div className="space-y-4">
          {anfrage && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-4 overflow-hidden">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <IconUser size={16} className="shrink-0" />
                  {tx('Interessent')}
                </div>
                <p className="truncate font-semibold text-foreground">
                  {`${fieldText(anfrage, 'vorname')} ${fieldText(anfrage, 'nachname')}`.trim()}
                </p>
                <p className="truncate text-sm text-muted-foreground">{fieldText(anfrage, 'telefon')}</p>
                <p className="truncate text-sm text-muted-foreground">{fieldText(anfrage, 'email')}</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 overflow-hidden">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <IconPaw size={16} className="shrink-0" />
                  {tx('Tier')}
                </div>
                <p className="truncate font-semibold text-foreground">{tierName ?? tx('Tier der Anfrage')}</p>
                <p className="text-sm text-muted-foreground">
                  {tx('Wird auf „Reserviert“ gesetzt und erscheint so auf der Webseite.')}
                </p>
              </div>
            </div>
          )}
          <div className="rounded-2xl border border-border bg-muted p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <IconNotes size={16} className="shrink-0" />
              {tx('Interne Notizen')}
            </div>
            <p className="whitespace-pre-wrap break-words text-sm text-foreground">
              {notizen || tx('Keine Notizen vorhanden.')}
            </p>
          </div>
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Bestätigen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Bestätigen')} description={tx('Alles richtig? Dann nimm die Anfrage an.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'anfragestatus', label: tx('Status der Anfrage'), value: tx('Angenommen') },
              { key: 'vermittlungsstatus', label: tx('Vermittlungsstatus des Tiers'), value: tx('Reserviert') },
            ]}
            whatHappensNext={tx('Das Tier wird auf „Reserviert“ gesetzt und erscheint so auf der Webseite.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Tier vermitteln'), href: '#/intents/tier-vermitteln' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Sobald das Tier abgeholt wurde, schließt du die Vermittlung ab.')}
        />
      )}
    </IntentWizardShell>
  );
}
